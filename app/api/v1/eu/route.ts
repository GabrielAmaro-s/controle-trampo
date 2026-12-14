import type { NextRequest } from "next/server";
import { exigirApi, json, publico, tokenPara } from "@/lib/api";
import { listarCartoes } from "@/lib/gastos";
import { CATEGORIAS, CATEGORIAS_ENTRADA, FORMAS } from "@/lib/fatura";
import { ETAPAS } from "@/lib/status";

export const dynamic = "force-dynamic";

/** Dados do usuário + listas para os formulários. Devolve um token renovado (sessão deslizante). */
export async function GET(req: NextRequest) {
  const u = await exigirApi(req);
  if (u instanceof Response) return u;
  const cartoes = await listarCartoes(u.id, true);
  return json({
    usuario: publico(u),
    token: await tokenPara(u),
    categorias: CATEGORIAS,
    categoriasEntrada: CATEGORIAS_ENTRADA,
    formas: FORMAS,
    etapas: ETAPAS.map((e) => ({ id: e.id, nome: e.nome })),
    cartoes: cartoes.map((c) => ({ id: c.id, nome: c.nome, dia_fechamento: c.dia_fechamento, dia_vencimento: c.dia_vencimento, limite: c.limite })),
  });
}
