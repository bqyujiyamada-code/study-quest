"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { deleteMistake, getMistakes, regenerateExplanation, reviewMistake } from "@/app/actions/mistakes";
import { MISTAKE_KINDS, getMistakeKindLabel, getMistakeSubjectLabel, isEssaySubject, type Mistake, type MistakeExplanation, type MistakeKeyPoint, type MistakeKind } from "@/lib/mistakes";
import { KNOWLEDGE_USER_ID } from "@/lib/user";
import { styles } from "@/app/mistakes/styles";

const EMPTY: MistakeExplanation = { problemSummary: "", correctAnswer: "", cause: "", steps: [], point: "", phrase: "" };

type TextKey = "problemSummary" | "correctAnswer" | "cause" | "point" | "phrase";

// 作文の「ここが大事」を編集用の文字にする（1つの項目 = 3行、項目の間は空行）
const keyPointsToText = (ks: MistakeKeyPoint[] = []) =>
  ks.map((k) => `${k.title}\n${k.why}\n${k.inExample}`).join("\n\n");
const textToKeyPoints = (text: string): MistakeKeyPoint[] =>
  text
    .split(/\n\s*\n/)
    .map((block) => block.split("\n").map((l) => l.trim()).filter(Boolean))
    .filter((lines) => lines.length > 0)
    .map(([title = "", why = "", ...rest]) => ({ title, why, inExample: rest.join(" ") }));

function Thumbs({ title, urls }: { title: string; urls: string[] }) {
  if (urls.length === 0) return null;
  return (
    <div style={{ marginBottom: 8 }}>
      <div style={{ fontSize: "0.8rem", color: "#64748b" }}>{title}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {urls.map((u) => (
          <a key={u} href={u} target="_blank" rel="noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt={title} style={{ width: 120, height: 120, objectFit: "cover", borderRadius: 8, border: "1px solid #e2e8f0" }} />
          </a>
        ))}
      </div>
    </div>
  );
}

function Editor({ m, onDone }: { m: Mistake; onDone: () => void }) {
  const [e, setE] = useState<MistakeExplanation>(m.explanation ?? EMPTY);
  const [stepsText, setStepsText] = useState((m.explanation?.steps ?? []).join("\n"));
  const [keyPointsText, setKeyPointsText] = useState(keyPointsToText(m.explanation?.keyPoints));
  const [kind, setKind] = useState<MistakeKind>(m.kind ?? "method");
  const [busy, setBusy] = useState("");
  const essay = isEssaySubject(m.subject);

  const remove = async () => {
    if (!confirm(`「${m.school} ${m.year} ${m.question}」を削除しますか？${m.exam ? "過去問と解いた記録は残ります。" : "写真も消えます。"}`)) return;
    setBusy("削除中...");
    const res = await deleteMistake(KNOWLEDGE_USER_ID, m.cardId);
    setBusy("");
    if (!res.success) return alert(res.error);
    onDone();
  };
  const removeButton = <button onClick={remove} disabled={!!busy} style={{ ...styles.chip, color: "#dc2626", borderColor: "#fecaca" }}>🗑 削除</button>;

  // 過去問から入ったものは、解説が確かめずみなので直すところがない
  if (m.exam) {
    return (
      <div style={{ marginTop: 12, fontSize: "0.88rem" }}>
        <p>過去問から入ったカードです。解説は過去問のものをそのまま使います。</p>
        <p><Link href={`/mistakes/${m.cardId}`}>娘さんの画面で見る</Link></p>
        {busy ? <div style={styles.status}>⏳ {busy}</div> : removeButton}
      </div>
    );
  }

  const field = (key: TextKey, label: string, rows = 3) => (
    <div>
      <label style={styles.label}>{label}</label>
      <textarea rows={rows} value={e[key] ?? ""} onChange={(ev) => setE({ ...e, [key]: ev.target.value })} style={styles.input} />
    </div>
  );

  const save = async (approve: boolean) => {
    setBusy(approve ? "公開中..." : "保存中...");
    const steps = stepsText.split("\n").map((s) => s.trim()).filter(Boolean);
    const explanation: MistakeExplanation = { ...e, steps };
    if (essay) explanation.keyPoints = textToKeyPoints(keyPointsText);
    const res = await reviewMistake(KNOWLEDGE_USER_ID, m.cardId, { explanation, kind, approve });
    setBusy("");
    if (!res.success) return alert(res.error);
    onDone();
  };

  const regenerate = async () => {
    if (!confirm("AIの説明を作り直しますか？今の説明は上書きされ、下書きに戻ります。")) return;
    setBusy("AIが作り直し中（30秒ほど）...");
    const res = await regenerateExplanation(KNOWLEDGE_USER_ID, m.cardId);
    setBusy("");
    if (!res.success) return alert(res.error);
    onDone();
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
      <Thumbs title="問題" urls={m.problemImages} />
      <Thumbs title="自分の答え" urls={m.myAnswerImages} />
      <Thumbs title="正解・解説" urls={m.answerKeyImages} />
      {m.memo && <div style={{ fontSize: "0.85rem" }}>ひとこと: {m.memo}</div>}
      {m.aiError && <div style={{ color: "#dc2626", fontSize: "0.85rem" }}>AIの説明を作れませんでした: {m.aiError}</div>}

      <div>
        <label style={styles.label}>間違いの種類</label>
        <select value={kind} onChange={(ev) => setKind(ev.target.value as MistakeKind)} style={styles.input}>
          {MISTAKE_KINDS.map((k) => <option key={k.id} value={k.id}>{k.emoji} {k.label}</option>)}
        </select>
        {m.aiKind && m.aiKind !== m.kind && (
          <div style={styles.hint}>本人の選択: {getMistakeKindLabel(m.kind)} / AIの見立て: {getMistakeKindLabel(m.aiKind)}</div>
        )}
      </div>
      {field("phrase", "覚えやすい一節（五七五）", 1)}
      {field("problemSummary", "どんな問題？")}
      {field("correctAnswer", essay ? "よい答えの例" : "正しい答え", essay ? 6 : 2)}
      {field("cause", essay ? "足りなかったところ" : "どこで間違えた？")}
      <div>
        <label style={styles.label}>{essay ? "書き方の手順" : "正しい解き方"}（1行に1手順）</label>
        <textarea rows={8} value={stepsText} onChange={(ev) => setStepsText(ev.target.value)} style={styles.input} />
      </div>
      {essay && (
        <div>
          <label style={styles.label}>ここが大事（1つにつき3行: 何が大事か / なぜ大事か / 例のどこ。項目の間は空行）</label>
          <textarea rows={12} value={keyPointsText} onChange={(ev) => setKeyPointsText(ev.target.value)} style={styles.input} />
        </div>
      )}
      {field("point", "次に出たらこれ！", 2)}

      {busy ? (
        <div style={styles.status}>⏳ {busy}</div>
      ) : (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button onClick={() => save(true)} style={{ ...styles.primary, flex: "1 1 100%", background: "#16a34a" }}>✅ OK（娘の画面に出す）</button>
          <button onClick={() => save(false)} style={styles.chip}>下書きのまま保存</button>
          <button onClick={regenerate} style={styles.chip}>🔄 AIで作り直す</button>
          {removeButton}
        </div>
      )}
    </div>
  );
}

