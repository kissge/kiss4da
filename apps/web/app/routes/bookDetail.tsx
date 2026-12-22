import { BookOpen, Copy, ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { toast } from "sonner";

import { BookDialog } from "../components/BookDialog";
import { apiClient } from "../lib/apiClient";
import { createBookFormValues, deleteBook, findSavedBookById } from "../lib/bookRepository";
import { formatDateForDisplay } from "../lib/date";
import { readingStatusLabels } from "../lib/readingStatus";
import { subscribeDatabaseWrite } from "../lib/storage";
import type { Book, BookFormValues, SavedBook } from "../lib/types";

export function meta() {
  return [
    { title: "問題集 | kiss4da" },
    { name: "description", content: "問題集の詳細を表示します。" },
  ];
}

export default function BookDetail() {
  const { id = "" } = useParams();
  const [book, setBook] = useState<Book | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savedBook, setSavedBook] = useState<SavedBook | undefined>(undefined);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [formValues, setFormValues] = useState<BookFormValues | null>(null);

  const refreshSavedBook = useCallback(() => {
    try {
      setSavedBook(findSavedBookById(id));
      setStorageError(null);
    } catch (error) {
      setStorageError(
        error instanceof Error ? error.message : "ローカルの保存データを読み込めませんでした。",
      );
    }
  }, [id]);

  useEffect(() => {
    if (!id) {
      setLoadError("問題集IDが指定されていません。");
      return;
    }

    setBook(null);
    setLoadError(null);
    const controller = new AbortController();
    void fetchBook(id, controller.signal)
      .then(setBook)
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setLoadError(reason instanceof Error ? reason.message : "問題集を読み込めませんでした。");
      });

    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    refreshSavedBook();
    // クラウド同期で本棚が書き換わったときも表示を追従させる
    return subscribeDatabaseWrite((source) => {
      if (source === "remote") refreshSavedBook();
    });
  }, [refreshSavedBook]);

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("URLをコピーしました。");
    } catch {
      toast.error("URLをコピーできませんでした。");
    }
  };

  const openDialog = () => {
    if (savedBook) {
      setFormValues(savedBook);
    } else if (book) {
      setFormValues(createBookFormValues(book));
    }
  };

  const removeFromShelf = () => {
    if (!savedBook) return;
    if (!window.confirm(`「${savedBook.title}」を本棚から削除しますか？`)) return;

    try {
      deleteBook(savedBook.localId);
      toast.success("問題集を本棚から削除しました。");
      refreshSavedBook();
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : "問題集を削除できませんでした。");
    }
  };

  if (loadError) {
    return (
      <section className="page">
        <Link to="/" className="arrange-detail__back">
          ← 本棚
        </Link>
        <p className="form-error" role="alert">
          {loadError}
        </p>
      </section>
    );
  }

  if (!book) {
    return <section className="page">読み込み中...</section>;
  }

  return (
    <section className="page">
      <Link to="/" className="arrange-detail__back">
        ← 本棚
      </Link>

      <header className="book-detail__header">
        <div className="book-detail__cover">
          {book.thumbnailURL ? (
            <img src={book.thumbnailURL} alt="" className="book-detail__thumbnail" />
          ) : (
            <div className="book-detail__thumbnail-placeholder" aria-hidden="true">
              <BookOpen />
            </div>
          )}
        </div>
        <div className="book-detail__summary">
          <h1 className="book-detail__title">{book.title}</h1>
          <dl className="book-detail__meta">
            {book.author && (
              <div>
                <dt>著者</dt>
                <dd>{book.author}</dd>
              </div>
            )}
            {book.publishedAt && (
              <div>
                <dt>出版日</dt>
                <dd>{formatDateForDisplay(book.publishedAt)}</dd>
              </div>
            )}
          </dl>
          <div className="book-detail__actions">
            {book.url && (
              <a
                href={book.url}
                target="_blank"
                rel="noreferrer"
                className="arrange-detail__copy-url"
              >
                <ExternalLink aria-hidden="true" />
                {formatHostname(book.url)}
              </a>
            )}
            <button
              type="button"
              className="arrange-detail__copy-url"
              onClick={() => void copyUrl()}
            >
              <Copy aria-hidden="true" />
              URLをコピー
            </button>
          </div>
        </div>
      </header>

      {book.description && <CollapsibleDescription text={book.description} />}

      <section className="book-detail__shelf" aria-labelledby="book-detail-shelf-title">
        <h2 id="book-detail-shelf-title" className="section-title">
          自分の本棚
        </h2>
        {storageError && (
          <p className="form-error" role="alert">
            {storageError}
          </p>
        )}
        {savedBook ? (
          <div className="book-detail__shelf-card">
            <dl className="book-detail__shelf-items">
              <div>
                <dt>所有状況</dt>
                <dd>
                  {savedBook.owned === true ? (
                    <span className="ownership-status-badge">所有</span>
                  ) : savedBook.owned === false ? (
                    "未所有"
                  ) : (
                    "未設定"
                  )}
                </dd>
              </div>
              <div>
                <dt>読んだ状況</dt>
                <dd>
                  <span
                    className={`reading-status-badge reading-status-badge--${savedBook.readingStatus}`}
                  >
                    {readingStatusLabels[savedBook.readingStatus]}
                  </span>
                </dd>
              </div>
              {savedBook.readingStatus !== "unread" && savedBook.readDate && (
                <div>
                  <dt>読んだ日付</dt>
                  <dd>{formatDateForDisplay(savedBook.readDate)}</dd>
                </div>
              )}
              {savedBook.readingStatus !== "unread" && savedBook.readSession && (
                <div>
                  <dt>読んだ会</dt>
                  <dd>{savedBook.readSession}</dd>
                </div>
              )}
              {savedBook.readingStatus === "partially-read" && savedBook.readRange && (
                <div>
                  <dt>読んだ範囲</dt>
                  <dd>{savedBook.readRange}</dd>
                </div>
              )}
              {savedBook.comment && (
                <div>
                  <dt>コメント</dt>
                  <dd className="book-detail__comment">{savedBook.comment}</dd>
                </div>
              )}
            </dl>
            <div className="book-detail__shelf-actions">
              <button type="button" className="question-book-form__button" onClick={openDialog}>
                <Pencil aria-hidden="true" />
                本棚の記録を編集
              </button>
              <button type="button" className="book-detail__remove" onClick={removeFromShelf}>
                <Trash2 aria-hidden="true" />
                本棚から削除
              </button>
            </div>
          </div>
        ) : (
          <div className="book-detail__shelf-card book-detail__shelf-card--empty">
            <p>この問題集はまだ本棚に登録されていません。</p>
            <div className="book-detail__shelf-actions">
              <button type="button" className="question-book-form__button" onClick={openDialog}>
                <Plus aria-hidden="true" />
                自分の本棚に追加
              </button>
            </div>
          </div>
        )}
      </section>

      {formValues && (
        <BookDialog
          values={formValues}
          onChange={setFormValues}
          onClose={() => setFormValues(null)}
          onSaved={refreshSavedBook}
          existingBook={savedBook}
        />
      )}
    </section>
  );
}

