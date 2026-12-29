// 過去問の間違いノート（/mistakes・/admin/mistakes）で使う定義
// データはナレッジと同じ表 study_quest-knowledge に、cardId の頭文字 mistake_ で入れる
import { KNOWLEDGE_SUBJECTS } from "@/lib/subjects";

export const MISTAKE_ID_PREFIX = "mistake_";

// 教科: ナレッジの4科目＋公立中高一貫校（札幌開成）の適性検査Ⅰ・Ⅱ
// 開成の一次検査は適性検査Ⅰ・Ⅱの2つ（2027年度 実施要項）。Ⅱは自分の考えを書く作文寄り
export const MISTAKE_SUBJECTS = [
  ...KNOWLEDGE_SUBJECTS,
  { id: "tekisei1", label: "適性検査Ⅰ", emoji: "🧩" },
  { id: "tekisei2", label: "適性検査Ⅱ", emoji: "✍️" },
] as const;

export type MistakeSubject = (typeof MISTAKE_SUBJECTS)[number]["id"];

export function isMistakeSubject(value: unknown): value is MistakeSubject {
  return MISTAKE_SUBJECTS.some((s) => s.id === value);
}

export function getMistakeSubjectLabel(id: string, withEmoji = true) {
  const subject = MISTAKE_SUBJECTS.find((s) => s.id === id);
  if (!subject) return "";
  return withEmoji ? `${subject.emoji} ${subject.label}` : subject.label;
}

// 受ける学校は2校だけ（選択式）。学校ごとに出す教科をしぼる
// 札幌開成（市立の中等教育学校）は適性検査Ⅰ・Ⅱ、藤女子は普通の教科
export const MISTAKE_SCHOOLS: { name: string; subjects: MistakeSubject[] }[] = [
  { name: "札幌開成", subjects: ["tekisei1", "tekisei2"] },
  { name: "藤女子", subjects: ["math", "japanese", "science", "society"] },
];

// 大問・小問はボタンで選ぶ
export const DAIMON_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8];
export const SHOMON_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8];

export function formatQuestion(daimon: number, shomon: number | null) {
  return shomon ? `大問${daimon} (${shomon})` : `大問${daimon}`;
}

// 作文のように答えが1つに決まらない教科（説明の見出しを「よい答えの例」などに変える）
export function isEssaySubject(id: string) {
  return id === "tekisei2";
}

export const MISTAKE_KINDS = [
  { id: "calc", label: "計算ミス", emoji: "🔢" },
  { id: "misread", label: "問題の読み違い", emoji: "👀" },
  { id: "careless", label: "書き間違い・うっかり", emoji: "✏️" },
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

// Gemini が作る説明の形（お父さんが管理画面で直せる）
// 作文で大事なところ: 何が大事か・なぜ大事か・よい答えの例のどこでそうしているか
export type MistakeKeyPoint = { title: string; why: string; inExample: string };

export type MistakeExplanation = {
  problemSummary: string; // 写真から読み取った問題の要約
  correctAnswer: string; // 正しい答え
  cause: string; // なぜ間違えたか
  steps: string[]; // 正しい解き方の手順
  point: string; // 次に同じ型が出たときに最初にやること（1文）
  phrase?: string; // 覚えやすい一節（五七五。「上五　中七　下五」を全角スペースで区切る）
  keyPoints?: MistakeKeyPoint[]; // 作文だけ: 採点で大事なところ
};

// tryId は、過去問を解き直してまたまちがえた回（ノートで押した ⭕/❌ には無い）
export type MistakeAttempt = { date: string; solved: boolean; tryId?: string };

export type Mistake = {
  userId: string;
  cardId: string;
  school: string;
  year: string;
  subject: MistakeSubject;
  question: string; // 大問・小問（例: 大問3(2)）
  kind?: MistakeKind; // 過去問から自動で入ったものは、選ぶまで無い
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
  // 過去問（/exams）から入ったもの。tryId は、初めてまちがえた回。
  // 問題の画像は過去問と共用なので、カードを消しても画像は消さない
  exam?: { examId: string; questionId: string; tryId: string; phrase: string };
};

export const examMistakePrefix = (examId: string) => `${MISTAKE_ID_PREFIX}exam_${examId}_`;

// 2(5)① → mistake_exam_…_2-5-1、2(2)ア → …_2-2-30a2（URL に使えるように、かな・漢字は文字の番号にする）
export const examMistakeId = (examId: string, questionId: string) =>
  examMistakePrefix(examId) + (questionId.normalize("NFKC").match(/\d+|[ぁ-んァ-ヶ一-龠]/g) ?? []).map((s) => (/\d/.test(s) ? s : s.charCodeAt(0).toString(16))).join("-");

// その回の ❌ を足した記録。もう入っている回なら undefined
export function withMiss(card: Mistake, tryId: string, date: string): MistakeAttempt[] | undefined {
  if (card.exam?.tryId === tryId || card.attempts.some((a) => a.tryId === tryId)) return undefined;
  return [...card.attempts, { date, solved: false, tryId }];
}

// その回の分を取り消した記録。その回で入ったカードで、ほかの記録がなければ "delete"。変わらなければ undefined
export function withoutTry(card: Mistake, tryId: string): MistakeAttempt[] | "delete" | undefined {
  const rest = card.attempts.filter((a) => a.tryId !== tryId);
  if (card.exam?.tryId === tryId && rest.length === 0) return "delete";
  return rest.length === card.attempts.length ? undefined : rest;
}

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
