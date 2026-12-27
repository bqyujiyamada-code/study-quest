"use server";

import { redirect } from "next/navigation";
import { UNLOCK_TARGETS, roleForPassphrase, startSession, toUnlockTarget } from "@/lib/auth";

export type UnlockState = { error: string };

export async function unlock(_prev: UnlockState, formData: FormData): Promise<UnlockState> {
  const to = toUnlockTarget(formData.get("to"));
  const role = roleForPassphrase(String(formData.get("passphrase") ?? ""));
  if (!role) {
    // 総当たりを遅くする
    await new Promise((r) => setTimeout(r, 1000));
    return { error: "合言葉がちがうみたい。もう一度入れてね。" };
  }
  if (to === "parent" && role !== "parent") return { error: "ここはお父さん用の合言葉で開きます。" };
  if (!(await startSession(role))) return { error: "鍵の設定がまだです。お父さんに知らせてね。" };
  redirect(UNLOCK_TARGETS[to]);
}
