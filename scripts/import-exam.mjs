// 過去問を鍵の内側（S3 と DynamoDB）に入れる。中身はこのリポジトリに置かない（公開リポジトリのため）
// 使い方: node scripts/import-exam.mjs <データのフォルダ> <examId>
//   <examId>_解説.json … 設問・正解・解説（examId が一致すること）
//   <examId>mondai_訂正ずみ.pdf があれば、<examId>mondai.pdf の代わりに使う
//   <examId>mondai.pdf / <examId>kaitouyoushi.pdf / <examId>_pages/1.png〜 … 問題用紙のページ画像
//   （問題用紙に答えを書く弱点練習には、kaitouyoushi.pdf は無くてよい）
// 入れ直すと、写真とPDFは同じ場所に上書きし、解いた記録は残る
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

process.loadEnvFile(path.join(import.meta.dirname, "../.env.local"));
const [dir, examId] = process.argv.slice(2);
if (!dir || !/^[a-z0-9]+$/.test(examId ?? "")) throw new Error("使い方: node scripts/import-exam.mjs <フォルダ> <examId>");

const db = DynamoDBDocumentClient.from(new DynamoDBClient({ region: process.env.AWS_REGION }));
const s3 = new S3Client({ region: process.env.AWS_REGION });
const TableName = "study_quest-knowledge";
const Key = { userId: "user_01", cardId: `exam_${examId}` };

const exam = JSON.parse(fs.readFileSync(path.join(dir, `${examId}_解説.json`), "utf8"));
if (exam.examId !== examId) throw new Error("JSON の examId が違います");
const old = (await db.send(new GetCommand({ TableName, Key }))).Item;

async function put(file, label, ext, type, oldUrl) {
  const url = oldUrl ?? `/api/photo/exams/${examId}/${label}-${randomUUID()}.${ext}`;
  await s3.send(new PutObjectCommand({
    Bucket: process.env.AWS_S3_BUCKET_NAME, Key: url.replace("/api/photo/", ""),
    Body: fs.readFileSync(path.join(dir, file)), ContentType: type,
  }));
  return url;
}

const pages = fs.readdirSync(path.join(dir, `${examId}_pages`)).filter((f) => /^\d+\.png$/.test(f)).length;
const pageImages = [];
for (let n = 1; n <= pages; n++) pageImages.push(await put(`${examId}_pages/${n}.png`, `page-${n}`, "png", "image/png", old?.pageImages?.[n - 1]));
const fixedPdf = `${examId}mondai_訂正ずみ.pdf`;
const problemPdf = await put(fs.existsSync(path.join(dir, fixedPdf)) ? fixedPdf : `${examId}mondai.pdf`, "mondai", "pdf", "application/pdf", old?.problemPdf);
const sheet = `${examId}kaitouyoushi.pdf`;
const sheetPdf = fs.existsSync(path.join(dir, sheet)) ? await put(sheet, "youshi", "pdf", "application/pdf", old?.sheetPdf) : undefined;
await db.send(new PutCommand({ TableName, Item: { ...Key, ...exam, pageImages, problemPdf, ...(sheetPdf && { sheetPdf }), updatedAt: new Date().toISOString() } }));
console.log(`${examId}: ${exam.questions.length}問・${pages}ページを入れました`);
