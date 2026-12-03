export const COOKIE = "cs_sessao";

/** Token da sessão: HMAC da senha. Trocar APP_PASSWORD derruba todas as sessões. */
export async function tokenEsperado(): Promise<string | null> {
  const senha = process.env.APP_PASSWORD;
  if (!senha) return null;
  const usuario = process.env.APP_USER ?? "";
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(senha), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`controle-servicos-sessao-v1:${usuario}`));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}
