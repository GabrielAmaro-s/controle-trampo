import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Verificação pública: só diz se o banco responde, sem expor dados. */
export async function GET() {
  try {
    await sql(`SELECT 1`);
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return Response.json({ ok: false, erro: "Falha ao conectar no banco" }, { status: 500 });
  }
}
