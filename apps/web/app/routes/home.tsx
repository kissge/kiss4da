import { BookOpen, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { BookDialog } from "../components/BookDialog";
import { QuestionBookList } from "../components/QuestionBookList";
import { QuestionBookSearch } from "../components/QuestionBookSearch";
import { deleteBook, listSavedBooks } from "../lib/bookRepository";
import type { Book, BookFormValues, SavedBook } from "../lib/types";

export function meta() {
  return [{ title: "本棚 | kiss4da" }, { name: "description", content: "問題集を管理します。" }];
}

export default function Home() {
  const [formValues, setFormValues] = useState<BookFormValues | null>(null);
  const [editingBook, setEditingBook] = useState<SavedBook | null>(null);
  const [savedBooks, setSavedBooks] = useState<SavedBook[]>([]);
  const [isBooksLoaded, setIsBooksLoaded] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [isWelcomeOpen, setIsWelcomeOpen] = useState(false);
  const hasShownWelcome = useRef(false);

  const closeDialog = () => {
    setFormValues(null);
    setEditingBook(null);
  };

  const openDialog = (book?: Book, query = "") => {
    setEditingBook(null);
    setFormValues({
      id: book?.id ?? "",
      title: book?.title ?? query,
      author: book?.author ?? "",
      publishedAt: book?.publishedAt ?? "",
      description: book?.description ?? "",
      url: book?.url ?? "",
      thumbnailURL: book?.thumbnailURL ?? "",
      readingStatus: "unread",
      readDate: "",
      readSession: "",
      readRange: "",
      comment: "",
    });
  };

  const openEditDialog = (book: SavedBook) => {
    setEditingBook(book);
    setFormValues(book);
  };

  const openBookDialog = (book: Book) => {
    const savedBook = savedBooks.find((saved) => saved.id === book.id);

    if (savedBook) {
      openEditDialog(savedBook);
      return;
    }

    openDialog(book);
  };

  const refreshSavedBooks = () => {
    try {
      setSavedBooks(listSavedBooks());
      setStorageError(null);
      setIsBooksLoaded(true);
    } catch (error) {
      setIsBooksLoaded(false);
      setStorageError(
        error instanceof Error ? error.message : "ローカルの保存データを読み込めませんでした。",
      );
    }
  };

  const deleteSavedBook = (book: SavedBook) => {
    if (!window.confirm(`「${book.title}」を本棚から削除しますか？`)) return;

    try {
      deleteBook(book.localId);
      refreshSavedBooks();
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : "問題集を削除できませんでした。");
    }
  };

  useEffect(() => {
    refreshSavedBooks();
  }, []);

  useEffect(() => {
    if (isBooksLoaded && savedBooks.length === 0 && !hasShownWelcome.current) {
      setIsWelcomeOpen(true);
    }
  }, [isBooksLoaded, savedBooks]);

  return (
    <section className="page">
      <QuestionBookSearch
        savedBooks={savedBooks}
        onSelectBook={openBookDialog}
        onAddBook={(query) => openDialog(undefined, query)}
      />

      {storageError && (
        <p className="form-error" role="alert">
          {storageError}
        </p>
      )}
      <QuestionBookList books={savedBooks} onSelect={openEditDialog} onDelete={deleteSavedBook} />

      {formValues && (
        <BookDialog
          values={formValues}
          onChange={setFormValues}
          onClose={closeDialog}
          onSaved={refreshSavedBooks}
          existingBook={editingBook ?? undefined}
        />
      )}
      {isWelcomeOpen && (
        <WelcomeDialog
          onClose={() => {
            hasShownWelcome.current = true;
            setIsWelcomeOpen(false);
          }}
        />
      )}
    </section>
  );
}

function WelcomeDialog({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="welcome-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-title"
      >
        <button
          type="button"
          className="book-dialog__close"
          aria-label="歓迎メッセージを閉じる"
          onClick={onClose}
        >
          ×
        </button>
        <h2 id="welcome-title">
          kiss4da<small>（きすよんだ）</small>へようこそ！
        </h2>
        <ul className="welcome-dialog__features">
          <li>
            <BookOpen aria-hidden="true" />
            <span>自分の読んだことのあるクイズの問題集を登録し、既読状況を管理できます</span>
          </li>
          <li>
            <Users aria-hidden="true" />
            <span>
              押し会（フリバなど）を実施する前に、読む問題集をどれにするかの調整を行えます
            </span>
          </li>
          <li>
            <Users aria-hidden="true" />
            <span>
              押し会の実施後に、実際に読まれた問題集を記録すれば、参加者は本棚の既読状況を簡単に更新できます
            </span>
          </li>
        </ul>
        <p>© 2026 _kidochan</p>
      </div>
    </div>
  );
}
