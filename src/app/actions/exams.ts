"use server";

import { PutCommand } from "@aws-sdk/lib-dynamodb";
import { LOCKED_MESSAGE, hasRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { EXAM_TABLE, getExam } from "@/lib/examStore";
import { EXAM_TRY_PREFIX, cleanAnswers, gradeExam, type ExamAnswers, type ExamTry } from "@/lib/exams";
import { KNOWLEDGE_USER_ID } from "@/lib/user";

/** 答えを採点して記録する。正解と解説は、記録したあとの結果の画面で初めて出す */
export async function submitExam(
  examId: string,
  raw: ExamAnswers,
): Promise<{ success: true; tryId: string } | { success: false; error: string }> {
  try {
    if (!(await hasRole("kid"))) return { success: false, error: LOCKED_MESSAGE };
    const exam = await getExam(String(examId));
    if (!exam) return { success: false, error: "過去問が見つかりませんでした。" };
    const answers = cleanAnswers(exam.questions, raw);
    const createdAt = new Date().toISOString();
    const tryId = `${EXAM_TRY_PREFIX}${exam.examId}_${createdAt.replace(/[-:.]/g, "")}`;
    const item: ExamTry = { tryId, examId: exam.examId, answers, ...gradeExam(exam.questions, answers), createdAt };
    await db.send(new PutCommand({ TableName: EXAM_TABLE, Item: { userId: KNOWLEDGE_USER_ID, cardId: tryId, ...item } }));
    return { success: true, tryId };
  } catch (error) {
    console.error("SUBMIT_EXAM_FAILURE:", error);
    return { success: false, error: "採点に失敗しちゃった。答えは残っているから、もう一度押してね。" };
  }
}
