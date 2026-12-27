"use server";

import { DeleteCommand, GetCommand, PutCommand, QueryCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { DeleteObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { db } from "@/lib/db";
import { randomUUID } from "crypto";
import { LOCKED_MESSAGE, getRole, hasRole } from "@/lib/auth";
import { getExam } from "@/lib/examStore";
import type { ExamQuestion } from "@/lib/exams";
import { fetchPhoto, photoKey, photoUrl } from "@/lib/photos";
import { s3, S3_BUCKET_NAME } from "@/lib/s3";
import { KNOWLEDGE_USER_ID } from "@/lib/user";
import {
  MISTAKE_ID_PREFIX,
  MISTAKE_KINDS,
  getMistakeSubjectLabel,
  isEssaySubject,
  isGraduated,
  isMistakeSubject,
  isMistakeKind,
  type Mistake,
  type MistakeExplanation,
  type MistakeKind,
  type MistakeSubject,
} from "@/lib/mistakes";

const TABLE_NAME = "study_quest-knowledge";
const S3_PREFIX = "mistakes";

type Result<T = undefined> = { success: true; data?: T } | { success: false; error: string };

function errorMessage(error: unknown, fallback: string) {
  return (error as Error)?.message || fallback;
}

type ImageInput = { buffer: Buffer; mimeType: string };

async function uploadImages(cardId: string, label: string, files: File[]) {
  const urls: string[] = [];
  const inputs: ImageInput[] = [];
  for (const [i, file] of files.entries()) {
    if (!file || file.size === 0) continue;
    const buffer = Buffer.from(await file.arrayBuffer());
    const mimeType = file.type || "image/jpeg";
    const ext = mimeType === "image/png" ? "png" : "jpg";
    const key = `${S3_PREFIX}/${cardId}/${label}-${i + 1}-${randomUUID()}.${ext}`;
    await s3.send(new PutObjectCommand({ Bucket: S3_BUCKET_NAME, Key: key, Body: buffer, ContentType: mimeType }));
    urls.push(photoUrl(key));
    inputs.push({ buffer, mimeType });
  }
  return { urls, inputs };
}

async function fetchImages(urls: string[]): Promise<ImageInput[]> {
  return Promise.all(
    urls.map(async (url) => {
      const res = await fetchPhoto(photoKey(url));
      if (!res.ok) throw new Error(`画像を読み込めませんでした (${res.status})`);
      return { buffer: Buffer.from(await res.arrayBuffer()), mimeType: res.headers.get("content-type") || "image/jpeg" };
    }),
  );
}

/**
 * 写真から間違いの説明を作る（お父さんが確かめるまでは娘には見せない下書き）
 */
async function explainWithGemini(params: {
  subject: MistakeSubject;
  school: string;
  year: string;
  question: string;
  kind: MistakeKind;
  memo?: string;
  problem: ImageInput[];
  myAnswer: ImageInput[];
  answerKey: ImageInput[];
}): Promise<{ explanation: MistakeExplanation; aiKind?: MistakeKind }> {
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
  const model = genAI.getGenerativeModel({
    model: "gemini-3-flash-preview",
    generationConfig: { responseMimeType: "application/json" },
  });

  const subjectName = getMistakeSubjectLabel(params.subject, false);
  const essay = isEssaySubject(params.subject);
  const tekisei = params.subject === "tekisei1" || params.subject === "tekisei2";
  const kindLabel = MISTAKE_KINDS.find((k) => k.id === params.kind)?.label ?? "";
  const kindList = MISTAKE_KINDS.map((k) => `${k.id}（${k.label}）`).join(" / ");

  const role = tekisei
    ? `あなたは公立中高一貫校の【${subjectName}】の対策を教える、教え方の上手な先生です。適性検査は教科をまたいで、資料や会話文を読み取り、筋道を立てて考え、自分の言葉で書く力を見る試験です。`
    : `あなたは中学受験の【${subjectName}】を教える、教え方の上手な先生です。`;
  const essayRule = essay
    ? `
- これは自分の考えを書く作文の問題で、答えは1つに決まらない。「正しい答え」ではなく、問題の条件（字数・段落・立場など）を満たした「よい答えの例」を1つ書く
- 本人の答えがあれば、条件を守れているか・理由や具体例があるか・問いに答えているか、の観点で足りなかったところを具体的に書く。良かったところも1つ添える
- "keyPoints" に、この作文で採点されるときに大事なところを3〜4つ、大事な順に挙げる。それぞれ「何が大事か(title)」「なぜ大事か。採点する人が何を見ているか(why、2文ほど)」「よい答えの例のどの文でそうしているか。例から「」で引用する(inExample)」を書く。問題文の条件（字数・段落・立場・配慮など）は必ず1つ以上入れる`
    : tekisei
      ? `
- 資料・表・グラフ・会話文のどこから読み取れるかを、解き方の手順の中で必ず示す
- 記述の設問は、採点で見られそうな要素（入れるべき言葉・条件）を挙げる`
      : "";
  const prompt = `${role}
小学6年生の女の子が、${params.school} ${params.year} の過去問の「${params.question}」を間違えました。
本人が選んだ間違いの種類: ${kindLabel}
${params.memo ? `本人のひとこと: ${params.memo}\n` : ""}
このあとに写真が続きます。
・【問題】の写真: ${params.problem.length}枚
・【本人の答え】の写真: ${params.myAnswer.length}枚${params.myAnswer.length === 0 ? "（なし）" : ""}
・【正解・解説】の写真: ${params.answerKey.length}枚${params.answerKey.length === 0 ? "（なし。あなたが解いてください）" : "（あれば必ずこれを正として、それに沿って説明する）"}

# ルール
- 写真から読み取れないこと・自信のないことは推測で埋めず、「写真から読み取れませんでした」と書く
- 【正解・解説】の写真があるときは、その答えと考え方からはみ出さない
- 本人に語りかける、やさしい口調。式や数値は省略しない
- "phrase" は、この問題でいちばん大事な考え方を、口ずさめる五七五（5音・7音・5音）にした一節。「上五　中七　下五」のように全角スペースで区切る。音は ひらがなにして数える（「きゃ」などの小さい字は前の字と合わせて1音、「っ」「ー」「ん」は1音）。書く前に3つの句の音を数え、5・7・5 になっているか確かめる。字余りは1音まで。標語のように短く、この問題の核心が入っていること。ふつうの文と同じく漢字かな交じりで書く（小6で習う漢字まで）。下の例をまねせず、この問題に合わせて作る
- 本人の答えの写真があれば、どこでつまずいたかを具体的に指摘する${essayRule}

# 出力（このJSONだけ）
{
  "problemSummary": "写真から読み取った問題の要点（2〜3文）",
  "correctAnswer": "${essay ? "よい答えの例（条件を満たした作文の例）" : "正しい答え"}",
  "cause": "${essay ? "足りなかったところと良かったところ（2〜4文）" : "なぜ間違えたか（本人の答えから分かることを具体的に、2〜3文）"}",
  "steps": ${essay ? '["書き方の手順1（例: 問いと条件を確かめる）", "手順2", "..."]' : '["正しい解き方の手順1（式も）", "手順2", "..."]'},
  "phrase": "五七五の一節（例: 割合は　くらべる量を　もとで割る）",
  "point": "次に同じ型の問題が出たとき、最初にやること（1文）",${essay ? `
  "keyPoints": [{"title": "大事なところ", "why": "なぜ大事か（採点で見られること）", "inExample": "よい答えの例の「…」の文"}],` : ""}
  "kind": "写真から考えた間違いの種類。次のidのどれか1つ: ${kindList}"
}`;

  const toPart = (label: string, imgs: ImageInput[]) =>
    imgs.flatMap((img, i) => [
      { text: `【${label}】${i + 1}枚目` },
      { inlineData: { data: img.buffer.toString("base64"), mimeType: img.mimeType } },
    ]);

  const parts = [
    { text: prompt },
    ...toPart("問題", params.problem),
    ...toPart("本人の答え", params.myAnswer),
    ...toPart("正解・解説", params.answerKey),
  ];
  // 混み合い（503）・一時的な失敗は少し待って2回までやり直す
  let result;
  for (let attempt = 0; ; attempt++) {
    try {
      result = await model.generateContent(parts);
      break;
    } catch (e) {
      const msg = String((e as Error)?.message ?? "");
      if (attempt >= 2 || !/503|429|overloaded|high demand|unavailable/i.test(msg)) throw e;
      await new Promise((r) => setTimeout(r, 4000 * (attempt + 1)));
    }
  }

  let text = result.response.text().replace(/```json|```/g, "");
  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  if (first !== -1 && last !== -1) text = text.substring(first, last + 1);
  const parsed = JSON.parse(text);

  const explanation: MistakeExplanation = {
    problemSummary: String(parsed.problemSummary ?? ""),
    correctAnswer: String(parsed.correctAnswer ?? ""),
    cause: String(parsed.cause ?? ""),
    steps: Array.isArray(parsed.steps) ? parsed.steps.map(String) : [],
    point: String(parsed.point ?? ""),
    phrase: parsed.phrase ? String(parsed.phrase) : undefined,
    keyPoints: Array.isArray(parsed.keyPoints)
      ? parsed.keyPoints.map((k: Record<string, unknown>) => ({
          title: String(k?.title ?? ""),
          why: String(k?.why ?? ""),
          inExample: String(k?.inExample ?? ""),
        }))
      : undefined,
  };
  // 空の項目（undefined）は DynamoDB に入れられないので落とす
  return {
    explanation: JSON.parse(JSON.stringify(explanation)) as MistakeExplanation,
    aiKind: isMistakeKind(parsed.kind) ? parsed.kind : undefined,
  };
}

/**
 * 間違いを1件登録する。写真をS3に置き、AIの説明（下書き）までつけて保存
 */
export async function createMistake(formData: FormData): Promise<Result<{ cardId: string }>> {
  try {
    if (!(await hasRole("kid"))) return { success: false, error: LOCKED_MESSAGE };
    const userId = String(formData.get("userId") ?? "");
    const school = String(formData.get("school") ?? "").trim();
    const year = String(formData.get("year") ?? "").trim();
    const subject = String(formData.get("subject") ?? "");
    const question = String(formData.get("question") ?? "").trim();
    const kind = String(formData.get("kind") ?? "");
    const memo = String(formData.get("memo") ?? "").trim();
    const problemFiles = formData.getAll("problem") as File[];
    const myAnswerFiles = formData.getAll("myAnswer") as File[];
    const answerKeyFiles = formData.getAll("answerKey") as File[];

    if (!userId || !school || !year || !question) return { success: false, error: "学校・年度・大問を入れてね。" };
    if (!isMistakeSubject(subject)) return { success: false, error: "教科を選んでね。" };
    if (!isMistakeKind(kind)) return { success: false, error: "間違いの種類を選んでね。" };
    if (!problemFiles.some((f) => f && f.size > 0)) return { success: false, error: "問題の写真を1枚以上えらんでね。" };

    const now = new Date().toISOString();
    const cardId = `${MISTAKE_ID_PREFIX}${now.replace(/[-:.]/g, "")}_${Math.random().toString(36).substring(2, 8)}`;

    const [problem, myAnswer, answerKey] = await Promise.all([
      uploadImages(cardId, "problem", problemFiles),
      uploadImages(cardId, "my-answer", myAnswerFiles),
      uploadImages(cardId, "answer-key", answerKeyFiles),
    ]);

    const item: Mistake = {
      userId,
      cardId,
      school,
      year,
      subject,
      question,
      kind,
      memo: memo || undefined,
      problemImages: problem.urls,
      myAnswerImages: myAnswer.urls,
      answerKeyImages: answerKey.urls,
      reviewStatus: "draft",
      attempts: [],
      graduated: false,
      createdAt: now,
      updatedAt: now,
    };

    // AIが失敗しても写真と記録は残す（管理画面で作り直せる）
    try {
      const ai = await explainWithGemini({
        subject, school, year, question, kind, memo,
        problem: problem.inputs, myAnswer: myAnswer.inputs, answerKey: answerKey.inputs,
      });
      item.explanation = ai.explanation;
      item.aiKind = ai.aiKind;
    } catch (aiError) {
      console.error("MISTAKE_EXPLAIN_FAILURE:", aiError);
      item.aiError = errorMessage(aiError, "AIの説明を作れませんでした");
    }

    await db.send(new PutCommand({ TableName: TABLE_NAME, Item: item }));
    return { success: true, data: { cardId } };
  } catch (error) {
    console.error("CREATE_MISTAKE_FAILURE:", error);
    return { success: false, error: errorMessage(error, "保存に失敗しちゃった。") };
  }
}

export async function getMistakes(userId: string): Promise<Result<Mistake[]>> {
  try {
    if (!(await hasRole("kid"))) return { success: false, error: LOCKED_MESSAGE };
    const items: Mistake[] = [];
    let lastKey: Record<string, unknown> | undefined;
    do {
      const res = await db.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          KeyConditionExpression: "userId = :uid AND begins_with(cardId, :p)",
          ExpressionAttributeValues: { ":uid": userId, ":p": MISTAKE_ID_PREFIX },
          ExclusiveStartKey: lastKey,
        }),
      );
      items.push(...((res.Items ?? []) as Mistake[]));
      lastKey = res.LastEvaluatedKey;
    } while (lastKey);
    items.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.cardId.localeCompare(b.cardId));
    return { success: true, data: await Promise.all(items.map(forViewer)) };
  } catch (error) {
    console.error("GET_MISTAKES_FAILURE:", error);
    return { success: false, error: errorMessage(error, "読み込みに失敗しちゃった。") };
  }
}

