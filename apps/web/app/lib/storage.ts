const STORAGE_KEY = "kiss4da.database";
const DATABASE_VERSION = 1;

export type LocalDatabase = {
  version: typeof DATABASE_VERSION;
  internalId: string;
  userName: string;
  books: import("./types").SavedBook[];
  arrangements: import("./types").SavedArrangement[];
};

export type DatabaseWriteSource = "local" | "remote";

const writeListeners = new Set<(source: DatabaseWriteSource) => void>();

/** ローカルデータベースへの書き込みを購読する（クラウド同期用） */
export function subscribeDatabaseWrite(
  listener: (source: DatabaseWriteSource) => void,
): () => void {
  writeListeners.add(listener);
  return () => writeListeners.delete(listener);
}

function emptyDatabase(): LocalDatabase {
  return { version: DATABASE_VERSION, internalId: "", userName: "", books: [], arrangements: [] };
}

function isLocalDatabase(value: unknown): value is LocalDatabase {
  if (!value || typeof value !== "object") {
    return false;
  }

  const database = value as Partial<LocalDatabase>;
  return (
    database.version === DATABASE_VERSION &&
    Array.isArray(database.books) &&
    (database.internalId === undefined || typeof database.internalId === "string") &&
    (database.userName === undefined || typeof database.userName === "string") &&
    (database.arrangements === undefined || Array.isArray(database.arrangements))
  );
}

function parseDatabase(serialized: string): LocalDatabase {
  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    throw new Error("ローカルの保存データを読み込めませんでした。");
  }

  return normalizeDatabase(parsed);
}

export function normalizeDatabase(parsed: unknown): LocalDatabase {
  if (!isLocalDatabase(parsed)) {
    throw new Error("ローカルの保存データの形式が正しくありません。");
  }

  return {
    ...parsed,
    internalId: parsed.internalId ?? "",
    userName: parsed.userName ?? "",
    arrangements: parsed.arrangements ?? [],
  };
}

export function readDatabase(): LocalDatabase {
  if (typeof window === "undefined") {
    return emptyDatabase();
  }

  const serialized = window.localStorage.getItem(STORAGE_KEY);
  if (!serialized) {
    return emptyDatabase();
  }

  return parseDatabase(serialized);
}

export function writeDatabase(
  database: LocalDatabase,
  source: DatabaseWriteSource = "local",
): void {
  if (typeof window === "undefined") {
    throw new Error("ブラウザ上でのみ保存できます。");
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(database));
  } catch {
    throw new Error("問題集をローカルに保存できませんでした。");
  }

  for (const listener of writeListeners) {
    listener(source);
  }
}

export function getOrCreateInternalId(): string {
  const database = readDatabase();

  if (database.internalId) {
    return database.internalId;
  }

  const internalId = crypto.randomUUID();
  writeDatabase({ ...database, internalId });
  return internalId;
}

export function getSavedUserName(): string {
  return readDatabase().userName;
}

export function saveUserName(userName: string): void {
  const database = readDatabase();
  writeDatabase({ ...database, userName });
}

export function exportDatabase(): string {
  return JSON.stringify(readDatabase(), null, 2);
}

export function importDatabase(serialized: string): void {
  writeDatabase(parseDatabase(serialized));
}

export function clearDatabase(): void {
  writeDatabase({
    version: DATABASE_VERSION,
    internalId: "",
    userName: "",
    books: [],
    arrangements: [],
  });
}
