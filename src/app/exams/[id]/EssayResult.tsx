import Link from "next/link";
import { essayPoints, type Exam, type ExamTry } from "@/lib/exams";
import type { Mistake } from "@/lib/mistakes";
import { styles } from "@/app/mistakes/styles";
import { DeleteTry } from "./DeleteTry";
import { QuestionExplanation } from "./QuestionExplanation";
import { SheetPhotos } from "./SheetPhotos";

export function EssayResult({ exam, result, parent, cards }: { exam: Exam; result: ExamTry; parent: boolean; cards: Mistake[] }) {
  const total = exam.questions.reduce((n, q) => n + q.points, 0);
  const graded = result.score !== undefined;
  return (
    <div style={styles.page}>
      <Link href={`/exams/${exam.examId}`} style={styles.back}>← {exam.year} {exam.subject}へ</Link>
      <h1 style={{ ...styles.h1, marginBottom: 8 }}>採点の結果</h1>
      <div style={{ ...styles.card, textAlign: "center" }}>
        {graded ? (
          <div><span style={{ fontSize: "2.6rem", fontWeight: "bold" }}>{result.score}</span> / {total}点</div>
        ) : (
          <>
            <b>写真を受け取ったよ！</b>
            <p style={{ margin: "6px 0 0", fontSize: "0.9rem" }}>点はお父さんが決めたら出るよ。先に解説を読んでみよう。</p>
          </>
        )}
      </div>
      {parent && (
        <Link href={`/exams/${exam.examId}/grade/${result.tryId}`} style={{ ...styles.primary, display: "block", textAlign: "center", textDecoration: "none", boxSizing: "border-box", marginTop: 12 }}>
          🔑 お父さん用: {graded ? "採点を直す" : "採点する"}
        </Link>
      )}
      <details style={{ margin: "16px 0" }}>
        <summary style={{ cursor: "pointer" }}>送った写真を見る</summary>
        <SheetPhotos urls={result.photos ?? []} />
      </details>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {exam.questions.map((q) => {
          const grade = result.grades?.[q.id];
          const card = grade && cards.find((m) => m.exam?.questionId === q.id);
          return (
            <div key={q.id} style={styles.card}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontWeight: "bold" }}>
                <span>大問{q.id} {q.title}</span>
                <span style={{ whiteSpace: "nowrap" }}>{grade ? `${essayPoints(q.essay!, grade.points)}/` : ""}{q.points}点</span>
              </div>
              {grade && (
                <>
                  <ul style={{ listStyle: "none", padding: 0, margin: "8px 0", fontSize: "0.9rem" }}>
                    {q.essay?.rubric.map((r) => (
                      <li key={r.key} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "3px 0" }}>
                        <span>{r.label}</span>
                        <span style={{ whiteSpace: "nowrap" }}>{q.essay!.gate && r.key === "length" ? (grade.points[r.key] ? "⭕" : "❌ この問題は0点") : `${grade.points[r.key]}/${r.levels[0].points}点`}</span>
                      </li>
                    ))}
                  </ul>
                  {!!grade.typos?.length && (
                    <div style={{ margin: "8px 0", padding: 10, borderRadius: 8, background: "#fffbeb", border: "1px solid #fde68a", fontSize: "0.92rem" }}>
                      <b>字の直し（{grade.typos.length}か所）</b>
                      <ul style={{ listStyle: "none", padding: 0, margin: "6px 0 0" }}>
                        {grade.typos.map((t, i) => (
                          <li key={i} style={{ padding: "3px 0" }}>{t.wrong} → <b>{t.right}</b>{t.note && <span style={{ color: "#475569", fontSize: "0.85rem" }}>（{t.note}）</span>}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {grade.comment && <p style={{ margin: "8px 0", padding: 10, borderRadius: 8, background: "#eef2ff", whiteSpace: "pre-wrap", fontSize: "0.92rem" }}>{grade.comment}</p>}
                </>
              )}
              {card && <p style={{ margin: "8px 0", fontSize: "0.88rem" }}><Link href={`/mistakes/${card.cardId}`} style={{ color: "#1d4ed8" }}>📒 間違いノートに入っているよ。もう一度書いてみよう</Link></p>}
              <details>
                <summary style={{ cursor: "pointer", color: "#1d4ed8" }}>解説を開く</summary>
                <QuestionExplanation examId={exam.examId} q={q} pageImages={exam.pageImages} />
              </details>
            </div>
          );
        })}
      </div>
      {parent && <DeleteTry examId={exam.examId} tryId={result.tryId} />}
    </div>
  );
}
