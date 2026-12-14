"use server";

import { sql } from "@/lib/db";
import { exigirUsuario } from "@/lib/auth";
import { avisar, chavesVapid } from "@/lib/push";

export async function chavePublica(): Promise<string> {
  await exigirUsuario();
  return (await chavesVapid()).publica;
}

export async function inscrever(sub: { endpoint: string; keys: { p256dh: string; auth: string } }, aparelho: string): Promise<{ ok: boolean }> {
  const u = await exigirUsuario();
  if (!sub?.endpoint?.startsWith("https://") || !sub.keys?.p256dh || !sub.keys?.auth) return { ok: false };
  await sql(
    `INSERT INTO push_inscricoes (usuario_id, endpoint, p256dh, auth, aparelho)
VALUES ($1, $2, $3, $4, $5)
ON CONFLICT (endpoint) DO UPDATE
SET usuario_id = EXCLUDED.usuario_id,
    p256dh     = EXCLUDED.p256dh,
    auth       = EXCLUDED.auth`,
    [u.id, sub.endpoint, sub.keys.p256dh, sub.keys.auth, aparelho.slice(0, 80)],
  );
  return { ok: true };
}

export async function desinscrever(endpoint: string) {
  const u = await exigirUsuario();
  await sql(`DELETE FROM push_inscricoes\nWHERE usuario_id = $1\n  AND endpoint = $2`, [u.id, endpoint]);
}

export async function testar(): Promise<number> {
  const u = await exigirUsuario();
  return avisar(u.id, { titulo: "myControl", corpo: "Notificações ligadas! É assim que os avisos vão chegar.", url: "/conta" });
}
