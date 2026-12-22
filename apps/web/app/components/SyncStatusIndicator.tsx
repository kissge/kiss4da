import { Check, CloudAlert, LoaderCircle } from "lucide-react";
import { useSyncExternalStore } from "react";

import { getSyncStatus, subscribeSyncStatus } from "../lib/sync";

export function SyncStatusIndicator() {
  const status = useSyncExternalStore(subscribeSyncStatus, getSyncStatus, () => "idle" as const);

  if (status === "idle") return null;

  const label = {
    syncing: "クラウドに保存中",
    synced: "クラウドに保存済み",
    error: "クラウド同期に失敗しました",
  }[status];

  return (
    <div
      className={`sync-status sync-status--${status}`}
      role="status"
      aria-label={label}
      title={label}
    >
      {status === "syncing" && <LoaderCircle aria-hidden="true" className="sync-status__spinner" />}
      {status === "synced" && <Check aria-hidden="true" />}
      {status === "error" && <CloudAlert aria-hidden="true" />}
    </div>
  );
}
