import { readDatabase, writeDatabase } from "./storage";
import type { Book, BookFormValues, SavedBook } from "./types";

function createLocalId(): string {
  return globalThis.crypto?.randomUUID() ?? `${Date.now()}-${Math.random()}`;
}

export function listSavedBooks(): SavedBook[] {
  return readDatabase().books;
}

/** 問題集DBのIDから、本棚に登録済みの問題集を探す */
export function findSavedBookById(id: string): SavedBook | undefined {
  if (!id) return undefined;
  return listSavedBooks().find((book) => book.id === id);
}

/** 本棚に新しく追加するときのフォームの初期値 */
export function createBookFormValues(book?: Partial<Book>): BookFormValues {
  return {
    id: book?.id ?? "",
    title: book?.title ?? "",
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
  };
}

export function saveBook(values: BookFormValues): SavedBook {
  const now = new Date().toISOString();
  const savedBook: SavedBook = {
    ...values,
    localId: createLocalId(),
    createdAt: now,
    updatedAt: now,
  };
  const database = readDatabase();

  writeDatabase({
    ...database,
    books: [...database.books, savedBook],
  });

  return savedBook;
}

export function updateBook(localId: string, values: BookFormValues): SavedBook {
  const database = readDatabase();
  const currentBook = database.books.find((book) => book.localId === localId);

  if (!currentBook) {
    throw new Error("更新対象の問題集が見つかりませんでした。");
  }

  const updatedBook: SavedBook = {
    ...values,
    localId,
    createdAt: currentBook.createdAt,
    updatedAt: new Date().toISOString(),
  };

  writeDatabase({
    ...database,
    books: database.books.map((book) => (book.localId === localId ? updatedBook : book)),
  });

  return updatedBook;
}

export function deleteBook(localId: string): void {
  const database = readDatabase();

  if (!database.books.some((book) => book.localId === localId)) {
    throw new Error("削除対象の問題集が見つかりませんでした。");
  }

  writeDatabase({
    ...database,
    books: database.books.filter((book) => book.localId !== localId),
  });
}
