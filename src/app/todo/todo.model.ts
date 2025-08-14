export type Priority = "low" | "normal" | "high";

export interface Task {
  id: string;
  title: string;
  done: boolean;
  due?: string; // YYYY-MM-DD
  priority: Priority;
  project?: string;
  createdAt: string; // ISO
}

export function uuid() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto)
    return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function priRank(p: Priority) {
  return p === "high" ? 3 : p === "normal" ? 2 : 1;
}

export function dateToNum(d?: string) {
  return d ? Number(d.replace(/-/g, "")) : Infinity;
}
