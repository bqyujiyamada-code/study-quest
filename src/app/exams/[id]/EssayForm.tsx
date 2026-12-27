"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { submitEssay } from "@/app/actions/exams";
import { resizeImage } from "@/lib/resizeImage";
import { styles } from "@/app/mistakes/styles";

const SIDES = ["表（大問1）", "裏（大問2）"];

export function EssayForm({ examId }: { examId: string }) {
  const router = useRouter();
  const [files, setFiles] = useState<(File | null)[]>([null, null]);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const missing = files.filter((f) => !f).length;

  const send = async () => {
    if (missing === 1 && !confirm("写真が1枚だけだよ。このまま送る？")) return;
    setError("");
    setStatus("写真を送っているよ...");
    try {
      const formData = new FormData();
      formData.append("examId", examId);
      // 細かい字を読み取れるように、ふつうの写真より大きめに残す
      for (const f of files) if (f) formData.append("photo", await resizeImage(f, 2200));
      const res = await submitEssay(formData);
      if (res.success) {
        router.push(`/exams/${examId}/result/${res.tryId}`);
        return;
      }
      setError(res.error);
    } catch {
      setError("写真を送れなかった。もう一度押してね。");
    }
    setStatus("");
  };

  return (
    <div>
      <p style={styles.hint}>紙の四すみが入るように、真上から明るいところで撮ってね。名前・学校名・受検番号は書かないでね。</p>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {SIDES.map((side, i) => (
          <div key={side} style={{ ...styles.card, boxShadow: "none" }}>
            <label htmlFor={`sheet-${i}`} style={styles.label}>{files[i] ? "✅ " : ""}解答用紙の{side}</label>
            <input id={`sheet-${i}`} type="file" accept="image/*" disabled={!!status}
              onChange={(e) => setFiles(files.map((f, n) => (n === i ? e.target.files?.[0] ?? null : f)))} />
          </div>
        ))}
      </div>
      <p style={{ ...styles.hint, marginTop: 12 }}>送ると、答えの例と解説が見られるようになるよ。点はお父さんが決めたら出るよ。</p>
      {error && <p role="alert" style={{ color: "#b91c1c" }}>{error}</p>}
      <button type="button" disabled={!!status || missing === 2} onClick={send}
        style={{ ...styles.primary, ...(missing === 2 ? { background: "#cbd5e1", color: "#475569", cursor: "default" } : {}) }}>
        {status || "この写真を送る"}
      </button>
    </div>
  );
}
