import "server-only";
import { DeleteCommand, GetCommand, PutCommand, QueryCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { db } from "@/lib/db";
import { EXAM_TABLE } from "@/lib/examStore";
import type { Exam } from "@/lib/exams";
import { examMistakeId, examMistakePrefix, isGraduated, withMiss, withoutTry, type Mistake } from "@/lib/mistakes";
import { KNOWLEDGE_USER_ID } from "@/lib/user";

// 過去問（/exams）でまちがえた問題を、間違いノートに入れる・取り出す

const keyOf = (cardId: string) => ({ userId: KNOWLEDGE_USER_ID, cardId });

export async function listExamMistakes(examId: string) {
  const res = await db.send(
    new QueryCommand({
      TableName: EXAM_TABLE,
      KeyConditionExpression: "userId = :uid AND begins_with(cardId, :p)",
      ExpressionAttributeValues: { ":uid": KNOWLEDGE_USER_ID, ":p": examMistakePrefix(examId) },
    }),
  );
  return (res.Items ?? []) as Mistake[];
}

async function getCard(cardId: string) {
  return (await db.send(new GetCommand({ TableName: EXAM_TABLE, Key: keyOf(cardId) }))).Item as Mistake | undefined;
}

async function saveAttempts(card: Mistake, attempts: Mistake["attempts"]) {
  await db.send(
    new UpdateCommand({
      TableName: EXAM_TABLE,
      Key: keyOf(card.cardId),
      UpdateExpression: "SET attempts = :a, graduated = :g, updatedAt = :u",
      ConditionExpression: "attribute_exists(cardId)",
      ExpressionAttributeValues: { ":a": attempts, ":g": isGraduated(attempts), ":u": new Date().toISOString() },
    }),
  );
}

/** 1問1枚。もうあるカードには ❌ を足す（同じ回の分は、何度呼んでも1回だけ） */
export async function addExamMistakes(exam: Exam, tryId: string, questionIds: string[]) {
  const now = new Date().toISOString();
  await Promise.all(
    exam.questions.filter((q) => questionIds.includes(q.id)).map(async (q) => {
      const cardId = examMistakeId(exam.examId, q.id);
      const old = await getCard(cardId);
      if (old) {
        const attempts = withMiss(old, tryId, now);
        if (attempts) await saveAttempts(old, attempts);
        return;
      }
      const item: Mistake = {
        ...keyOf(cardId),
        school: exam.school,
        year: exam.year,
        subject: q.essay ? "tekisei2" : "tekisei1",
        question: `大問${q.id} ${q.title}`,
        problemImages: q.pages.map((n) => exam.pageImages[n - 1]).filter(Boolean),
        myAnswerImages: [],
        answerKeyImages: [],
        reviewStatus: "approved", // 解説は、お父さんが確かめたものを過去問から出す
        attempts: [],
        graduated: false,
        createdAt: now,
        updatedAt: now,
        exam: { examId: exam.examId, questionId: q.id, tryId, phrase: q.phrase },
      };
      await db.send(new PutCommand({ TableName: EXAM_TABLE, Item: item }));
    }),
  );
}

/** その回の分を取り消す。ほかの記録がなければ、カードごと消す */
export async function removeExamMistakes(examId: string, tryId: string, questionIds?: string[]) {
  const cards = (await listExamMistakes(examId)).filter((m) => !questionIds || questionIds.includes(m.exam!.questionId));
  await Promise.all(
    cards.map(async (card) => {
      const attempts = withoutTry(card, tryId);
      if (attempts === "delete") await db.send(new DeleteCommand({ TableName: EXAM_TABLE, Key: keyOf(card.cardId) }));
      else if (attempts) await saveAttempts(card, attempts);
    }),
  );
}
