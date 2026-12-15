"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { exigirUsuario } from "@/lib/auth";
import { openFinanceConfigurado, sincronizarItem } from "@/lib/openfinance";

export type EstadoOF = { erro?: string; ok?: string } | undefined;

async function exigirDono() {
  const u = await exigirUsuario("pessoal");
  if (!u.admin || !openFinanceConfigurado()) throw new Error("Open Finance não está disponível nesta conta.");
  return u;
}

const ITEM_OK = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function conectarItem(_: EstadoOF, fd: FormData): Promise<EstadoOF> {
  const u = await exigirDono();
  const itemId = String(fd.get("item_id") ?? "").trim();
  if (!ITEM_OK.test(itemId)) return { erro: "Cole o ID do item como aparece na Pluggy (ex.: 0a1b2c3d-...)." };
  const [n] = await sql<{ n: number }>(`SELECT COUNT(*)::int AS n\nFROM pluggy_itens\nWHERE usuario_id = $1`, [u.id]);
  if (n.n >= 5) return { erro: "O Meu Pluggy aceita no máximo 5 conexões." };
  await sql(`INSERT INTO pluggy_itens (usuario_id, item_id)\nVALUES ($1, $2)\nON CONFLICT (item_id) DO NOTHING`, [u.id, itemId]);
  const r = await sincronizarItem(u.id, itemId);
  revalidatePath("/gastos", "layout");
  if (r.erro) return { erro: r.erro };
  return { ok: `${r.banco} conectado: ${r.cartoes} ${r.cartoes === 1 ? "cartão" : "cartões"}, ${r.lancados} compras lançadas.` };
}

export async function sincronizarAgora(): Promise<EstadoOF> {
  const u = await exigirDono();
  const itens = await sql<{ item_id: string }>(`SELECT item_id\nFROM pluggy_itens\nWHERE usuario_id = $1`, [u.id]);
  let lancados = 0;
  let vinculados = 0;
  const erros: string[] = [];
  for (const i of itens) {
    const r = await sincronizarItem(u.id, i.item_id);
    lancados += r.lancados;
    vinculados += r.vinculados;
    if (r.erro) erros.push(`${r.banco}: ${r.erro}`);
  }
  revalidatePath("/gastos", "layout");
  if (erros.length) return { erro: erros.join(" ") };
  return { ok: lancados || vinculados ? `${lancados} compras novas lançadas e ${vinculados} conferidas com o que já estava lançado.` : "Tudo em dia. Nenhuma compra nova." };
}

export async function vincularConta(fd: FormData) {
  const u = await exigirDono();
  const accountId = String(fd.get("account_id") ?? "");
  const cartaoId = Number(fd.get("cartao_id")) || null;
  if (cartaoId) {
    const [dono] = await sql(`SELECT 1\nFROM cartoes\nWHERE id = $1\n  AND usuario_id = $2`, [cartaoId, u.id]);
    if (!dono) return;
  }
  await sql(`UPDATE pluggy_contas\nSET cartao_id = $3\nWHERE usuario_id = $1\n  AND account_id = $2`, [u.id, accountId, cartaoId]);
  revalidatePath("/gastos/cartoes");
}

export async function removerItem(fd: FormData) {
  const u = await exigirDono();
  await sql(`DELETE FROM pluggy_itens\nWHERE usuario_id = $1\n  AND item_id = $2`, [u.id, String(fd.get("item_id") ?? "")]);
  revalidatePath("/gastos/cartoes");
}
