"use client";

import { Fragment, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { submitExam } from "@/app/actions/exams";
import { ROUTE_LETTERS, groupBySection, routeTokens, type ExamAnswers, type ExamField, type ExamQuestionPublic } from "@/lib/exams";
import { styles } from "@/app/mistakes/styles";
import { AnswerView, GridInput } from "./GridAnswer";

const small = { ...styles.chip, padding: "8px 14px", fontSize: "1rem" };

function RouteInput({ field, value, onChange }: { field: Extract<ExamField, { type: "route" }>; value: string; onChange: (v: string) => void }) {
  const tokens = routeTokens(value);
  const toggle = (i: number) => onChange(tokens.map((t, n) => (n === i ? (t[1] ? t[0] : `${t}*`) : t)).join(""));
  return (
    <div>
      <div aria-live="polite" style={{ ...styles.input, minHeight: 50, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 4 }}>
        {tokens.length === 0 && <span style={{ color: "#64748b", fontSize: "0.88rem" }}>下の記号を順番に押してね（最初と最後のSも）</span>}
        {tokens.map((t, i) => (
          <span key={i} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            {i > 0 && <span aria-hidden>→</span>}
            {field.circle && t[0] !== "S" ? (
              <button type="button" onClick={() => toggle(i)} aria-pressed={!!t[1]} aria-label={`${t[0]} チケット${t[1] ? "あり" : "なし"}`}
                style={{ width: 36, height: 36, borderRadius: 999, border: t[1] ? "2px solid #c2410c" : "1px dashed #cbd5e1", background: "#fff", fontSize: "1rem", fontWeight: "bold", cursor: "pointer" }}>
                {t[0]}
              </button>
            ) : <b>{t[0]}</b>}
          </span>
        ))}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
        {ROUTE_LETTERS.map((l) => (
          <button key={l} type="button" disabled={tokens.length >= 10} onClick={() => onChange(value + l)} style={small}>{l}</button>
        ))}
        <button type="button" disabled={tokens.length === 0} onClick={() => onChange(tokens.slice(0, -1).join(""))} style={small}>⌫ 1つ消す</button>
      </div>
      {field.circle && <p style={{ ...styles.hint, marginTop: 6 }}>「待ちゼロチケット」を使った場所は、上に入った記号を押すと○がつくよ。</p>}
    </div>
  );
}

function ArrowsInput({ field, value, name, onChange }: { field: Extract<ExamField, { type: "arrows" }>; value: string; name: string; onChange: (v: string) => void }) {
  const marks = [...value];
  return (
    <div role="group" aria-label={name}>
      <p style={styles.hint}>{field.vertical ? "上から下へ" : "左から右へ"}順番に{field.max}こ、下の記号を押してね。</p>
      <div aria-live="polite" style={{ display: "flex", flexDirection: field.vertical ? "column" : "row", gap: 4 }}>
        {Array.from({ length: field.max }, (_, i) => (
          <span key={i} style={{ width: 34, height: 34, border: "1px solid #94a3b8", borderRadius: 4, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: "1.2rem", fontWeight: "bold" }}>{marks[i]}</span>
        ))}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
        {field.options.map((o) => (
          <button key={o} type="button" disabled={marks.length >= field.max} onClick={() => onChange(value + o)} style={small}>{o}</button>
        ))}
        <button type="button" disabled={marks.length === 0} onClick={() => onChange(marks.slice(0, -1).join(""))} style={small}>⌫ 1つ消す</button>
      </div>
    </div>
  );
}

function FieldInput({ q, field, value, onChange }: { q: ExamQuestionPublic; field: ExamField; value: string; onChange: (v: string) => void }) {
  const name = `大問${q.id} ${field.label}`;
  if (field.type === "route") return <RouteInput field={field} value={value} onChange={onChange} />;
  if (field.type === "arrows") return <ArrowsInput field={field} value={value} name={name} onChange={onChange} />;
  if (field.type === "cells" || field.type === "lines") return <GridInput field={field} value={value} name={name} onChange={onChange} />;
  if (field.type === "text") {
    return (
      <>
        <p style={styles.hint}>図で書いたときは「紙に図で書いた」と入れて、お父さんに紙を見せてね。</p>
        <textarea aria-label={name} rows={6} maxLength={1000} value={value} onChange={(e) => onChange(e.target.value)} style={styles.input} />
      </>
    );
  }
  if (field.type === "chars") {
    const kana = field.kind === "kana";
    return (
      <>
        {field.max > 1 && <p style={styles.hint}>左から{field.max}{kana ? "字" : "こ"}、続けて入れてね。{kana ? "わからない字のところ" : "書けなかったところ"}には「?」を入れてね。</p>}
        <input aria-label={name} value={value} onChange={(e) => onChange(e.target.value)} inputMode={kana ? "text" : "numeric"} autoComplete="off" maxLength={30}
          style={{ ...styles.input, width: field.max > 1 ? 260 : 80, letterSpacing: field.max > 1 ? 2 : 0 }} />
      </>
    );
  }
  if (field.type === "multi") {
    const picked = value ? value.split("、") : [];
    return (
      <div role="group" aria-label={name} style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {field.options.map((o) => (
          <button key={o} type="button" aria-pressed={picked.includes(o)} onClick={() => onChange(field.options.filter((x) => (x === o) !== picked.includes(x)).join("、"))}
            style={{ ...styles.chip, ...(picked.includes(o) ? styles.chipOn : {}) }}>{o}</button>
        ))}
      </div>
    );
  }
  if (field.type === "choice") {
    return (
      <div role="group" aria-label={name} style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {field.options.map((o) => (
          <button key={o} type="button" aria-pressed={value === o} onClick={() => onChange(value === o ? "" : o)} style={{ ...styles.chip, ...(value === o ? styles.chipOn : {}) }}>{o}</button>
        ))}
      </div>
    );
  }
  const number = field.type === "number";
  const long = !number && field.max > 6;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      {!number && field.prefix && <b>{field.prefix}</b>}
      <input aria-label={name} value={value} onChange={(e) => onChange(e.target.value)} inputMode={number ? "numeric" : "text"}
        autoCapitalize="characters" autoComplete="off" maxLength={number ? 6 : 30}
        style={{ ...styles.input, width: number ? 100 : long ? 210 : 160 }} />
      {number ? field.unit : field.suffix && <b>{field.suffix}</b>}
    </span>
  );
}

