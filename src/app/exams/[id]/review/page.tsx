import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePage } from "@/lib/auth";
import { getExam } from "@/lib/examStore";
import { styles } from "@/app/mistakes/styles";
import { QuestionExplanation } from "../QuestionExplanation";

export default async function ExamReviewPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePage("parent");
  const exam = await getExam((await params).id);
  if (!exam) notFound();
  return (
    <div style={styles.page}>
      <Link href={`/exams/${exam.examId}`} style={styles.back}>← {exam.year} {exam.subject}へ</Link>
      <h1 style={styles.h1}>解答例と解説（お父さん用）</h1>
      {exam.questions.map((q) => (
        <section key={q.id} style={{ ...styles.card, marginBottom: 12 }}>
          <b>大問{q.id} {q.title}</b>（{q.points}点）
          <QuestionExplanation examId={exam.examId} q={q} pageImages={exam.pageImages} />
        </section>
      ))}
    </div>
  );
}
