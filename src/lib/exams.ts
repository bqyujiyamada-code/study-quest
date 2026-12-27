// 過去問（/exams）の形と採点。問題・解答例・解説の中身は、このリポジトリが公開なので
// コードに置かず DB に入れる（scripts/import-exam.mjs）
export const EXAM_ID_PREFIX = "exam_"; // 過去問の本体
export const EXAM_TRY_PREFIX = "examtry_"; // 解いた記録

export type ExamField =
  | { key: string; type: "choice"; label: string; options: string[] }
  | { key: string; type: "number"; label: string; unit: string }
  | { key: string; type: "letters"; label: string; max: number }
  // 周る順番。S→A→Ⓑ→S を "SAB*S" と持つ（* は直前の記号に○）
  | { key: string; type: "route"; label: string; circle: boolean };

export type ExamAnswer = Record<string, string>; // 欄の key → 書いた答え
export type ExamAnswers = Record<string, ExamAnswer>; // 設問の id → 答え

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
  score: number;
  createdAt: string;
};

export const ROUTE_LETTERS = ["S", "A", "B", "C", "D", "E", "F"];

export function toPublicQuestion(q: ExamQuestion): ExamQuestionPublic {
  return { id: q.id, section: q.section, points: q.points, complete: q.complete, pages: q.pages, fields: q.fields };
}

// 全角・小文字・空白や区切りのちがいをそろえる
export function normalizeAnswer(field: ExamField, value: unknown) {
  const text = String(value ?? "").normalize("NFKC").trim().slice(0, 40);
  if (field.type === "number") {
    const digits = text.replace(/[\s,分]/g, "");
    return /^\d+$/.test(digits) ? String(Number(digits)) : digits;
  }
  if (field.type === "letters") return text.toUpperCase().replace(/[^A-Z]/g, "");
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
  let score = 0;
  for (const q of questions) {
    correct[q.id] = q.accept.some((a) => q.fields.every((f) => normalizeAnswer(f, a[f.key]) === answers[q.id]?.[f.key]));
    if (correct[q.id]) score += q.points;
  }
  return { correct, score };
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
  if (field.type === "number") return `${value}${field.unit}`;
  if (field.type === "route") {
    // 丸で囲んだ文字（Ⓐ = U+24B6）
    return routeTokens(value).map((t) => (t[1] ? String.fromCodePoint(0x24b6 + t.charCodeAt(0) - 65) : t[0])).join("→");
  }
  return value;
}
