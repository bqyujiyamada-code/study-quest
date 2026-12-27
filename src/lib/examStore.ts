import "server-only";
import { GetCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { db } from "@/lib/db";
import { EXAM_ID_PREFIX, EXAM_TRY_PREFIX, type Exam, type ExamTry } from "@/lib/exams";
import { KNOWLEDGE_USER_ID } from "@/lib/user";

export const EXAM_TABLE = "study_quest-knowledge";

async function listByPrefix(prefix: string) {
  const items: Record<string, unknown>[] = [];
  let lastKey: Record<string, unknown> | undefined;
  do {
    const res = await db.send(
      new QueryCommand({
        TableName: EXAM_TABLE,
        KeyConditionExpression: "userId = :uid AND begins_with(cardId, :p)",
        ExpressionAttributeValues: { ":uid": KNOWLEDGE_USER_ID, ":p": prefix },
        ExclusiveStartKey: lastKey,
      }),
    );
    items.push(...(res.Items ?? []));
    lastKey = res.LastEvaluatedKey;
  } while (lastKey);
  return items;
}

async function getByCardId(cardId: string) {
  const res = await db.send(new GetCommand({ TableName: EXAM_TABLE, Key: { userId: KNOWLEDGE_USER_ID, cardId } }));
  return res.Item;
}

export async function listExams() {
  return ((await listByPrefix(EXAM_ID_PREFIX)) as unknown as Exam[]).sort((a, b) => b.examId.localeCompare(a.examId));
}

export async function getExam(examId: string) {
  return (await getByCardId(`${EXAM_ID_PREFIX}${examId}`)) as Exam | undefined;
}

export async function listTries(examId = "") {
  const tries = (await listByPrefix(`${EXAM_TRY_PREFIX}${examId && `${examId}_`}`)) as unknown as ExamTry[];
  return tries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getTry(tryId: string) {
  if (!tryId.startsWith(EXAM_TRY_PREFIX)) return undefined;
  return (await getByCardId(tryId)) as ExamTry | undefined;
}