async function fetchBook(id: string, signal: AbortSignal): Promise<Book> {
  const response = await apiClient.books[":id"].$get({ param: { id } }, { init: { signal } });

  // 想定外のステータス（5xx など）も扱えるよう、型の絞り込み前に取り出しておく
  const status: number = response.status;
  if (status === 404) {
    throw new Error("問題集が見つかりませんでした。");
  }
  if (!response.ok) {
    throw new Error(`問題集を読み込めませんでした (${status})`);
  }

  return response.json();
}

function formatHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "販売ページ";
  }
}

/** 折りたたんだときでも最低限表示する高さ（px） */
const MIN_COLLAPSED_HEIGHT = 160;
/** 説明文の下に「自分の本棚」の見出しとカードの頭が見えるように確保する高さ（px） */
const SHELF_PEEK_HEIGHT = 96;
/** 折りたたんでも隠れる部分がこれ以下なら、折りたたまずに全文表示する（px） */
const COLLAPSE_THRESHOLD = 48;

/**
 * 長い説明文は、下の「自分の本棚」が画面内に収まる高さまでに折りたたみ、
 * 末尾をフェードアウトさせて「続きを読む」を表示する
 */
function CollapsibleDescription({ text }: { text: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [maxHeight, setMaxHeight] = useState<number | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || isExpanded) return;

    const measure = () => {
      const bottomBarHeight =
        document.querySelector(".bottom-tab-bar")?.getBoundingClientRect().height ?? 0;
      // スクロール位置に依存しないよう、スクロール量を足して文書上の位置に直す
      const scroller = element.closest(".app-content");
      const top = element.getBoundingClientRect().top + (scroller?.scrollTop ?? 0);
      const available = Math.max(
        MIN_COLLAPSED_HEIGHT,
        window.innerHeight - top - bottomBarHeight - SHELF_PEEK_HEIGHT,
      );
      setMaxHeight(element.scrollHeight > available + COLLAPSE_THRESHOLD ? available : null);
    };

    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [text, isExpanded]);

  const isCollapsed = !isExpanded && maxHeight !== null;

  return (
    <div className="book-detail__description-wrapper">
      <div
        ref={ref}
        className={`book-detail__description ${isCollapsed ? "book-detail__description--collapsed" : ""}`}
        style={isCollapsed ? { maxHeight } : undefined}
      >
        {text}
      </div>
      {isCollapsed && (
        <button
          type="button"
          className="book-detail__description-more"
          onClick={() => setIsExpanded(true)}
        >
          続きを読む
        </button>
      )}
    </div>
  );
}