export default function AdminMistakesPage() {
  const [items, setItems] = useState<Mistake[]>([]);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    getMistakes(KNOWLEDGE_USER_ID).then((res) => {
      if (res.success) setItems(res.data ?? []);
      else alert(res.error);
      setLoading(false);
    });
  }, [reloadKey]);

  const drafts = items.filter((m) => m.reviewStatus !== "approved");
  const approved = items.filter((m) => m.reviewStatus === "approved");

  const row = (m: Mistake) => (
    <div key={m.cardId} style={styles.card}>
      <button
        onClick={() => setOpenId(openId === m.cardId ? null : m.cardId)}
        style={{ all: "unset", cursor: "pointer", display: "block", width: "100%" }}
      >
        <div style={{ fontSize: "0.8rem", color: "#64748b" }}>
          {getMistakeSubjectLabel(m.subject)}・{m.school} {m.year}・{m.createdAt.slice(0, 10)}
        </div>
        <div style={{ fontWeight: "bold" }}>
          {m.question} <span style={{ fontWeight: "normal", fontSize: "0.82rem" }}>{getMistakeKindLabel(m.kind)}</span>
          <span style={{ float: "right" }}>{openId === m.cardId ? "▲" : "▼"}</span>
        </div>
      </button>
      {openId === m.cardId && (
        <Editor key={m.updatedAt} m={m} onDone={() => { setOpenId(null); setReloadKey((k) => k + 1); }} />
      )}
    </div>
  );

  return (
    <div style={styles.page}>
      <Link href="/admin" style={styles.back}>← 管理者ダッシュボードへ</Link>
      <h1 style={styles.h1}>📒 間違いノートの確認</h1>
      <p style={{ fontSize: "0.85rem", color: "#64748b" }}>
        AIの説明を読み、まちがいを直して「OK」を押すと娘の画面に説明が出ます。
      </p>
      {loading && <p>読み込み中...</p>}
      {!loading && (
        <>
          <h2 style={styles.section}>確認待ち（{drafts.length}）</h2>
          {drafts.length === 0 && <p style={{ color: "#64748b", fontSize: "0.9rem" }}>確認待ちはありません。</p>}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>{drafts.map(row)}</div>
          <h2 style={styles.section}>公開済み（{approved.length}）</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>{approved.map(row)}</div>
        </>
      )}
    </div>
  );
}
