import Link from "next/link";
import { notFound } from "next/navigation";
import { getRole, requirePage } from "@/lib/auth";
import { getExam, getTry } from "@/lib/examStore";
import { groupBySection, isEssayExam, showAnswer } from "@/lib/exams";
import { styles } from "@/app/mistakes/styles";
import { QuestionExplanation } from "../../QuestionExplanation";
import { DeleteTry } from "../../DeleteTry";
import { EssayResult } from "../../EssayResult";

export default async function ExamResultPage({ params }: { params: Promise<{ id: string; attempt: string }> }) {
  await requirePage("kid", "exams");
  const { id, attempt } = await params;
  const [exam, result, role] = await Promise.all([getExam(id), getTry(attempt), getRole()]);
  if (!exam || !result || result.examId !== exam.examId) notFound();
  const parent = role === "parent";
  if (isEssayExam(exam)) return <EssayResult exam={exam} result={result} parent={parent} />;
  const groups = groupBySection(exam.questions);
  const sum = (qs: typeof exam.questions) => qs.reduce((n, q) => n + q.points, 0);
  const got = (qs: typeof exam.questions) => sum(qs.filter((q) => result.correct[q.id]));
  const wrong = exam.questions.filter((q) => !result.correct[q.id]).length;
  return (
    <div style={styles.page}>
      <Link href={`/exams/${exam.examId}`} style={styles.back}>← {exam.year} {exam.subject}へ</Link>
      <h1 style={{ ...styles.h1, marginBottom: 8 }}>採点の結果</h1>
      <div style={{ ...styles.card, textAlign: "center" }}>
        <div><span style={{ fontSize: "2.6rem", fontWeight: "bold" }}>{result.score}</span> / {sum(exam.questions)}点</div>
        <div style={{ fontSize: "0.95rem" }}>{groups.map((g) => `${g.section} ${got(g.questions)}/${sum(g.questions)}点`).join("　")}</div>
        <p style={{ margin: "8px 0 0", fontSize: "0.9rem" }}>
          {wrong === 0 ? "🎉 全問正解！" : "❌の問題は、答えを見る前に手順を1つずつ開いて、続きを自分で考えてみよう。"}
        </p>
      </div>
      {groups.map((g) => (
        <section key={g.section}>
          <h2 style={styles.section}>{g.section}</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {g.questions.map((q) => {
              const ok = result.correct[q.id];
              return (
                <div key={q.id} style={{ ...styles.card, borderColor: ok ? "#bbf7d0" : "#fecaca" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontWeight: "bold" }}>
                    <span>{ok ? "⭕" : "❌"} {q.id.slice(1)} {q.title}</span>
                    <span style={{ whiteSpace: "nowrap" }}>{ok ? q.points : 0}/{q.points}点</span>
                  </div>
                  <div style={{ fontSize: "0.9rem", margin: "6px 0" }}>
                    自分の答え: {q.fields.map((f) => showAnswer(f, result.answers[q.id]?.[f.key])).join("、")}
                  </div>
                  <details>
                    <summary style={{ cursor: "pointer", color: "#1d4ed8" }}>解説を開く</summary>
                    <QuestionExplanation q={q} pageImages={exam.pageImages} />
                  </details>
                </div>
              );
            })}
          </div>
        </section>
      ))}
      {parent && <DeleteTry examId={exam.examId} tryId={result.tryId} />}
    </div>
  );
}