// お父さんの確認が済むまで、AIの下書きは娘の画面に送らない
async function forViewer(item: Mistake): Promise<Mistake> {
  if (item.reviewStatus === "approved" || (await getRole()) === "parent") return item;
  const visible = { ...item };
  delete visible.explanation;
  delete visible.aiKind;
  delete visible.aiError;
  return visible;
}

async function loadMistake(userId: string, cardId: string) {
  if (!cardId.startsWith(MISTAKE_ID_PREFIX)) return undefined;
  const res = await db.send(new GetCommand({ TableName: TABLE_NAME, Key: { userId, cardId } }));
  return res.Item as Mistake | undefined;
}

export async function getMistake(userId: string, cardId: string): Promise<Result<Mistake>> {
  try {
    if (!(await hasRole("kid"))) return { success: false, error: LOCKED_MESSAGE };
    const item = await loadMistake(userId, cardId);
    if (!item) return { success: false, error: "見つかりませんでした。" };
    return { success: true, data: await forViewer(item) };
  } catch (error) {
    console.error("GET_MISTAKE_FAILURE:", error);
    return { success: false, error: errorMessage(error, "読み込みに失敗しちゃった。") };
  }
}

/**
 * 過去問から入ったカードの解説（お父さんが確かめたもの）を、過去問のデータから出す
 */
