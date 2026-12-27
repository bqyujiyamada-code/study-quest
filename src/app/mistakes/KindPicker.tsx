"use client";

import { useState } from "react";
import { setMistakeKind } from "@/app/actions/mistakes";
import { MISTAKE_KINDS, type MistakeKind } from "@/lib/mistakes";
import { styles } from "./styles";

// 過去問から自動で入ったカードの、間違いの種類をあとから選ぶ
export function KindPicker({ cardId, kind }: { cardId: string; kind?: MistakeKind }) {
  const [picked, setPicked] = useState(kind);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pick = async (next: MistakeKind) => {
    const before = picked;
    setPicked(next);
    setBusy(true);
    setError("");
    try {
      const res = await setMistakeKind(cardId, next);
      if (!res.success) {
        setPicked(before);
        setError(res.error);
      }
    } catch {
      setPicked(before);
      setError("通信に失敗しちゃった。もう一度押してね。");
    }
    setBusy(false);
  };
  return (
    <div role="group" aria-label="間違いの種類" style={{ margin: "8px 0" }}>
      <div style={{ fontSize: "0.85rem", marginBottom: 6 }}>どうして間違えた？</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {MISTAKE_KINDS.map((k) => (
          <button key={k.id} type="button" disabled={busy} aria-pressed={picked === k.id} onClick={() => pick(k.id)}
            style={{ ...styles.chip, fontSize: "0.82rem", ...(picked === k.id ? styles.chipOn : {}) }}>{k.emoji} {k.label}</button>
        ))}
      </div>
      {error && <p role="alert" style={{ color: "#b91c1c", margin: "6px 0 0", fontSize: "0.85rem" }}>{error}</p>}
    </div>
  );
}
