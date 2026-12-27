// 過去問（/exams）の形と採点。問題・解答例・解説の中身は、このリポジトリが公開なので
// コードに置かず DB に入れる（scripts/import-exam.mjs）
export const EXAM_ID_PREFIX = "exam_"; // 過去問の本体
export const EXAM_TRY_PREFIX = "examtry_"; // 解いた記録

export type ExamField =
  | { key: string; type: "choice"; label: string; options: string[] }
  | { key: string; type: "number"; label: string; unit: string }
  | { key: string; type: "letters"; label: string; max: number; prefix?: string; suffix?: string } // prefix・suffix は、解答用紙にはじめから書いてある字
  // 周る順番。S→A→Ⓑ→S を "SAB*S" と持つ（* は直前の記号に○）
  | { key: string; type: "route"; label: string; circle: boolean }
  // 説明を書く欄。機械では採点せず、お父さんが決める
  | { key: string; type: "text"; label: string }
  // マスに印を入れる。答えは "13 31"（上から1・左から3 と 上から3・左から1）
  | { key: string; type: "cells"; label: string; size: number; fixed: Record<string, string>; mark: string }
  // マスに線を引く。答えは "15:LD 41:UD"（どの辺とどの辺をつなぐか）
  | { key: string; type: "lines"; label: string; size: number; fixed: Record<string, string> };

export const LINE_SHAPES = [
  { key: "LR", label: "左と右" },
  { key: "UD", label: "上と下" },
  { key: "LD", label: "左と下" },
  { key: "RD", label: "右と下" },
  { key: "LU", label: "左と上" },
  { key: "RU", label: "右と上" },
];

export type ExamAnswer = Record<string, string>; // 欄の key → 書いた答え
export type ExamAnswers = Record<string, ExamAnswer>; // 設問の id → 答え

// 作文の採点の基準（問題用紙にあるもの）。key が length の項目は字数
export type RubricItem = { key: string; label: string; levels: { points: number; text: string }[] };
// word は、ますとは別のらんの名前。parts は、1問の中でますが分かれているときの、それぞれの名前。
// free は、ますのない広いらんに書く問題（字数の決まりがなく、min・max と字数の項目を持たない）
export type EssaySpec = { min?: number; max?: number; free?: boolean; word?: string; parts?: string[]; note?: string; rubric: RubricItem[] };

// 字の直し。wrong は答案に書いてある言葉、right は正しい書き方
export type Typo = { wrong: string; right: string; note: string };

// AI の仮の採点。points が null のものは AI が決められなかった項目
export type EssayAi = {
  text: string;
  word: string;
  items: Record<string, { points: number | null; reason: string }>;
  comment: string;
  typos?: Typo[];
};
// お父さんが決めた点とひとこと。typos は、お父さんが確かめたものだけ
export type EssayGrade = { points: Record<string, number>; comment: string; typos?: Typo[] };

// 娘の入力画面に渡してよいもの（正解と解説を含まない）
export type ExamQuestionPublic = {
  id: string;
  section: string;
  points: number;
  complete: boolean; // 完全解答
  pages: number[]; // 問題用紙のページ
  fields: ExamField[];
};

export type ExamQuestion = ExamQuestionPublic & {
  title: string;
  accept: ExamAnswer[]; // どれか1つの組と全部の欄が合えば正解
  essay?: EssaySpec; // 作文の問題だけ
  notSameAs?: string; // この id の問題と同じ答えなら不正解（「2つ書きましょう」の2つ目）
  check?: string[]; // 説明の問題だけ。お父さんが見るところ
  answer: string;
  phrase: string;
  summary: string;
  steps: { title: string; html: string }[];
  care: string[];
  first: string;
};

export type Exam = {
  examId: string;
  school: string;
  year: string;
  subject: string;
  minutes: number;
  pageImages: string[]; // 問題用紙 1ページ目から
  problemPdf: string;
  sheetPdf: string;
  questions: ExamQuestion[];
};

