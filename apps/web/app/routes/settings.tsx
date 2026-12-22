import { authorURL, isUnlocked, setPassword, wishlistURL } from "kissunlocklib";
import { UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { useUnlocked } from "../hooks/useUnlocked";
import {
  clearDatabase,
  exportDatabase,
  getSavedUserName,
  importDatabase,
  saveUserName,
} from "../lib/storage";
import {
  changeSyncId,
  checkRemoteExists,
  getSyncId,
  isValidSyncId,
  resetSyncId,
  syncNow,
} from "../lib/sync";

type SettingsModal = "profile" | "transfer" | "delete" | "unlock" | "sync";

export function meta() {
  return [
    { title: "設定 | kiss4da" },
    { name: "description", content: "プロフィールとデータを設定します。" },
  ];
}

export default function Settings() {
  const [userName, setUserName] = useState(() => getSavedUserName());
  const [profileName, setProfileName] = useState("");
  const [modal, setModal] = useState<SettingsModal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [passwordInput, setPasswordInput] = useState("");
  const { unlocked, loading: unlockLoading, refresh: refreshUnlocked } = useUnlocked();
  const [syncId, setSyncId] = useState(() => getSyncId());
  const [nextSyncId, setNextSyncId] = useState("");
  const [isCheckingSyncId, setIsCheckingSyncId] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const closeModal = () => {
    setModal(null);
    setError(null);
    setPasswordInput("");
    setNextSyncId("");
  };

  useEffect(() => {
    if (!modal) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [modal]);

  const handleSaveProfile = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      const nextUserName = profileName.trim();
      saveUserName(nextUserName);
      setUserName(nextUserName);
      closeModal();
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : "プロフィールを保存できませんでした。");
    }
  };

  const handleExport = () => {
    const blob = new Blob([exportDatabase()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `kiss4da-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (
      !window.confirm("この端末に保存されているデータは削除され上書きされます。よろしいですか？")
    ) {
      return;
    }

    try {
      importDatabase(await file.text());
      setUserName(getSavedUserName());
      closeModal();
      toast.success("データを読み込みました。");
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : "データを読み込めませんでした。");
    }
  };

  const handleUnlock = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      await setPassword(passwordInput);
      if (!(await isUnlocked())) {
        setError("パスワードが違います。");
        return;
      }

      await refreshUnlocked();
      closeModal();
      toast.success("アンロックされました。");
      void syncNow();
    } catch (reason: unknown) {
      console.error("Failed to unlock.", reason);
      setError("アンロック処理に失敗しました。");
    }
  };

  const handleCopySyncId = async () => {
    try {
      await navigator.clipboard.writeText(syncId);
      toast.success("ユーザーIDをコピーしました。");
    } catch (reason: unknown) {
      console.error("Failed to copy sync ID.", reason);
      toast.error("ユーザーIDのコピーに失敗しました。");
    }
  };

  const handleChangeSyncId = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const value = nextSyncId.trim().toLowerCase();

    if (!isValidSyncId(value)) {
      setError("ユーザーIDの形式が正しくありません。");
      return;
    }
    if (value === syncId) {
      setError("現在のユーザーIDと同じです。");
      return;
    }

    setIsCheckingSyncId(true);
    try {
      if (!(await checkRemoteExists(value))) {
        setError("指定されたユーザーIDのクラウドデータが見つかりません。");
        return;
      }
    } catch (reason: unknown) {
      console.error("Failed to check remote database.", reason);
      setError("クラウドデータの確認に失敗しました。");
      return;
    } finally {
      setIsCheckingSyncId(false);
    }

    if (
      !window.confirm(
        "クラウドデータを確認しました。この端末のデータを削除し、取得したデータに切り替えます。続行しますか？",
      )
    ) {
      return;
    }

    closeModal();
    await changeSyncId(value);
    setSyncId(getSyncId());
  };

  const handleClearDatabase = () => {
    try {
      // クラウド上のデータを空で上書きしないよう、先にクラウドとの接続を切る
      resetSyncId();
      clearDatabase();
      setUserName("");
      closeModal();
      toast.success("データを削除しました。");
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : "データを削除できませんでした。");
    }
  };

  return (
    <section className="page settings-page">
      <header className="page-header">
        <h1 className="page__title">設定</h1>
      </header>

      <div className="settings-page__items">
        <button
          type="button"
          className="settings-profile"
          onClick={() => {
            setProfileName(userName);
            setModal("profile");
          }}
        >
          <UserRound aria-hidden="true" className="settings-profile__icon" />
          <span className="settings-profile__name">{userName || "名前を設定"}</span>
        </button>
        <button type="button" className="settings-item" onClick={() => setModal("transfer")}>
          <span>
            <strong>機種変更</strong>
            <small>データベースの引き継ぎ</small>
          </span>
          <span aria-hidden="true">›</span>
        </button>
        <button type="button" className="settings-item" onClick={() => setModal("unlock")}>
          <span>
            <strong>機能アンロック</strong>
            <small>{unlocked ? "アンロック済み" : "パスワードで追加機能を利用できます"}</small>
          </span>
          <span aria-hidden="true">›</span>
        </button>
        <button
          type="button"
          className="settings-item"
          onClick={() => {
            if (!unlocked) {
              toast.error("クラウド同期を利用するためには、機能アンロックが必要です。");
              return;
            }
            setSyncId(getSyncId());
            setModal("sync");
            // ダイアログを開いた時点でローカルのデータがクラウドに反映済みであることを確認する
            void syncNow(true);
          }}
        >
          <span>
            <strong>クラウド同期 🔒</strong>
            <small>他の端末とデータを同期します</small>
          </span>
          <span aria-hidden="true">›</span>
        </button>
        <button
          type="button"
          className="settings-item settings-item--danger"
          onClick={() => setModal("delete")}
        >
          <span>
            <strong>データベースの全削除</strong>
            <small>本棚や調整の保存データを削除します</small>
          </span>
          <span aria-hidden="true">›</span>
        </button>
      </div>
      <section className="settings-about" aria-labelledby="settings-about-title">
        <h2 id="settings-about-title">
          kiss4da<small>（きすよんだ）</small>
        </h2>
        <p>© 2026 _kidochan</p>
        <div className="settings-about__links">
          <a href="https://x.com/_kidochan" target="_blank" rel="noreferrer">
            作者𝕏
          </a>
          <a href="https://github.com/kissge/kiss4da" target="_blank" rel="noreferrer">
            ソース（GitHub）
          </a>
          <a
            href="https://www.amazon.co.jp/hz/wishlist/ls/1E7FJD98L3TW6?sort=custom"
            target="_blank"
            rel="noreferrer"
          >
            作者を応援してほしい
          </a>
        </div>
      </section>

      {modal && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div className="settings-dialog" role="dialog" aria-modal="true">
            <button type="button" className="book-dialog__close" onClick={closeModal}>
              ×
            </button>
            {modal === "profile" && (
              <>
                <h2>プロフィール</h2>
                <form className="settings-dialog__form" onSubmit={handleSaveProfile}>
                  <label className="form-field">
                    <span>名前</span>
                    <input
                      autoFocus
                      type="text"
                      value={profileName}
                      onChange={(event) => setProfileName(event.target.value)}
                    />
                  </label>
                  {error && <p className="form-error">{error}</p>}
                  <button type="submit" className="question-book-form__button">
                    保存
                  </button>
                </form>
              </>
            )}
            {modal === "transfer" && (
              <>
                <h2>機種変更</h2>
                <p className="settings-dialog__description">
                  現在のデータをファイルに保存して、新しい端末で読み込めます。
                </p>
                {error && <p className="form-error">{error}</p>}
                <div className="settings-dialog__actions">
                  <button
                    type="button"
                    className="question-book-form__button"
                    onClick={handleExport}
                  >
                    データを書き出す
                  </button>
                  <button
                    type="button"
                    className="settings-dialog__secondary-button"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    データを読み込む
                  </button>
                  <input
                    ref={fileInputRef}
                    className="sr-only"
                    type="file"
                    accept="application/json,.json"
                    onChange={(event) => void handleImport(event)}
                  />
                </div>
              </>
            )}
            {modal === "unlock" && (
              <>
                <h2>機能アンロック</h2>
                <p className="settings-dialog__description">
                  パスワードを入力するといくつかの追加機能がアンロックされます。
                </p>
                <details className="settings-dialog__details">
                  <summary>利用できる機能（今日現在。今後増減する可能性があります）</summary>
                  <ul>
                    <li>データベースのクラウド同期</li>
                  </ul>
                </details>
                <p className="settings-dialog__description" style={{ fontWeight: "bold" }}>
                  一度アンロックすると、kissqとkissSaqとkiss4daの全部で追加機能が利用できるようになります。
                  👈 とてもすごい
                </p>
                <p className="settings-dialog__description">
                  パスワードを入手するには、
                  <a href={wishlistURL} target="_blank" rel="noreferrer">
                    こちら
                  </a>
                  から何らかのアイテムを作者に送り付けたのち、
                  <a href={authorURL} target="_blank" rel="noreferrer">
                    作者
                  </a>
                  にXのDMで問い合わせてください。
                </p>
                {unlocked ? (
                  <p className="settings-dialog__notice">アンロック済みです。</p>
                ) : (
                  <form
                    className="settings-dialog__form"
                    onSubmit={(event) => void handleUnlock(event)}
                  >
                    <label className="form-field">
                      <span>パスワード</span>
                      <input
                        autoFocus
                        type="password"
                        autoComplete="off"
                        disabled={unlockLoading}
                        value={passwordInput}
                        onChange={(event) => setPasswordInput(event.target.value)}
                      />
                    </label>
                    {error && <p className="form-error">{error}</p>}
                    <button
                      type="submit"
                      className="question-book-form__button"
                      disabled={unlockLoading || !passwordInput.trim()}
                    >
                      アンロック
                    </button>
                  </form>
                )}
              </>
            )}
            {modal === "sync" && (
              <>
                <h2>クラウド同期 🔒</h2>
                <h3 className="settings-dialog__heading">現在のユーザーID</h3>
                <p className="settings-dialog__description">
                  この端末の現在のユーザーIDです。他の端末と同期するには、このIDをコピーしてその端末で入力してください。
                </p>
                <div className="settings-dialog__sync-id">
                  <code>{syncId}</code>
                  <button
                    type="button"
                    className="settings-dialog__secondary-button"
                    onClick={() => void handleCopySyncId()}
                  >
                    コピー
                  </button>
                </div>
                <hr className="settings-dialog__divider" />
                <h3 className="settings-dialog__heading">この端末のユーザーIDを変更</h3>
                <p className="settings-dialog__description">
                  別の端末からコピーしてきたユーザーIDに変更すると、その端末とクラウドデータを共有できます。一方の端末で本棚や調整を編集すると、もう一方の端末にも同期されます。
                </p>
                <ul className="settings-dialog__warnings">
                  <li>⚠️ 両方の端末で同時にkiss4daを開いて編集しないでください</li>
                  <li>⚠️ ユーザーIDを変更すると、この端末の現在のデータは失われます</li>
                  <li>
                    ⚠️
                    ユーザーIDを知っている人は誰でもデータを読み書きできるため、他人に教えないでください
                  </li>
                </ul>
                <form
                  className="settings-dialog__form"
                  onSubmit={(event) => void handleChangeSyncId(event)}
                >
                  <label className="form-field">
                    <span>新しいユーザーID</span>
                    <input
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                      value={nextSyncId}
                      onChange={(event) => setNextSyncId(event.target.value)}
                    />
                  </label>
                  {error && <p className="form-error">{error}</p>}
                  <button
                    type="submit"
                    className="question-book-form__button"
                    disabled={isCheckingSyncId || !nextSyncId.trim()}
                  >
                    {isCheckingSyncId ? "確認中..." : "変更する"}
                  </button>
                </form>
              </>
            )}
            {modal === "delete" && (
              <>
                <h2>データベースの全削除</h2>
                <p className="settings-dialog__description">
                  本棚、調整、プロフィールをすべて削除します。この操作は取り消せません。クラウド同期を利用している場合、この端末は新しいユーザーIDに切り替わります（クラウド上のデータは削除されません）。
                </p>
                {error && <p className="form-error">{error}</p>}
                <div className="settings-dialog__actions">
                  <button
                    type="button"
                    className="settings-dialog__danger-button"
                    onClick={handleClearDatabase}
                  >
                    すべて削除する
                  </button>
                  <button
                    type="button"
                    className="settings-dialog__secondary-button"
                    onClick={closeModal}
                  >
                    キャンセル
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
