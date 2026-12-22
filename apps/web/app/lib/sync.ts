import { isUnlocked } from "kissunlocklib";
import { toast } from "sonner";

import { apiClient } from "./apiClient";
import { normalizeDatabase, readDatabase, subscribeDatabaseWrite, writeDatabase } from "./storage";

/**
 * ローカルデータベースのクラウド同期。
 *
 * - 各端末は固有の同期ID（UUID）を持ち、クラウド上ではそのIDごとにデータベース全体をJSONで保存する。
 * - 同期IDは調整・参加で公開される内部ID（internalId）とは別物で、知っている人だけがデータを読み書きできる。
 * - サーバー側のリビジョン番号で楽観的排他制御を行う。他の端末が先に更新していた場合はクラウドのデータを優先する。
 */

const SYNC_STORAGE_KEY = "kiss4da.sync";
const PUSH_DELAY_MS = 1000;
const SYNCED_STATUS_DURATION_MS = 2000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type SyncMeta = {
  syncId: string;
  /** 最後に同期したクラウドデータのリビジョン。未同期なら null */
  revision: number | null;
  /** クラウドに未反映のローカル変更があるか */
  dirty: boolean;
};

export type SyncStatus = "idle" | "syncing" | "synced" | "error";

function readSyncMeta(): SyncMeta {
  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(SYNC_STORAGE_KEY) ?? "null",
    ) as Partial<SyncMeta> | null;
    if (parsed && typeof parsed.syncId === "string" && UUID_PATTERN.test(parsed.syncId)) {
      return {
        syncId: parsed.syncId,
        revision: typeof parsed.revision === "number" ? parsed.revision : null,
        dirty: parsed.dirty === true,
      };
    }
  } catch {
    // 壊れている場合は作り直す
  }

  const meta: SyncMeta = { syncId: crypto.randomUUID(), revision: null, dirty: true };
  writeSyncMeta(meta);
  return meta;
}

function writeSyncMeta(meta: SyncMeta): void {
  window.localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(meta));
}

function updateSyncMeta(patch: Partial<SyncMeta>): SyncMeta {
  const meta = { ...readSyncMeta(), ...patch };
  writeSyncMeta(meta);
  return meta;
}

export function getSyncId(): string {
  return readSyncMeta().syncId;
}

export function isValidSyncId(value: string): boolean {
  return UUID_PATTERN.test(value);
}

// ---- 状態の購読 ----

let status: SyncStatus = "idle";
const statusListeners = new Set<() => void>();
let statusTimer: ReturnType<typeof setTimeout> | undefined;

function setStatus(next: SyncStatus): void {
  clearTimeout(statusTimer);
  if (next === "error" && status !== "error") {
    toast.error("クラウド同期に失敗しました。");
  }
  status = next;
  if (next === "synced") {
    statusTimer = setTimeout(() => setStatus("idle"), SYNCED_STATUS_DURATION_MS);
  }
  for (const listener of statusListeners) listener();
}

export function getSyncStatus(): SyncStatus {
  return status;
}

export function subscribeSyncStatus(listener: () => void): () => void {
  statusListeners.add(listener);
  return () => statusListeners.delete(listener);
}

const remoteAppliedListeners = new Set<() => void>();

/** クラウドのデータでローカルデータベースが置き換えられたときに呼ばれる */
export function subscribeRemoteApplied(listener: () => void): () => void {
  remoteAppliedListeners.add(listener);
  return () => remoteAppliedListeners.delete(listener);
}

// ---- 同期処理 ----

/** ローカル変更の通し番号。送信中に更新されたかどうかの判定に使う */
let localWriteCount = 0;
let pushTimer: ReturnType<typeof setTimeout> | undefined;
let queue: Promise<void> = Promise.resolve();

class SyncError extends Error {}

