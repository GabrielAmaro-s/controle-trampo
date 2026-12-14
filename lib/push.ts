import * as webpush from "web-push";
import { sql } from "@/lib/db";

type Chaves = { publica: string; privada: string };
let cache: Chaves | null = null;

/** Chaves VAPID: geradas uma vez e guardadas no banco (dispensa variável de ambiente). */
export async function chavesVapid(): Promise<Chaves> {
  if (cache) return cache;
  const ler = async () => {
    const l = await sql<{ chave: string; valor: string }>(`SELECT chave,\n       valor\nFROM app_config\nWHERE chave IN ('vapid_publica', 'vapid_privada')`);
    const m = Object.fromEntries(l.map((x) => [x.chave, x.valor]));
    return m.vapid_publica && m.vapid_privada ? { publica: m.vapid_publica, privada: m.vapid_privada } : null;
  };
  let c = process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY ? { publica: process.env.VAPID_PUBLIC_KEY, privada: process.env.VAPID_PRIVATE_KEY } : await ler();
  if (!c) {
    const g = webpush.generateVAPIDKeys();
    await sql(`INSERT INTO app_config (chave, valor)\nVALUES ('vapid_publica', $1), ('vapid_privada', $2)\nON CONFLICT (chave) DO NOTHING`, [g.publicKey, g.privateKey]);
    c = await ler();
  }
  cache = c!;
  return cache;
}

export type Aviso = { titulo: string; corpo: string; url?: string; chave?: string };

/** Manda para todos os aparelhos do usuário. Com `chave`, cada aviso sai uma vez só. */
export async function avisar(uid: number, a: Aviso): Promise<number> {
  if (a.chave) {
    const [novo] = await sql(`INSERT INTO notificacoes_enviadas (usuario_id, chave)\nVALUES ($1, $2)\nON CONFLICT DO NOTHING\nRETURNING 1`, [uid, a.chave]);
    if (!novo) return 0;
  }
  const subs = await sql<{ id: number; endpoint: string; p256dh: string; auth: string }>(
    `SELECT id,
       endpoint,
       p256dh,
       auth
FROM push_inscricoes
WHERE usuario_id = $1`,
    [uid],
  );
  if (!subs.length) return 0;
  const k = await chavesVapid();
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:avisos@mycontrol.app", k.publica, k.privada);
  const corpo = JSON.stringify({ title: a.titulo, body: a.corpo, url: a.url ?? "/" });
  let ok = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, corpo, { TTL: 60 * 60 * 12, urgency: "normal" });
      ok++;
    } catch (e) {
      const st = (e as { statusCode?: number }).statusCode;
      if (st === 404 || st === 410) await sql(`DELETE FROM push_inscricoes\nWHERE id = $1`, [s.id]); // aparelho desinscrito
      else console.error("push falhou", st, (e as Error).message);
    }
  }
  return ok;
}