export async function getMistakeQuestion(cardId: string): Promise<Result<{ q: ExamQuestion; pageImages: string[] }>> {
  try {
    if (!(await hasRole("kid"))) return { success: false, error: LOCKED_MESSAGE };
    const from = (await loadMistake(KNOWLEDGE_USER_ID, cardId))?.exam;
    const exam = from && (await getExam(from.examId));
    const q = exam?.questions.find((x) => x.id === from?.questionId);
    if (!exam || !q) return { success: false, error: "解説が見つかりませんでした。" };
    return { success: true, data: { q, pageImages: exam.pageImages } };
  } catch (error) {
    console.error("GET_MISTAKE_QUESTION_FAILURE:", error);
    return { success: false, error: errorMessage(error, "読み込みに失敗しちゃった。") };
  }
}

/**
 * 過去問から入ったカードの、間違いの種類を選ぶ
 */
export async function setMistakeKind(cardId: string, kind: MistakeKind): Promise<Result> {
  try {
    if (!(await hasRole("kid"))) return { success: false, error: LOCKED_MESSAGE };
    if (!isMistakeKind(kind)) return { success: false, error: "間違いの種類を選んでね。" };
    if (!(await loadMistake(KNOWLEDGE_USER_ID, cardId))?.exam) return { success: false, error: "見つかりませんでした。" };
    await db.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { userId: KNOWLEDGE_USER_ID, cardId },
        UpdateExpression: "SET kind = :k",
        ConditionExpression: "attribute_exists(cardId)",
        ExpressionAttributeValues: { ":k": kind },
      }),
    );
    return { success: true };
  } catch (error) {
    console.error("SET_MISTAKE_KIND_FAILURE:", error);
    return { success: false, error: "保存に失敗しちゃった。もう一度押してね。" };
  }
}

