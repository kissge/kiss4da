import { UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
  clearDatabase,
  exportDatabase,
  getSavedUserName,
  importDatabase,
  saveUserName,
} from "../lib/storage";

export function meta() {
  return [
    { title: "設定 | kiss4da" },
    { name: "description", content: "プロフィールとデータを設定します。" },
  ];
}

export default function Settings() {
  const [userName, setUserName] = useState(() => getSavedUserName());
  const [profileName, setProfileName] = useState("");
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const closeModal = () => {
    setIsProfileOpen(false);
    setIsTransferOpen(false);
    setIsDeleteOpen(false);
    setError(null);
  };

  useEffect(() => {
    if (!isProfileOpen && !isTransferOpen && !isDeleteOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDeleteOpen, isProfileOpen, isTransferOpen]);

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

  const handleClearDatabase = () => {
    try {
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
            setIsProfileOpen(true);
          }}
        >
          <UserRound aria-hidden="true" className="settings-profile__icon" />
          <span className="settings-profile__name">{userName || "名前を設定"}</span>
        </button>
        <button type="button" className="settings-item" onClick={() => setIsTransferOpen(true)}>
          <span>
            <strong>機種変更</strong>
            <small>データベースの引き継ぎ</small>
          </span>
          <span aria-hidden="true">›</span>
        </button>
        <button
          type="button"
          className="settings-item settings-item--danger"
          onClick={() => setIsDeleteOpen(true)}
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

      {(isProfileOpen || isTransferOpen || isDeleteOpen) && (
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
            {isProfileOpen && (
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
            {isTransferOpen && (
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
            {isDeleteOpen && (
              <>
                <h2>データベースの全削除</h2>
                <p className="settings-dialog__description">
                  本棚、調整、プロフィールをすべて削除します。この操作は取り消せません。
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
