import Link from "next/link";
import { notFound } from "next/navigation";
import { getRole, requirePage } from "@/lib/auth";
import { getExam, listTries } from "@/lib/examStore";
import { isEssayExam, scoreLabel, toPublicQuestion } from "@/lib/exams";
import { styles } from "@/app/mistakes/styles";
import { patternOf } from "@/lib/patterns";
import { PatternQuiz } from "../PatternQuiz";
import { AnswerForm } from "./AnswerForm";
import { EssayForm } from "./EssayForm";
import { PageImages } from "./PageImages";

const dateLabel = (iso: string) =>
  new Date(iso).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

export default async function ExamPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePage("kid", "exams");
  const exam = await getExam((await params).id);
  if (!exam) notFound();
  const [tries, role] = await Promise.all([listTries(exam.examId), getRole()]);
  const total = exam.questions.reduce((n, q) => n + q.points, 0);
  const link = { ...styles.chip, textDecoration: "none", color: "#1d4ed8" };
  return (
    <div style={styles.page}>
      <Link href="/exams" style={styles.back}>← 過去問の一覧へ</Link>
      <h1 style={{ ...styles.h1, marginBottom: 4 }}>{exam.year} {exam.subject}</h1>
      <p style={{ textAlign: "center", margin: "0 0 16px", fontSize: "0.88rem", color: "#64748b" }}>{exam.school}・{exam.minutes}分・{total}点満点</p>

      {exam.note && <p style={{ ...styles.card, background: "#fffbeb", borderColor: "#fde68a", fontSize: "0.9rem", lineHeight: 1.7 }}>📌 {exam.note}</p>}

      <h2 style={styles.section}>1. 印刷して、紙で解く</h2>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <a href={exam.problemPdf} target="_blank" rel="noreferrer" style={link}>📄 問題用紙</a>
        {exam.sheetPdf && <a href={exam.sheetPdf} target="_blank" rel="noreferrer" style={link}>📄 解答用紙</a>}
      </div>
      <details style={{ marginTop: 12 }}>
        <summary style={{ cursor: "pointer" }}>画面で問題を見る</summary>
        <PageImages urls={exam.pageImages} pages={exam.pageImages.map((_, i) => i + 1)} />
      </details>

      <details style={{ marginTop: 12 }}>
        <summary style={{ cursor: "pointer" }}>何型か当てる練習をする</summary>
        <p style={{ fontSize: "0.88rem", color: "#475569" }}>問題を読んで、型を当ててから、最初の一手だけ紙に書いてみよう。時間をはかって解くときは、開かないでね。</p>
        {exam.questions.map((q) => {
          const pattern = patternOf(exam.examId, q.id);
          return pattern && (
            <details key={q.id} style={{ ...styles.card, marginBottom: 8 }}>
              <summary style={{ cursor: "pointer", fontWeight: "bold" }}>大問{q.id}</summary>
              <PageImages urls={exam.pageImages} pages={q.pages} />
              <PatternQuiz pattern={pattern} />
            </details>
          );
        })}
      </details>

      {isEssayExam(exam) ? (
        <>
          <h2 style={styles.section}>2. 解答用紙の写真を送る</h2>
          <EssayForm examId={exam.examId} />
        </>
      ) : (
        <>
          <h2 style={styles.section}>2. {exam.sheetPdf ? "解答用紙" : "紙"}に書いた答えを、そのまま入れる</h2>
          <AnswerForm examId={exam.examId} questions={exam.questions.map(toPublicQuestion)} />
        </>
      )}

      {tries.length > 0 && (
        <>
          <h2 style={styles.section}>これまでの結果</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {tries.map((t) => (
              <Link key={t.tryId} href={`/exams/${exam.examId}/result/${t.tryId}`} style={styles.card}>
                <b>{scoreLabel(t)}</b>　<span style={{ fontSize: "0.85rem", color: "#64748b" }}>{dateLabel(t.createdAt)}</span>
              </Link>
            ))}
          </div>
        </>
      )}
      {role === "parent" && (
        <p style={{ marginTop: 24 }}><Link href={`/exams/${exam.examId}/review`}>🔑 お父さん用: 解答例と解説を見る</Link></p>
      )}
    </div>
  );
}