/**
 * 解き直しの結果を記録する。2回続けて解けたら卒業
 */
export async function recordAttempt(userId: string, cardId: string, solved: boolean): Promise<Result<Mistake>> {
  try {
    if (!(await hasRole("kid"))) return { success: false, error: LOCKED_MESSAGE };
    const item = await loadMistake(userId, cardId);
    if (!item) return { success: false, error: "見つかりませんでした。" };
    const attempts = [...(item.attempts ?? []), { date: new Date().toISOString(), solved }];
    const graduated = isGraduated(attempts);
    const updatedAt = new Date().toISOString();
    await db.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { userId, cardId },
        UpdateExpression: "SET attempts = :a, graduated = :g, updatedAt = :u",
        ExpressionAttributeValues: { ":a": attempts, ":g": graduated, ":u": updatedAt },
      }),
    );
    return { success: true, data: await forViewer({ ...item, attempts, graduated, updatedAt }) };
  } catch (error) {
    console.error("RECORD_ATTEMPT_FAILURE:", error);
    return { success: false, error: errorMessage(error, "記録に失敗しちゃった。") };
  }
}

/**
 * お父さんの確認: 説明・種類を直して保存。approve=true で娘の画面に説明が出る
 */
export async function reviewMistake(
  userId: string,
  cardId: string,
  changes: { explanation: MistakeExplanation; kind: MistakeKind; approve: boolean },
): Promise<Result> {
  try {
    if (!(await hasRole("parent"))) return { success: false, error: LOCKED_MESSAGE };
    if (!isMistakeKind(changes.kind)) return { success: false, error: "種類が正しくありません。" };
    const item = await loadMistake(userId, cardId);
    if (!item) return { success: false, error: "見つかりませんでした。" };
    await db.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { userId, cardId },
        UpdateExpression: "SET explanation = :e, kind = :k, reviewStatus = :r, updatedAt = :u",
        ExpressionAttributeValues: {
          ":e": changes.explanation,
          ":k": changes.kind,
          ":r": changes.approve ? "approved" : "draft",
          ":u": new Date().toISOString(),
        },
      }),
    );
    return { success: true };
  } catch (error) {
    console.error("REVIEW_MISTAKE_FAILURE:", error);
    return { success: false, error: errorMessage(error, "保存に失敗しました。") };
  }
}

