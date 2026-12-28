import type { ExamQuestion } from "@/lib/exams";
import { patternOf } from "@/lib/patterns";
import { PatternTag } from "../PatternTag";
import { PageImages } from "./PageImages";
import styles from "./explanation.module.css";

// 解説。手順は1つずつ開く（html は自分たちで作って DB に入れたもの）
export function QuestionExplanation({ examId, q, pageImages }: { examId: string; q: ExamQuestion; pageImages: string[] }) {
  const pattern = patternOf(examId, q.id);
  return (
    <div className={styles.root}>
      <p className={styles.phrase}>🎵 {q.phrase}</p>
      <p>{q.summary}</p>
      {pattern && <PatternTag pattern={pattern} />}
      <details>
        <summary>問題をもう一度見る</summary>
        <div><PageImages urls={pageImages} pages={q.pages} /></div>
      </details>
      {q.steps.map((s, i) => (
        <details key={i}>
          <summary><span className={styles.number}>{i + 1}</span>{s.title}</summary>
          <div dangerouslySetInnerHTML={{ __html: s.html }} />
        </details>
      ))}
      <details className={styles.answer}>
        <summary>{q.essay ? "答えの例を見る" : "答えを見る"}</summary>
        <div style={{ whiteSpace: "pre-wrap" }}>{q.essay ? q.answer : <b>{q.answer}</b>}</div>
      </details>
      <details>
        <summary>気をつけたいところ</summary>
        <div>
          <ul>{q.care.map((c) => <li key={c}>{c}</li>)}</ul>
          <p><b>次に同じ型が出たら最初にやること</b><br />{q.first}</p>
        </div>
      </details>
    </div>
  );
}
