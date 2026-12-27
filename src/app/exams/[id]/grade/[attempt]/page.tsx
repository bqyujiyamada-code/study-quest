import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePage } from "@/lib/auth";
import { getExam, getTry } from "@/lib/examStore";
import { listExamMistakes } from "@/lib/mistakeStore";
import { withoutTry } from "@/lib/mistakes";
import { styles } from "@/app/mistakes/styles";
import { SheetPhotos } from "../../SheetPhotos";
import { GradeForm } from "./GradeForm";

export default async function GradePage({ params }: { params: Promise<{ id: string; attempt: string }> }) {
  await requirePage("parent");
  const { id, attempt } = await params;
  const [exam, result, cards] = await Promise.all([getExam(id), getTry(attempt), listExamMistakes(id)]);
  if (!exam || !result?.photos || result.examId !== exam.examId) notFound();
  const questions = exam.questions.flatMap((q) => (q.essay ? [{ id: q.id, title: q.title, essay: q.essay }] : []));
  // この回の採点で、もうノートに入れた問題
  const notebook = cards.filter((m) => m.exam?.tryId === result.tryId || withoutTry(m, result.tryId)).map((m) => m.exam!.questionId);
  return (
    <div style={styles.page}>
      <Link href={`/exams/${exam.examId}/result/${result.tryId}`} style={styles.back}>← 結果の画面へ</Link>
      <h1 style={styles.h1}>作文の採点（お父さん用）</h1>
      <SheetPhotos urls={result.photos} />
      <GradeForm key={JSON.stringify(result.ai ?? result.aiError ?? null)} examId={exam.examId} tryId={result.tryId} questions={questions} ai={result.ai} aiError={result.aiError} grades={result.grades} notebook={notebook} />
    </div>
  );
}
