"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createMistake } from "@/app/actions/mistakes";
import {
  DAIMON_NUMBERS,
  MISTAKE_KINDS,
  MISTAKE_SCHOOLS,
  SHOMON_NUMBERS,
  formatQuestion,
  getMistakeSubjectLabel,
  type MistakeKind,
  type MistakeSubject,
} from "@/lib/mistakes";
import { KNOWLEDGE_USER_ID } from "@/lib/user";
import { resizeImage } from "@/lib/resizeImage";
import { styles } from "../styles";

const thisYear = new Date().getFullYear();
const YEARS = Array.from({ length: 12 }, (_, i) => `${thisYear - i}年度`);

function PhotoPicker(props: { label: string; hint: string; files: File[]; onChange: (files: File[]) => void }) {
  return (
    <div>
      <label style={styles.label}>{props.label}</label>
      <p style={styles.hint}>{props.hint}</p>
      <input
        type="file"
        accept="image/*"
        multiple
        onChange={(e) => props.onChange([...props.files, ...Array.from(e.target.files ?? [])])}
        style={{ fontSize: "0.85rem" }}
      />
      {props.files.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
          {props.files.map((f, i) => (
            <div key={i} style={{ position: "relative" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={URL.createObjectURL(f)} alt="" style={{ width: 80, height: 80, objectFit: "cover", borderRadius: 8, border: "1px solid #cbd5e1" }} />
              <button
                type="button"
                onClick={() => props.onChange(props.files.filter((_, j) => j !== i))}
                style={{ position: "absolute", top: -6, right: -6, width: 22, height: 22, borderRadius: 11, border: "none", background: "#ef4444", color: "#fff", fontSize: 12, cursor: "pointer" }}
                aria-label="この写真を外す"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function NewMistakePage() {
  const router = useRouter();
  const [school, setSchool] = useState("");
  const [year, setYear] = useState(YEARS[1]);
  const [subject, setSubject] = useState<MistakeSubject | "">("");
  const [daimon, setDaimon] = useState<number | null>(null);
  const [shomon, setShomon] = useState<number | null>(null);
  const [kind, setKind] = useState<MistakeKind | "">("");
  const [memo, setMemo] = useState("");
  const [problem, setProblem] = useState<File[]>([]);
  const [myAnswer, setMyAnswer] = useState<File[]>([]);
  const [answerKey, setAnswerKey] = useState<File[]>([]);
  const [status, setStatus] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!school || !subject || !daimon || !kind || problem.length === 0) {
      alert("学校・教科・大問・間違いの種類・問題の写真を入れてね！");
      return;
    }
    try {
      setStatus("写真を小さくしているよ...");
      const formData = new FormData();
      formData.append("userId", KNOWLEDGE_USER_ID);
      formData.append("school", school);
      formData.append("year", year);
      formData.append("subject", subject);
      formData.append("question", formatQuestion(daimon, shomon));
      formData.append("kind", kind);
      formData.append("memo", memo);
      for (const f of problem) formData.append("problem", await resizeImage(f));
      for (const f of myAnswer) formData.append("myAnswer", await resizeImage(f));
      for (const f of answerKey) formData.append("answerKey", await resizeImage(f));

      setStatus("保存して、AI先生が説明を書いているよ（30秒ほど）...");
      const res = await createMistake(formData);
      if (!res.success) throw new Error(res.error);
      router.push("/mistakes");
    } catch (error) {
      alert((error as Error).message || "エラーが発生しました。");
      setStatus("");
    }
  };

  const busy = status !== "";

  return (
    <div style={styles.page}>
      <Link href="/mistakes" style={styles.back}>← 間違いノートへ</Link>
      <h1 style={styles.h1}>📝 間違いを残す</h1>

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div>
          <label style={styles.label}>学校</label>
          <div style={{ display: "flex", gap: 8 }}>
            {MISTAKE_SCHOOLS.map((s) => (
              <button
                key={s.name}
                type="button"
                onClick={() => {
                  setSchool(s.name);
                  // 学校を変えたら、その学校に無い教科は選び直し（1つしかなければ自動で選ぶ）
                  if (!subject || !s.subjects.includes(subject)) setSubject(s.subjects.length === 1 ? s.subjects[0] : "");
                }}
                style={{ ...styles.chip, flex: 1, padding: 12, fontSize: "1rem", ...(school === s.name ? styles.chipOn : {}) }}
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>

        {school && (
          <div>
            <label style={styles.label}>教科</label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {MISTAKE_SCHOOLS.find((s) => s.name === school)?.subjects.map((id) => (
                <button key={id} type="button" onClick={() => setSubject(id)} style={{ ...styles.chip, ...(subject === id ? styles.chipOn : {}) }}>
                  {getMistakeSubjectLabel(id)}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <label style={styles.label}>年度</label>
          <select value={year} onChange={(e) => setYear(e.target.value)} style={styles.input}>
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>

        <div>
          <label style={styles.label}>大問</label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {DAIMON_NUMBERS.map((n) => (
              <button key={n} type="button" onClick={() => setDaimon(n)} style={{ ...styles.chip, minWidth: 48, ...(daimon === n ? styles.chipOn : {}) }}>
                {n}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label style={styles.label}>小問</label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button type="button" onClick={() => setShomon(null)} style={{ ...styles.chip, ...(shomon === null ? styles.chipOn : {}) }}>
              なし
            </button>
            {SHOMON_NUMBERS.map((n) => (
              <button key={n} type="button" onClick={() => setShomon(n)} style={{ ...styles.chip, minWidth: 48, ...(shomon === n ? styles.chipOn : {}) }}>
                ({n})
              </button>
            ))}
          </div>
          {daimon && <p style={{ ...styles.hint, marginTop: 6 }}>→ {formatQuestion(daimon, shomon)}</p>}
        </div>

        <div>
          <label style={styles.label}>どうして間違えた？</label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {MISTAKE_KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => setKind(k.id)}
                style={{ ...styles.chip, ...(kind === k.id ? styles.chipOn : {}) }}
              >
                {k.emoji} {k.label}
              </button>
            ))}
          </div>
        </div>

        <PhotoPicker label="問題の写真（必須）" hint="図や表も入るように。何枚でもOK" files={problem} onChange={setProblem} />
        <PhotoPicker label="自分の答えの写真" hint="途中の式や書いた答えが写っていると、AI先生がつまずいた所を見つけやすいよ。名前は写さないでね" files={myAnswer} onChange={setMyAnswer} />
        <PhotoPicker label="正解・解説の写真" hint="あると説明がずっと正確になるよ" files={answerKey} onChange={setAnswerKey} />

        <div>
          <label style={styles.label}>ひとこと（なくてもOK）</label>
          <textarea value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="例：単位をcmで答えてしまった" style={{ ...styles.input, height: 70 }} />
        </div>

        <button type="submit" disabled={busy} style={{ ...styles.primary, ...(busy ? { background: "#94a3b8", cursor: "not-allowed" } : {}) }}>
          {busy ? "保存中..." : "💾 保存する"}
        </button>
      </form>

      {status && <div style={styles.status}>⏳ {status}</div>}
    </div>
  );
}
