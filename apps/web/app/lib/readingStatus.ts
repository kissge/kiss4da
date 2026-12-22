import type { ReadingStatus } from "./types";

export const readingStatusLabels: Record<ReadingStatus, string> = {
  unread: "未読",
  "partially-read": "一部既読",
  read: "既読",
};
