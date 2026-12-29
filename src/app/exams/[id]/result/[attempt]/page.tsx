import { Fragment } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getRole, requirePage } from "@/lib/auth";
import { getExam, getTry } from "@/lib/examStore";
import { groupBySection, isEssayExam, judgeLevels, needsJudge, pointsOf, scoreOf } from "@/lib/exams";
import { listExamMistakes } from "@/lib/mistakeStore";
import { styles } from "@/app/mistakes/styles";
import { QuestionExplanation } from "../../QuestionExplanation";
import { AnswerView } from "../../GridAnswer";
import { JudgeAnswer } from "../../JudgeAnswer";
import { DeleteTry } from "../../DeleteTry";
import { EssayResult } from "../../EssayResult";
import { NotebookLink } from "../../NotebookLink";

export default async function ExamResultPage({ params }: { params: Promise<{ id: string; attempt: string }> }) {
  await requirePage("kid", "exams");
  const { id, attempt } = await params;
  const [exam, result, role, cards] = await Promise.all([getExam(id), getTry(attempt), getRole(), listExamMistakes(id)]);
  if (!exam || !result || result.examId !== exam.examId) notFound();
  const parent = role === "parent";
  if (isEssayExam(exam)) return <EssayResult exam={exam} result={result} parent={parent} cards={cards} />;
  const groups = groupBySection(exam.questions);
  const sum = (qs: typeof exam.questions) => qs.reduce((n, q) => n + q.points, 0);
  const got = (qs: typeof exam.questions) => scoreOf(qs, result);
  const waiting = exam.questions.filter((q) => result.pending?.includes(q.id));
  const wrong = exam.questions.filter((q) => !result.correct[q.id]).length - waiting.length;
  return (
    <div style={styles.page}>
      <Link href={`/exams/${exam.examId}`} style={styles.back}>← {exam.year} {exam.subject}へ</Link>
      <h1 style={{ ...styles.h1, marginBottom: 8 }}>採点の結果</h1>
      <div style={{ ...styles.card, textAlign: "center" }}>
        <div><span style={{ fontSize: "2.6rem", fontWeight: "bold" }}>{result.score}</span> / {sum(exam.questions)}点</div>
        <div style={{ fontSize: "0.95rem" }}>{groups.map((g) => `${g.section} ${got(g.questions)}/${sum(g.questions)}点`).join("　")}</div>
        {waiting.length > 0 && <p style={{ margin: "8px 0 0", fontSize: "0.9rem" }}>🕒 説明の問題（{sum(waiting)}点分）は、お父さんが見たら点が決まるよ。</p>}
        <p style={{ margin: "8px 0 0", fontSize: "0.9rem" }}>
          {wrong === 0 ? (waiting.length ? "ほかは全部正解！" : "🎉 全問正解！") : "❌の問題は、答えを見る前に手順を1つずつ開いて、続きを自分で考えてみよう。"}
        </p>
      </div>
      {groups.map((g) => (
        <section key={g.section}>
          <h2 style={styles.section}>{g.section}</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {g.questions.map((q) => {
              const ok = result.correct[q.id];
              const wait = !!result.pending?.includes(q.id);
              const some = !ok && pointsOf(q, result) > 0;
              const card = cards.find((m) => m.exam?.questionId === q.id);
              return (
                <div key={q.id} style={{ ...styles.card, borderColor: ok ? "#bbf7d0" : wait || some ? "#fde68a" : "#fecaca" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontWeight: "bold" }}>
                    <span>{ok ? "⭕" : wait ? "🕒" : some ? "🔺" : "❌"} {q.id.slice(1)} {q.title}</span>
                    <span style={{ whiteSpace: "nowrap" }}>{wait ? "?" : pointsOf(q, result)}/{q.points}点</span>
                  </div>
                  <div style={{ fontSize: "0.9rem", margin: "6px 0" }}>
                    自分の答え: {q.fields.map((f, i) => <Fragment key={f.key}>{i > 0 && q.fields[i - 1].type !== "text" && "、"}<AnswerView field={f} value={result.answers[q.id]?.[f.key]} /></Fragment>)}
                  </div>
                  {parent && needsJudge(q, result.answers) && <JudgeAnswer tryId={result.tryId} questionId={q.id} levels={judgeLevels(q)} decided={wait ? undefined : pointsOf(q, result)} answer={q.answer} check={q.check ?? []} />}
                  {!ok && !wait && <NotebookLink tryId={result.tryId} questionId={q.id} card={card && { cardId: card.cardId, kind: card.kind }} />}
                  <details>
                    <summary style={{ cursor: "pointer", color: "#1d4ed8" }}>解説を開く</summary>
                    <QuestionExplanation examId={exam.examId} q={q} pageImages={exam.pageImages} />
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
