import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { listExams, listTries } from "@/lib/examStore";
import { isDrill, scoreLabel, type Exam } from "@/lib/exams";
import { styles } from "@/app/mistakes/styles";

export default async function ExamsPage() {
  await requirePage("kid", "exams");
  const [exams, tries] = await Promise.all([listExams(), listTries()]);
  const drills = exams.filter((e) => isDrill(e.examId)).reverse(); // 第1回から
  const list = (items: Exam[]) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {items.map((e) => {
        const mine = tries.filter((t) => t.examId === e.examId);
        return (
          <Link key={e.examId} href={`/exams/${e.examId}`} style={styles.card}>
            <div style={{ fontSize: "0.8rem", color: "#64748b" }}>{e.school}・{e.minutes}分</div>
            <div style={{ fontWeight: "bold", fontSize: "1.05rem", margin: "4px 0" }}>{e.year} {e.subject}</div>
            <div style={{ fontSize: "0.85rem" }}>
              {mine.length === 0 ? "まだ解いていない" : `${mine.length}回解いた・前回 ${scoreLabel(mine[0])}`}
            </div>
          </Link>
        );
      })}
    </div>
  );
  return (
    <div style={styles.page}>
      <Link href="/" style={styles.back}>← トップへ</Link>
      <h1 style={styles.h1}>📝 過去問にちょうせん</h1>
      {exams.length === 0 && <p>まだ過去問が入っていないよ。</p>}
      {drills.length > 0 && (
        <>
          <h2 style={styles.section}>💪 弱点練習（1日1回分）</h2>
          {list(drills)}
          <h2 style={styles.section}>過去問</h2>
        </>
      )}
      {list(exams.filter((e) => !isDrill(e.examId)))}
    </div>
  );
}
