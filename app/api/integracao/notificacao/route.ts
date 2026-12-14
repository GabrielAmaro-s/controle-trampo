import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { usuarioDaChave, categoriaPara, cartaoPara, cartaoMaisUsado } from "@/lib/integracao";
import { interpretarNotificacao } from "@/lib/notificacao";
import { usaPessoal } from "@/lib/jwt";
import { moeda, hoje } from "@/lib/format";
import { nomeForma } from "@/lib/fatura";

export const dynamic = "force-dynamic";

const resposta = (status: number, mensagem: string) =>
  new NextResponse(mensagem, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

async function lerCorpo(req: NextRequest): Promise<Record<string, unknown>> {
  try {
    const tipo = req.headers.get("content-type") ?? "";
    if (tipo.includes("form")) return Object.fromEntries((await req.formData()).entries());
    const txt = await req.text();
    if (!txt) return {};
    try {
      return JSON.parse(txt);
    } catch {
      return { texto: txt };
    }
  } catch {
    return {};
  }
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/**
 * Recebe a notificação de um app de banco no Android (via MacroDroid ou parecido) e lança o gasto.
 * Corpo: { texto, titulo?, app? }. Mesma chave da integração do iPhone.
 */
export async function POST(req: NextRequest) {
  const corpo = await lerCorpo(req);
  const chave = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || str(corpo.chave) || null;
  const u = await usuarioDaChave(chave);
  if (!u) return resposta(401, "Chave inválida. Gera uma nova em Cartões e faturas no myControl.");
  if (!usaPessoal(u.modulos as "pessoal" | "profissional" | "ambos")) return resposta(403, "Tua conta não usa o controle pessoal.");

  const app = str(corpo.app).slice(0, 60);
  const texto = [str(corpo.titulo), str(corpo.texto)].filter(Boolean).join(" · ").slice(0, 600);
  if (!texto) return resposta(200, "Conexão OK! As compras vão chegar quando o banco mandar a notificação.");
  if (/\[(notification|not_title|app_name)[^\]]*\]/i.test(texto)) return resposta(400, "O texto chegou com o nome da variável. Confere a mensagem configurada no app de automação.");

  const n = interpretarNotificacao(texto);
  if (n.tipo === "ignorar") return resposta(200, `Ignorado: ${n.motivo}.`);

  const [repetido] = await sql(
    `SELECT 1
FROM ${n.tipo === "entrada" ? "entradas" : "gastos"}
WHERE usuario_id = $1
  AND valor = $2
  AND LOWER(descricao) = LOWER($3)
  AND criado_em > NOW() - INTERVAL '3 minutes'`,
    [u.id, n.valor, n.descricao],
  );
  if (repetido) return resposta(200, `Já estava lançado: ${moeda(n.valor)} em ${n.descricao}.`);

  if (n.tipo === "entrada") {
    await sql(`INSERT INTO entradas (usuario_id, data, descricao, categoria, valor, observacao)\nVALUES ($1, $2, $3, 'Extra', $4, $5)`, [u.id, hoje(), n.descricao, n.valor, `Notificação${app ? ` do ${app}` : ""}`]);
    revalidatePath("/gastos", "layout");
    return resposta(201, `Entrada de ${moeda(n.valor)} lançada: ${n.descricao}.`);
  }

  let forma: string = n.forma;
  let cartao: { id: number; nome: string } | null = null;
  if (forma === "credito") {
    cartao = (await cartaoPara(u.id, `${app} ${texto}`)) ?? (await cartaoMaisUsado(u.id));
    if (!cartao) forma = "debito";
  }
  const categoria = await categoriaPara(u.id, n.descricao);
  await sql(
    `INSERT INTO gastos (data, descricao, categoria, valor, forma_pagamento, cartao_id, parcelas, observacao, automatico, usuario_id)
VALUES ($1, $2, $3, $4, $5, $6, 1, $7, TRUE, $8)`,
    [hoje(), n.descricao, categoria, n.valor, forma, cartao?.id ?? null, `Notificação${app ? ` do ${app}` : ""}: "${texto.slice(0, 140)}"`, u.id],
  );
  revalidatePath("/gastos", "layout");
  return resposta(201, `Lançado ${moeda(n.valor)} em ${n.descricao} ${cartao ? `no ${cartao.nome}` : `no ${nomeForma(forma)}`} (${categoria}).`);
}

export function GET() {
  return resposta(405, "Use POST.");
}