export type ExamTry = {
  tryId: string;
  examId: string;
  answers: ExamAnswers;
  correct: Record<string, boolean>;
  score?: number; // 作文は、お父さんが採点するまで無い
  createdAt: string;
  pending?: string[]; // お父さんの確認を待っている説明の問題
  // ここから下は作文だけ
  photos?: string[];
  ai?: Record<string, EssayAi>;
  aiError?: string;
  grades?: Record<string, EssayGrade>;
};

export function isEssayExam(exam: Exam) {
  return exam.questions.some((q) => q.essay);
}

export function scoreLabel(t: ExamTry) {
  if (t.score === undefined) return "採点待ち";
  return t.pending?.length ? `${t.score}点＋${t.pending.length}問は確認待ち` : `${t.score}点`;
}

// 原稿用紙の字数。2けたの数字は1ますに書くので1字と数える
export function countChars(text: string) {
  return [...text.normalize("NFC").replace(/\s/g, "").replace(/[0-9]{2}/g, "0")].length;
}

// ますが分かれている問題は、全部が指定どおりのときだけ点になる
export function lengthPoints(essay: EssaySpec, counts: number[]) {
  const top = essay.rubric.find((r) => r.key === "length")?.levels[0].points ?? 0;
  return counts.every((n) => n >= (essay.min ?? 0) && n <= (essay.max ?? Infinity)) ? top : 0;
}

export function cleanTypos(raw: unknown): Typo[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((t) => ({ wrong: String(t?.wrong ?? "").trim().slice(0, 60), right: String(t?.right ?? "").trim().slice(0, 60), note: String(t?.note ?? "").trim().slice(0, 200) }))
    .filter((t) => t.wrong && t.right && t.wrong !== t.right)
    .slice(0, 30);
}

// お父さんの採点を確かめて合計する。基準にない点・抜けた項目があれば null
export function totalGrades(questions: ExamQuestion[], raw: Record<string, EssayGrade>) {
  const grades: Record<string, EssayGrade> = {};
  let score = 0;
  for (const q of questions) {
    if (!q.essay) continue;
    const points: Record<string, number> = {};
    for (const r of q.essay.rubric) {
      const p = raw?.[q.id]?.points?.[r.key];
      if (!r.levels.some((l) => l.points === p)) return null;
      points[r.key] = p;
      score += p;
    }
    grades[q.id] = { points, comment: String(raw[q.id].comment ?? "").trim().slice(0, 1000), typos: cleanTypos(raw[q.id].typos) };
  }
  return { grades, score };
}

export const ROUTE_LETTERS = ["S", "A", "B", "C", "D", "E", "F"];

export function toPublicQuestion(q: ExamQuestion): ExamQuestionPublic {
  return { id: q.id, section: q.section, points: q.points, complete: q.complete, pages: q.pages, fields: q.fields };
}

export const cellTokens = (value: string): string[] => value.slice(0, 400).match(/[1-9]{2}/g) ?? [];

export function lineTokens(value: string): Record<string, string> {
  return Object.fromEntries([...value.slice(0, 400).matchAll(/([1-9]{2}):(LR|UD|LD|RD|LU|RU)/g)].map((m) => [m[1], m[2]]));
}

function isFreeCell(field: { size: number; fixed: Record<string, string> }, cell: string) {
  return Number(cell[0]) <= field.size && Number(cell[1]) <= field.size && !field.fixed[cell];
}

