"use client";

import { useActionState } from "react";
import { unlock } from "@/app/actions/auth";
import { styles } from "@/app/mistakes/styles";

export function UnlockForm({ parent }: { parent: boolean }) {
  const [state, action, pending] = useActionState(unlock, { error: "" });
  return (
    <form action={action}>
      <input type="hidden" name="to" value={parent ? "parent" : "kid"} />
      <label htmlFor="passphrase" style={styles.label}>{parent ? "お父さん用の合言葉" : "合言葉"}</label>
      <p style={styles.hint}>一度入れると、この端末では180日のあいだ聞かれません。</p>
      <input id="passphrase" name="passphrase" type="password" autoComplete="current-password" required style={styles.input} />
      {state.error && <p role="alert" style={{ color: "#dc2626", fontSize: "0.9rem" }}>{state.error}</p>}
      <button type="submit" disabled={pending} style={{ ...styles.primary, marginTop: 16 }}>
        {pending ? "確かめています..." : "開ける"}
      </button>
    </form>
  );
}
