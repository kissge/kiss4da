import { useEffect, useState } from "react";
import { toast } from "sonner";

import { listSavedBooks, saveBook, updateBook } from "../lib/bookRepository";
import { formatDateForDisplay } from "../lib/date";
import type { BookFormValues, SavedBook } from "../lib/types";

type BookDialogProps = {
  values: BookFormValues;
  onChange: (values: BookFormValues) => void;
  onClose: () => void;
  onSaved: () => void;
  existingBook?: SavedBook;
};

export function BookDialog({ values, onChange, onClose, onSaved, existingBook }: BookDialogProps) {
  const [saveError, setSaveError] = useState<string | null>(null);
  const [readSessionSuggestions, setReadSessionSuggestions] = useState<string[]>([]);
  useEffect(() => {
    try {
      const sessions = listSavedBooks()
        .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map((book) => book.readSession.trim())
        .filter((session) => session !== "");
      setReadSessionSuggestions([...new Set(sessions)]);
    } catch {
      setReadSessionSuggestions([]);
    }
  }, []);
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const update = <K extends keyof BookFormValues>(key: K, value: BookFormValues[K]) =>
    onChange({ ...values, [key]: value });

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="book-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-dialog-title"
      >
        <button
          type="button"
          className="book-dialog__close"
          aria-label="ダイアログを閉じる"
          onClick={onClose}
        >
          ×
        </button>
        <h2 id="book-dialog-title">{existingBook ? "問題集を編集" : "問題集を追加"}</h2>
        <form
          className="book-dialog__form"
          onSubmit={(event) => {
            event.preventDefault();
            try {
              if (existingBook) {
                updateBook(existingBook.localId, values);
              } else {
                saveBook(values);
                toast.success("問題集を本棚に追加しました。");
              }
              onSaved();
              onClose();
            } catch (error) {
              setSaveError(error instanceof Error ? error.message : "問題集の保存に失敗しました。");
            }
          }}
        >
          {saveError && (
            <p className="form-error" role="alert">
              {saveError}
            </p>
          )}
          <div className="book-dialog__thumbnail-field">
            {values.thumbnailURL && (
              <img
                src={values.thumbnailURL}
                alt={`${values.title}のサムネイル`}
                className="book-dialog__thumbnail"
              />
            )}
          </div>
          <input type="hidden" name="id" value={values.id} />
          <input type="hidden" name="description" value={values.description} />
          <label className="form-field">
            <span>タイトル</span>
            <input
              name="title"
              type="text"
              value={values.title}
              onChange={(event) => update("title", event.target.value)}
            />
          </label>
          <label className="form-field">
            <span>著者</span>
            <input
              name="author"
              type="text"
              value={values.author}
              onChange={(event) => update("author", event.target.value)}
            />
          </label>
          {values.publishedAt && (
            <div className="form-field">
              <span>出版日</span>
              <p className="form-field__value">
                {formatDateForDisplay(values.publishedAt) || "--"}
              </p>
            </div>
          )}
          <label className="form-field">
            <span>URL</span>
            <input
              name="url"
              type="url"
              value={values.url}
              onChange={(event) => update("url", event.target.value)}
            />
          </label>
          <input type="hidden" name="thumbnailURL" value={values.thumbnailURL} />
          <fieldset className="ownership-status">
            <legend>所有状況</legend>
            <div className="ownership-status__options">
              {(
                [
                  [false, "未所有"],
                  [true, "所有"],
                ] as const
              ).map(([owned, label]) => (
                <label
                  key={label}
                  className={`ownership-status__option ${values.owned === owned ? "ownership-status__option--selected" : ""}`}
                >
                  <input
                    className="sr-only"
                    name="owned"
                    type="radio"
                    value={String(owned)}
                    checked={values.owned !== undefined && values.owned === owned}
                    onChange={() => update("owned", owned)}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="reading-status">
            <legend>読んだ状況</legend>
            <div className="reading-status__options">
              {(
                [
                  ["unread", "未読"],
                  ["partially-read", "一部既読"],
                  ["read", "既読"],
                ] as const
              ).map(([value, label]) => (
                <label
                  key={value}
                  className={`reading-status__option reading-status__option--${value} ${values.readingStatus === value ? "reading-status__option--selected" : ""}`}
                >
                  <input
                    className="sr-only"
                    name="readingStatus"
                    type="radio"
                    value={value}
                    checked={values.readingStatus === value}
                    onChange={() => update("readingStatus", value)}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {values.readingStatus !== "unread" && (
            <>
              <label className="form-field">
                <span>読んだ日付</span>
                <input
                  name="readDate"
                  type="date"
                  value={values.readDate}
                  onChange={(event) => update("readDate", event.target.value)}
                />
              </label>
              <label className="form-field">
                <span>読んだ会</span>
                <input
                  name="readSession"
                  type="text"
                  list="read-session-suggestions"
                  autoComplete="off"
                  value={values.readSession}
                  onChange={(event) => update("readSession", event.target.value)}
                />
                <datalist id="read-session-suggestions">
                  {readSessionSuggestions.map((session) => (
                    <option key={session} value={session} />
                  ))}
                </datalist>
              </label>
            </>
          )}
          {values.readingStatus === "partially-read" && (
            <label className="form-field">
              <span>読んだ範囲</span>
              <input
                name="readRange"
                type="text"
                value={values.readRange}
                onChange={(event) => update("readRange", event.target.value)}
              />
            </label>
          )}
          <label className="form-field">
            <span>コメント</span>
            <textarea
              name="comment"
              rows={4}
              value={values.comment}
              onChange={(event) => update("comment", event.target.value)}
            />
          </label>
          <button
            type="submit"
            className="question-book-form__button"
            disabled={!values.title.trim()}
          >
            {existingBook ? "更新" : "自分の本棚に追加"}
          </button>
        </form>
      </div>
    </div>
  );
}
