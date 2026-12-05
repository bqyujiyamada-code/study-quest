// 過去問の間違いノート（/mistakes・/admin/mistakes）で使う定義
// データはナレッジと同じ表 study_quest-knowledge に、cardId の頭文字 mistake_ で入れる
import type { SubjectType } from "@/lib/subjects";

export const MISTAKE_ID_PREFIX = "mistake_";

export const MISTAKE_KINDS = [
  { id: "calc", label: "計算ミス", emoji: "🔢" },
  { id: "misread", label: "問題の読み違い", emoji: "👀" },
  { id: "unknown", label: "知らなかった・忘れた", emoji: "📚" },
  { id: "method", label: "解き方が分からなかった", emoji: "🧭" },
  { id: "time", label: "時間切れ", emoji: "⏰" },
] as const;

export type MistakeKind = (typeof MISTAKE_KINDS)[number]["id"];

export function getMistakeKindLabel(id: string | undefined, withEmoji = true) {
  const kind = MISTAKE_KINDS.find((k) => k.id === id);
  if (!kind) return "";
  return withEmoji ? `${kind.emoji} ${kind.label}` : kind.label;
}

export function isMistakeKind(value: unknown): value is MistakeKind {
  return MISTAKE_KINDS.some((k) => k.id === value);
}

// Gemini が作る説明の形（パパが管理画面で直せる）
export type MistakeExplanation = {
  problemSummary: string; // 写真から読み取った問題の要約
  correctAnswer: string; // 正しい答え
  cause: string; // なぜ間違えたか
  steps: string[]; // 正しい解き方の手順
  point: string; // 次に同じ型が出たときの合言葉
};

export type MistakeAttempt = { date: string; solved: boolean };

export type Mistake = {
  userId: string;
  cardId: string;
  school: string;
  year: string;
  subject: SubjectType;
  question: string; // 大問・小問（例: 大問3(2)）
  kind: MistakeKind;
  memo?: string; // 娘のひとこと（任意）
  problemImages: string[];
  myAnswerImages: string[];
  answerKeyImages: string[];
  explanation?: MistakeExplanation;
  aiKind?: MistakeKind; // AI が写真から考えた種類（参考）
  aiError?: string;
  reviewStatus: "draft" | "approved";
  attempts: MistakeAttempt[];
  graduated: boolean;
  createdAt: string;
  updatedAt: string;
};

// 2回続けて解けたら卒業
export const GRADUATE_STREAK = 2;

export function isGraduated(attempts: MistakeAttempt[]) {
  if (attempts.length < GRADUATE_STREAK) return false;
  return attempts.slice(-GRADUATE_STREAK).every((a) => a.solved);
}

// 一覧の並び: 前回「まだ」→ まだ解き直していない → 前回「解けた」。同じ組の中は新しい順
export function reviewRank(m: Mistake) {
  const last = m.attempts[m.attempts.length - 1];
  if (!last) return 1;
  return last.solved ? 2 : 0;
}
