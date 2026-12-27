"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteTry } from "@/app/actions/exams";
import { styles } from "@/app/mistakes/styles";

export function DeleteTry({ examId, tryId }: { examId: string; tryId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    if (!confirm("この記録を消します。元にはもどせません。よいですか？")) return;
    setBusy(true);
    const res = await deleteTry(tryId);
    if (res.success) {
      router.push(`/exams/${examId}`);
      router.refresh();
      return;
    }
    alert(res.error);
    setBusy(false);
  };
  return (
    <button type="button" disabled={busy} onClick={remove} style={{ ...styles.chip, display: "block", margin: "24px auto 0", color: "#b91c1c", borderColor: "#fecaca" }}>
      🔑 お父さん用: この記録を消す
    </button>
  );
}
