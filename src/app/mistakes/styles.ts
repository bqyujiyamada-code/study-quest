import type { CSSProperties } from "react";

// 間違いノートの画面で共通に使う見た目（ナレッジの画面と同じくインラインのスタイル）
export const styles = {
  page: { maxWidth: 640, margin: "0 auto", padding: 20, fontFamily: "sans-serif", color: "#1e293b" },
  back: { display: "inline-block", color: "#2563eb", fontSize: "0.9rem", marginBottom: 8, textDecoration: "none" },
  h1: { textAlign: "center", fontSize: "1.5rem", margin: "8px 0 20px" },
  label: { display: "block", fontWeight: "bold", marginBottom: 4, fontSize: "0.9rem" },
  hint: { margin: "0 0 6px", fontSize: "0.78rem", color: "#64748b" },
  input: { width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1", boxSizing: "border-box", fontSize: "1rem" },
  chip: { padding: "8px 12px", borderRadius: 999, border: "1px solid #cbd5e1", background: "#fff", fontSize: "0.88rem", cursor: "pointer" },
  chipOn: { background: "#2563eb", borderColor: "#2563eb", color: "#fff", fontWeight: "bold" },
  primary: { width: "100%", padding: 14, border: "none", borderRadius: 12, background: "#2563eb", color: "#fff", fontWeight: "bold", fontSize: "1rem", cursor: "pointer" },
  status: { marginTop: 16, padding: 12, background: "#f0f9ff", border: "1px solid #bae6fd", borderRadius: 8, color: "#0369a1", fontSize: "0.85rem", textAlign: "center" },
  card: { display: "block", padding: 14, borderRadius: 12, border: "1px solid #e2e8f0", background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,0.06)", color: "inherit", textDecoration: "none" },
  section: { margin: "20px 0 8px", fontSize: "1rem" },
  photo: { width: "100%", borderRadius: 10, border: "1px solid #e2e8f0", marginBottom: 8 },
} satisfies Record<string, CSSProperties>;