function applyRemote(remote: { db: unknown; revision: number }): void {
  writeDatabase(normalizeDatabase(remote.db), "remote");
  updateSyncMeta({ revision: remote.revision, dirty: false });
  for (const listener of remoteAppliedListeners) listener();
}

async function fetchRemote(syncId: string) {
  const response = await apiClient.sync[":syncId"].$get({ param: { syncId } });
  if (response.status === 404) return null;
  if (!response.ok) throw new SyncError(`Failed to fetch remote database: ${response.status}`);
  return await response.json();
}

/** クラウドから取得し、必要に応じてローカルへ反映、またはローカルの変更を送信する */
async function pull(forceRemote: boolean): Promise<void> {
  const meta = readSyncMeta();
  const remote = await fetchRemote(meta.syncId);

  if (!remote) {
    if (forceRemote) throw new SyncError("Remote database not found.");
    updateSyncMeta({ revision: null });
    await push();
    return;
  }

  if (forceRemote || remote.revision !== meta.revision) {
    const discarded = !forceRemote && meta.dirty;
    applyRemote(remote);
    toast.success(
      discarded
        ? "他の端末で更新されたため、クラウドのデータを取得しました（この端末の未同期の変更は破棄されました）。"
        : "クラウドから最新のデータを取得しました。",
    );
    return;
  }

  if (meta.dirty) await push();
}

async function push(): Promise<void> {
  const meta = readSyncMeta();
  const writeCount = localWriteCount;
  const response = await apiClient.sync[":syncId"].$put({
    param: { syncId: meta.syncId },
    json: { db: readDatabase(), baseRevision: meta.revision },
  });

  if (response.status === 409) {
    await pull(false);
    return;
  }
  if (!response.ok) throw new SyncError(`Failed to save remote database: ${response.status}`);

  const { revision } = await response.json();
  updateSyncMeta({ revision, dirty: writeCount !== localWriteCount });
  if (writeCount !== localWriteCount) await push();
}

/**
 * 同期処理を直列に実行する。
 * @param showProgress 保存中・保存済みの表示を出すか（起動時の確認などでは出さない）
 */
function enqueue(task: () => Promise<void>, showProgress: boolean): Promise<void> {
  const run = async () => {
    if (!(await isUnlocked())) return;
    if (showProgress) setStatus("syncing");
    try {
      await task();
      if (showProgress) setStatus("synced");
      else if (status === "error") setStatus("idle");
    } catch (reason: unknown) {
      console.error("Failed to synchronize database.", reason);
      setStatus("error");
    }
  };
  queue = queue.then(run, run);
  return queue;
}

/**
 * クラウドと同期する（起動時・画面復帰時・アンロック時・クラウド同期ダイアログを開いたとき）
 * @param showProgress 保存中・保存済みの表示を出すか
 */
export function syncNow(showProgress = false): Promise<void> {
  clearTimeout(pushTimer);
  return enqueue(() => pull(false), showProgress);
}

/**
 * 同期IDを変更し、そのIDのクラウドデータでローカルデータベースを置き換える。
 * 事前に {@link checkRemoteExists} でデータの存在を確認しておくこと。
 */
export function changeSyncId(syncId: string): Promise<void> {
  clearTimeout(pushTimer);
  writeSyncMeta({ syncId, revision: null, dirty: false });
  return enqueue(() => pull(true), true);
}

/** 同期IDを新しく発行し、クラウドとの接続を切る（クラウド上のデータはそのまま残る） */
export function resetSyncId(): void {
  clearTimeout(pushTimer);
  writeSyncMeta({ syncId: crypto.randomUUID(), revision: null, dirty: true });
}

export async function checkRemoteExists(syncId: string): Promise<boolean> {
  return (await fetchRemote(syncId)) !== null;
}

if (typeof window !== "undefined") {
  subscribeDatabaseWrite((source) => {
    if (source === "remote") return;
    localWriteCount++;
    updateSyncMeta({ dirty: true });
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => void enqueue(push, true), PUSH_DELAY_MS);
  });
}
