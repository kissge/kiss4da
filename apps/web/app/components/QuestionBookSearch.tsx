import { useEffect, useState } from "react";

import { apiClient } from "../lib/apiClient";
import type { Book, SavedBook } from "../lib/types";

type QuestionBookSearchProps = {
  savedBooks: SavedBook[];
  onSelectBook: (book: Book) => void;
  onAddBook: (query: string) => void;
  onBookAdded?: () => void;
  excludedBookIds?: string[];
};

const EMPTY_EXCLUDED_BOOK_IDS: string[] = [];

export function QuestionBookSearch({
  savedBooks,
  onSelectBook,
  onAddBook,
  onBookAdded,
  excludedBookIds = EMPTY_EXCLUDED_BOOK_IDS,
}: QuestionBookSearchProps) {
  const [query, setQuery] = useState("");
  const [books, setBooks] = useState<Book[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isSuggestionsOpen, setIsSuggestionsOpen] = useState(false);

  const finishAdding = () => {
    setQuery("");
    setBooks([]);
    setIsSuggestionsOpen(false);
    onBookAdded?.();
  };

  useEffect(() => {
    const trimmedQuery = query.trim();

    if (!trimmedQuery) {
      setBooks([]);
      setSearchError(null);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    setIsSearching(true);
    const timeoutId = window.setTimeout(async () => {
      setSearchError(null);

      try {
        const response = await apiClient.books.$get(
          { query: { q: trimmedQuery } },
          { init: { signal: controller.signal } },
        );

        if (!response.ok) {
          throw new Error(`問題集の検索に失敗しました (${response.status})`);
        }

        const data = await response.json();
        setBooks(
          excludedBookIds.length > 0
            ? data.results.filter((book) => !excludedBookIds.includes(book.id))
            : data.results,
        );
        setIsSuggestionsOpen(true);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }

        setBooks([]);
        setSearchError(error instanceof Error ? error.message : "問題集の検索に失敗しました");
      } finally {
        setIsSearching(false);
      }
    }, 250);

    return () => {
      controller.abort();
      window.clearTimeout(timeoutId);
    };
  }, [excludedBookIds, query]);

  return (
    <div className="question-book-search">
      <div className="question-book-search__heading">
        <h2>問題集を追加</h2>
        <span>タイトルや著者名で検索</span>
      </div>
      <div className="question-book-form">
        <label className="sr-only" htmlFor="question-book-search">
          問題集を検索
        </label>
        <div
          className="question-book-combobox"
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              setIsSuggestionsOpen(false);
            }
          }}
        >
          <input
            id="question-book-search"
            name="questionBook"
            role="combobox"
            aria-autocomplete="list"
            aria-controls="question-book-suggestions"
            aria-expanded={isSuggestionsOpen}
            type="text"
            placeholder="問題集を検索"
            className="question-book-form__input"
            autoComplete="off"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setIsSuggestionsOpen(true);
            }}
            onFocus={() => setIsSuggestionsOpen(Boolean(query.trim()))}
          />
          {isSuggestionsOpen && query.trim() && (
            <div
              id="question-book-suggestions"
              className="question-book-suggestions"
              role="listbox"
              // Safari does not focus buttons on tap, so keep focus on the input
              // to prevent blur from closing the list before the click.
              onMouseDown={(event) => event.preventDefault()}
            >
              {isSearching && <p className="question-book-suggestions__status">検索中...</p>}
              {searchError && (
                <p className="question-book-suggestions__status question-book-suggestions__status--error">
                  {searchError}
                </p>
              )}
              {!isSearching && !searchError && books.length === 0 && (
                <p className="question-book-suggestions__status">見つかりません（追加は可能）</p>
              )}
              {!isSearching &&
                !searchError &&
                books.map((book) => {
                  const isSaved = savedBooks.some((savedBook) => savedBook.id === book.id);

                  return (
                    <button
                      key={book.id}
                      type="button"
                      className="question-book-suggestion"
                      role="option"
                      onClick={() => {
                        onSelectBook(book);
                        finishAdding();
                      }}
                    >
                      <img
                        src={book.thumbnailURL}
                        alt=""
                        className="question-book-suggestion__thumbnail"
                      />
                      <span className="question-book-suggestion__info">
                        <strong>{book.title}</strong>
                        <span>{book.author}</span>
                      </span>
                      {isSaved && <span className="question-book-suggestion__badge">登録済</span>}
                    </button>
                  );
                })}
            </div>
          )}
        </div>
        <button
          type="button"
          className="question-book-form__button"
          onClick={() => {
            onAddBook(query);
            finishAdding();
          }}
        >
          追加
        </button>
      </div>
    </div>
  );
}