export function AnswerForm({ examId, questions }: { examId: string; questions: ExamQuestionPublic[] }) {
  const router = useRouter();
  const storageKey = `exam-draft-${examId}`;
  const [answers, setAnswers] = useState<ExamAnswers>({});
  const [checking, setChecking] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  // 途中で閉じても答えが消えないように、この端末に残しておく
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null");
        if (saved) setAnswers(saved);
      } catch {}
    }, 0);
    return () => clearTimeout(timer);
  }, [storageKey]);

  const change = (id: string, key: string, value: string) => {
    const next = { ...answers, [id]: { ...answers[id], [key]: value } };
    setAnswers(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch {}
  };

  const blanks = questions.filter((q) => q.fields.some((f) => !answers[q.id]?.[f.key]?.trim()));

  const send = async () => {
    setSending(true);
    setError("");
    try {
      const res = await submitExam(examId, answers);
      if (res.success) {
        try { localStorage.removeItem(storageKey); } catch {}
        router.push(`/exams/${examId}/result/${res.tryId}`);
        return;
      }
      setError(res.error);
    } catch {
      setError("通信に失敗しちゃった。答えは残っているから、もう一度押してね。");
    }
    setSending(false);
  };

  if (checking) {
    return (
      <div style={styles.card}>
        <b>この答えで採点する？</b>
        <ul style={{ paddingLeft: 0, listStyle: "none", fontSize: "0.95rem" }}>
          {questions.map((q) => (
            <li key={q.id} style={{ padding: "6px 0", borderBottom: "1px solid #e2e8f0" }}>
              大問{q.id}　{q.fields.map((f, i) => <Fragment key={f.key}>{i > 0 && q.fields[i - 1].type !== "text" && "、"}<AnswerView field={f} value={answers[q.id]?.[f.key]?.trim()} /></Fragment>)}
            </li>
          ))}
        </ul>
        {blanks.length > 0 && <p style={{ color: "#b91c1c", fontSize: "0.9rem" }}>空らんのある問題が {blanks.length}問 あるよ。</p>}
        <p style={styles.hint}>採点すると、答えと解説が見られるようになるよ。</p>
        {error && <p role="alert" style={{ color: "#b91c1c" }}>{error}</p>}
        <button type="button" disabled={sending} onClick={send} style={{ ...styles.primary, background: "#15803d" }}>{sending ? "採点しています..." : "採点する"}</button>
        <button type="button" disabled={sending} onClick={() => setChecking(false)} style={{ ...styles.chip, display: "block", margin: "10px auto 0" }}>もどって直す</button>
      </div>
    );
  }

  return (
    <div>
      {groupBySection(questions).map((g) => (
        <section key={g.section}>
          <h3 style={{ margin: "14px 0 8px", fontSize: "1rem" }}>{g.section}</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {g.questions.map((q) => (
              <div key={q.id} style={{ ...styles.card, boxShadow: "none" }}>
                <div style={{ fontWeight: "bold", marginBottom: 8 }}>
                  {q.id.slice(1)} <span style={{ fontWeight: "normal", fontSize: "0.8rem", color: "#64748b" }}>{q.points}点{q.complete && "・全部合って正解"}</span>
                </div>
                <div style={q.fields.length === 4 ? { display: "grid", gridTemplateColumns: "auto auto", justifyContent: "start", gap: 10 } : { display: "flex", flexDirection: "column", gap: 12 }}>
                  {q.fields.map((f) => (
                    <div key={f.key}>
                      {f.label && <div style={{ fontSize: "0.85rem", marginBottom: 4 }}>{f.label}</div>}
                      <FieldInput q={q} field={f} value={answers[q.id]?.[f.key] ?? ""} onChange={(v) => change(q.id, f.key, v)} />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
      <button type="button" onClick={() => setChecking(true)} style={{ ...styles.primary, marginTop: 16 }}>答えを見直して採点へ</button>
    </div>
  );
}
