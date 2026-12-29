"use server";

import { randomUUID } from "crypto";
import { after } from "next/server";
import { DeleteCommand, PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { DeleteObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { LOCKED_MESSAGE, hasRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { gradeEssays, isDailyLimit, type SheetPhoto } from "@/lib/essayGrader";
import { EXAM_TABLE, getExam, getTry } from "@/lib/examStore";
import { EXAM_TRY_PREFIX, cleanAnswers, gradeExam, isEssayExam, judgeLevels, needsJudge, scoreOf, totalGrades, type EssayGrade, type Exam, type ExamAnswers, type ExamTry } from "@/lib/exams";
import { addExamMistakes, removeExamMistakes } from "@/lib/mistakeStore";
import { fetchPhoto, photoKey, photoUrl } from "@/lib/photos";
import { S3_BUCKET_NAME, s3 } from "@/lib/s3";
import { KNOWLEDGE_USER_ID } from "@/lib/user";

type Done = { success: true } | { success: false; error: string };

const newTryId = (examId: string, createdAt: string) => `${EXAM_TRY_PREFIX}${examId}_${createdAt.replace(/[-:.]/g, "")}`;
const tryKey = (tryId: string) => ({ userId: KNOWLEDGE_USER_ID, cardId: tryId });

/** 答えを採点して記録する。正解と解説は、記録したあとの結果の画面で初めて出す */
export async function submitExam(
  examId: string,
  raw: ExamAnswers,
): Promise<{ success: true; tryId: string } | { success: false; error: string }> {
  try {
    if (!(await hasRole("kid"))) return { success: false, error: LOCKED_MESSAGE };
    const exam = await getExam(String(examId));
    if (!exam || isEssayExam(exam)) return { success: false, error: "過去問が見つかりませんでした。" };
    const answers = cleanAnswers(exam.questions, raw);
    const createdAt = new Date().toISOString();
    const tryId = newTryId(exam.examId, createdAt);
    const item: ExamTry = { tryId, examId: exam.examId, answers, ...gradeExam(exam.questions, answers), createdAt };
    await db.send(new PutCommand({ TableName: EXAM_TABLE, Item: { ...tryKey(tryId), ...item } }));
    // ノートに入れられなくても採点は終わっているので、結果は出す（結果の画面のボタンで入れられる）
    const wrong = exam.questions.filter((q) => !item.correct[q.id] && !item.pending?.includes(q.id)).map((q) => q.id);
    await addExamMistakes(exam, tryId, wrong).catch((e) => console.error("ADD_EXAM_MISTAKES_FAILURE:", e));
    return { success: true, tryId };
  } catch (error) {
    console.error("SUBMIT_EXAM_FAILURE:", error);
    return { success: false, error: "採点に失敗しちゃった。答えは残っているから、もう一度押してね。" };
  }
}

// 仮の採点を書きこむ。その間に記録が消されていたら、何もしない
async function saveAi(exam: Exam, tryId: string, photos: SheetPhoto[]) {
  const update = (expression: string, values: Record<string, unknown>) =>
    db.send(new UpdateCommand({
      TableName: EXAM_TABLE, Key: tryKey(tryId), UpdateExpression: expression,
      ConditionExpression: "attribute_exists(cardId)", ExpressionAttributeValues: values,
    }));
  try {
    await update("SET ai = :a REMOVE aiError", { ":a": await gradeEssays(exam, photos) });
  } catch (error) {
    console.error("GRADE_ESSAY_FAILURE:", error);
    await update("SET aiError = :e", {
      ":e": isDailyLimit(error)
        ? "今日使えるAIの回数を使い切りました。毎日16〜17時ごろに戻るので、そのあと「AIの仮の採点をやり直す」を押してください。AIなしで採点することもできます。"
        : "AIの仮の採点に失敗しました。下のボタンでやり直せます。",
    }).catch(() => {});
  }
}

/** 作文の解答用紙の写真を受け取って記録する。仮の採点は、返事をしたあとに続けて行う */
export async function submitEssay(formData: FormData): Promise<{ success: true; tryId: string } | { success: false; error: string }> {
  try {
    if (!(await hasRole("kid"))) return { success: false, error: LOCKED_MESSAGE };
    const exam = await getExam(String(formData.get("examId") ?? ""));
    if (!exam || !isEssayExam(exam)) return { success: false, error: "過去問が見つかりませんでした。" };
    const files = formData.getAll("photo").filter((f): f is File => f instanceof File && f.size > 0);
    if (files.length === 0 || files.length > 4) return { success: false, error: "写真は1〜4枚で送ってね。" };
    if (files.some((f) => f.type !== "image/jpeg")) return { success: false, error: "この写真は送れないみたい。撮り直してみてね。" };

    const createdAt = new Date().toISOString();
    const tryId = newTryId(exam.examId, createdAt);
    const sheets: SheetPhoto[] = [];
    const photos: string[] = [];
    for (const [i, file] of files.entries()) {
      const data = Buffer.from(await file.arrayBuffer());
      const key = `answers/${tryId}/${i + 1}-${randomUUID()}.jpg`;
      await s3.send(new PutObjectCommand({ Bucket: S3_BUCKET_NAME, Key: key, Body: data, ContentType: "image/jpeg" }));
      sheets.push({ data, mimeType: "image/jpeg" });
      photos.push(photoUrl(key));
    }
    const item: ExamTry = { tryId, examId: exam.examId, answers: {}, correct: {}, photos, createdAt };
    await db.send(new PutCommand({ TableName: EXAM_TABLE, Item: { ...tryKey(tryId), ...item } }));
    after(() => saveAi(exam, tryId, sheets));
    return { success: true, tryId };
  } catch (error) {
    console.error("SUBMIT_ESSAY_FAILURE:", error);
    return { success: false, error: "写真を送れなかった。もう一度押してね。" };
  }
}

/** お父さん: AIの仮の採点をやり直す */
export async function regradeEssay(tryId: string): Promise<Done> {
  try {
    if (!(await hasRole("parent"))) return { success: false, error: LOCKED_MESSAGE };
    const result = await getTry(String(tryId));
    const exam = result && (await getExam(result.examId));
    if (!result?.photos || !exam) return { success: false, error: "記録が見つかりませんでした。" };
    const sheets = await Promise.all(
      result.photos.map(async (url) => {
        const res = await fetchPhoto(photoKey(url));
        if (!res.ok) throw new Error(`写真を読めませんでした (${res.status})`);
        return { data: Buffer.from(await res.arrayBuffer()), mimeType: "image/jpeg" };
      }),
    );
    await saveAi(exam, result.tryId, sheets);
    return { success: true };
  } catch (error) {
    console.error("REGRADE_ESSAY_FAILURE:", error);
    return { success: false, error: "やり直しに失敗しました。" };
  }
}

/** お父さん: 最後の点を決める。ここで初めて娘の画面に点が出る。notebook は間違いノートに入れる問題 */
export async function confirmEssay(tryId: string, raw: Record<string, EssayGrade>, notebook: string[]): Promise<Done> {
  try {
    if (!(await hasRole("parent"))) return { success: false, error: LOCKED_MESSAGE };
    const result = await getTry(String(tryId));
    const exam = result && (await getExam(result.examId));
    if (!result?.photos || !exam) return { success: false, error: "記録が見つかりませんでした。" };
    const total = totalGrades(exam.questions, raw);
    if (!total) return { success: false, error: "点を選んでいない項目があります。" };
    await db.send(new UpdateCommand({
      TableName: EXAM_TABLE, Key: tryKey(result.tryId), UpdateExpression: "SET grades = :g, score = :s",
      ConditionExpression: "attribute_exists(cardId)", ExpressionAttributeValues: { ":g": total.grades, ":s": total.score },
    }));
    const [chosen, others] = [true, false].map((want) => exam.questions.map((q) => q.id).filter((id) => notebook.includes(id) === want));
    await addExamMistakes(exam, result.tryId, chosen);
    await removeExamMistakes(exam.examId, result.tryId, others);
    return { success: true };
  } catch (error) {
    console.error("CONFIRM_ESSAY_FAILURE:", error);
    return { success: false, error: "保存に失敗しました。" };
  }
}

/** お父さん: 説明の問題の点を決める */
export async function judgeAnswer(tryId: string, questionId: string, points: number): Promise<Done> {
  try {
    if (!(await hasRole("parent"))) return { success: false, error: LOCKED_MESSAGE };
    const result = await getTry(String(tryId));
    const exam = result && (await getExam(result.examId));
    const q = exam?.questions.find((x) => x.id === questionId);
    if (!result || !exam || !q || !needsJudge(q, result.answers) || !judgeLevels(q).includes(points)) return { success: false, error: "記録が見つかりませんでした。" };
    const correct = { ...result.correct, [q.id]: points === q.points };
    const partial = { ...result.partial };
    delete partial[q.id];
    if (points > 0 && points < q.points) partial[q.id] = points;
    await db.send(new UpdateCommand({
      TableName: EXAM_TABLE, Key: tryKey(result.tryId), UpdateExpression: "SET correct = :c, #partial = :t, pending = :p, score = :s",
      ConditionExpression: "attribute_exists(cardId)",
      ExpressionAttributeNames: { "#partial": "partial" }, // partial は DynamoDB の予約語
      ExpressionAttributeValues: { ":c": correct, ":t": partial, ":p": (result.pending ?? []).filter((id) => id !== q.id), ":s": scoreOf(exam.questions, { correct, partial }) },
    }));
    if (correct[q.id]) await removeExamMistakes(exam.examId, result.tryId, [q.id]);
    else await addExamMistakes(exam, result.tryId, [q.id]);
    return { success: true };
  } catch (error) {
    console.error("JUDGE_ANSWER_FAILURE:", error);
    return { success: false, error: "保存に失敗しました。" };
  }
}

/** まちがえた問題を、間違いノートに入れる（作文は、お父さんが採点の画面で選ぶ） */
export async function addToNotebook(tryId: string, questionId: string): Promise<Done> {
  try {
    if (!(await hasRole("kid"))) return { success: false, error: LOCKED_MESSAGE };
    const result = await getTry(String(tryId));
    const exam = result && (await getExam(result.examId));
    const wrong = exam && !isEssayExam(exam) && exam.questions.some((q) => q.id === questionId) && !result.correct[questionId] && !result.pending?.includes(questionId);
    if (!wrong) return { success: false, error: "記録が見つかりませんでした。" };
    await addExamMistakes(exam, result.tryId, [questionId]);
    return { success: true };
  } catch (error) {
    console.error("ADD_TO_NOTEBOOK_FAILURE:", error);
    return { success: false, error: "ノートに入れられなかった。もう一度押してね。" };
  }
}

/** お父さん: 解いた記録を1件消す（写真と、この回で間違いノートに入った分も消す） */
export async function deleteTry(tryId: string): Promise<Done> {
  try {
    if (!(await hasRole("parent"))) return { success: false, error: LOCKED_MESSAGE };
    const result = await getTry(String(tryId));
    if (!result) return { success: false, error: "記録が見つかりませんでした。" };
    await removeExamMistakes(result.examId, result.tryId);
    for (const url of result.photos ?? []) {
      await s3.send(new DeleteObjectCommand({ Bucket: S3_BUCKET_NAME, Key: photoKey(url) }));
    }
    await db.send(new DeleteCommand({ TableName: EXAM_TABLE, Key: tryKey(result.tryId) }));
    return { success: true };
  } catch (error) {
    console.error("DELETE_TRY_FAILURE:", error);
    return { success: false, error: "削除に失敗しました。" };
  }
}