// 全角・小文字・空白や区切りのちがいをそろえる
export function normalizeAnswer(field: ExamField, value: unknown) {
  if (field.type === "text") return String(value ?? "").trim().slice(0, 1000);
  if (field.type === "cells") {
    const free = cellTokens(String(value ?? "")).filter((c) => isFreeCell(field, c));
    return [...new Set(free)].sort().join(" ");
  }
  if (field.type === "lines") {
    const lines = lineTokens(String(value ?? ""));
    return Object.keys(lines).filter((c) => isFreeCell(field, c)).sort().map((c) => `${c}:${lines[c]}`).join(" ");
  }
  const text = String(value ?? "").normalize("NFKC").trim().slice(0, 40);
  if (field.type === "number") {
    const digits = text.replace(field.unit, "").replace(/[\s,分]/g, "");
    return /^\d+$/.test(digits) ? String(Number(digits)) : digits;
  }
  if (field.type === "letters") {
    const letters = text.toUpperCase().replace(/[^A-Z]/g, "");
    // はじめから書いてある字も入れてくれたときは、取りのぞく
    const start = field.prefix && letters.startsWith(field.prefix) ? field.prefix.length : 0;
    const end = field.suffix && letters.endsWith(field.suffix) ? field.suffix.length : 0;
    return letters.slice(start, Math.max(start, letters.length - end));
  }
  if (field.type === "route") return text.toUpperCase().replace(/[^A-Z*]/g, "");
  return text;
}

export function cleanAnswers(questions: ExamQuestionPublic[], raw: ExamAnswers | undefined): ExamAnswers {
  return Object.fromEntries(
    questions.map((q) => [q.id, Object.fromEntries(q.fields.map((f) => [f.key, normalizeAnswer(f, raw?.[q.id]?.[f.key])]))]),
  );
}

export function gradeExam(questions: ExamQuestion[], answers: ExamAnswers) {
  const correct: Record<string, boolean> = {};
  const pending: string[] = [];
  for (const q of questions) {
    const repeated = q.notSameAs && q.fields.every((f) => answers[q.id]?.[f.key] === answers[q.notSameAs!]?.[f.key]);
    const matched = !repeated && q.accept.some((a) => q.fields.every((f) => f.type === "text" || normalizeAnswer(f, a[f.key]) === answers[q.id]?.[f.key]));
    if (matched && needsJudge(q, answers)) pending.push(q.id);
    correct[q.id] = matched && !q.fields.some((f) => f.type === "text");
  }
  return { correct, pending, score: scoreOf(questions, correct) };
}

export function scoreOf(questions: ExamQuestion[], correct: Record<string, boolean>) {
  return questions.reduce((n, q) => n + (correct[q.id] ? q.points : 0), 0);
}

// お父さんが決める問題か。説明が空らんのもの、ほかの欄がまちがっているものは、見なくても不正解
export function needsJudge(q: ExamQuestion, answers: ExamAnswers) {
  const texts = q.fields.filter((f) => f.type === "text");
  return texts.length > 0 && texts.every((f) => answers[q.id]?.[f.key])
    && q.accept.some((a) => q.fields.every((f) => f.type === "text" || normalizeAnswer(f, a[f.key]) === answers[q.id]?.[f.key]));
}

export function groupBySection<T extends { section: string }>(questions: T[]) {
  const groups: { section: string; questions: T[] }[] = [];
  for (const q of questions) {
    const last = groups[groups.length - 1];
    if (last?.section === q.section) last.questions.push(q);
    else groups.push({ section: q.section, questions: [q] });
  }
  return groups;
}

export function routeTokens(value: string) {
  return value.match(/[A-Z]\*?/g) ?? [];
}

export function showAnswer(field: ExamField, value: string | undefined) {
  if (!value) return "（空らん）";
  if (field.type === "number") return `${value.replace(field.unit, "")}${field.unit}`; // 「7回」と入れても「7回回」にしない
  if (field.type === "letters") return `${field.prefix ?? ""}${normalizeAnswer(field, value)}${field.suffix ?? ""}`;
  if (field.type === "route") {
    // 丸で囲んだ文字（Ⓐ = U+24B6）
    return routeTokens(value).map((t) => (t[1] ? String.fromCodePoint(0x24b6 + t.charCodeAt(0) - 65) : t[0])).join("→");
  }
  return value;
}