/**
 * AIの説明を作り直す（下書きに戻る）
 */
export async function regenerateExplanation(userId: string, cardId: string): Promise<Result> {
  try {
    if (!(await hasRole("parent"))) return { success: false, error: LOCKED_MESSAGE };
    const item = await loadMistake(userId, cardId);
    if (!item) return { success: false, error: "見つかりませんでした。" };
    if (item.exam || !item.kind) return { success: false, error: "過去問から入ったものは、AIの説明を使いません。" };
    const [problem, myAnswer, answerKey] = await Promise.all([
      fetchImages(item.problemImages ?? []),
      fetchImages(item.myAnswerImages ?? []),
      fetchImages(item.answerKeyImages ?? []),
    ]);
    const ai = await explainWithGemini({
      subject: item.subject, school: item.school, year: item.year, question: item.question,
      kind: item.kind, memo: item.memo, problem, myAnswer, answerKey,
    });
    await db.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { userId, cardId },
        UpdateExpression: "SET explanation = :e, aiKind = :ak, reviewStatus = :r, updatedAt = :u REMOVE aiError",
        ExpressionAttributeValues: {
          ":e": ai.explanation,
          ":ak": ai.aiKind ?? null,
          ":r": "draft",
          ":u": new Date().toISOString(),
        },
      }),
    );
    return { success: true };
  } catch (error) {
    console.error("REGENERATE_EXPLANATION_FAILURE:", error);
    return { success: false, error: errorMessage(error, "AIの説明を作れませんでした。") };
  }
}

/**
 * 1件削除する（S3の写真も消す）
 */
export async function deleteMistake(userId: string, cardId: string): Promise<Result> {
  try {
    if (!(await hasRole("parent"))) return { success: false, error: LOCKED_MESSAGE };
    const item = await loadMistake(userId, cardId);
    if (!item) return { success: false, error: "見つかりませんでした。" };
    // 過去問から入ったカードの画像は、過去問の問題用紙そのものなので消さない
    const urls = item.exam ? [] : [...(item.problemImages ?? []), ...(item.myAnswerImages ?? []), ...(item.answerKeyImages ?? [])];
    for (const url of urls) {
      try {
        const key = photoKey(url);
        await s3.send(new DeleteObjectCommand({ Bucket: S3_BUCKET_NAME, Key: key }));
      } catch (s3Error) {
        console.error("MISTAKE_IMAGE_DELETE_FAILURE (Non-blocking):", s3Error);
      }
    }
    await db.send(new DeleteCommand({ TableName: TABLE_NAME, Key: { userId, cardId } }));
    return { success: true };
  } catch (error) {
    console.error("DELETE_MISTAKE_FAILURE:", error);
    return { success: false, error: errorMessage(error, "削除に失敗しました。") };
  }
}
