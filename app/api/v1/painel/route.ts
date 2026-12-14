import type { NextRequest } from "next/server";
import { exigirApi, json } from "@/lib/api";
import { lancamentos, limitesMes, mesValido, cartoesComFatura } from "@/lib/gastos";
import { somaMes } from "@/lib/fatura";
import { hoje } from "@/lib/format";
import { entradas, dadosReserva } from "@/lib/financas";
import { calcular } from "@/lib/reserva";
import { gerarContasVencidas } from "@/lib/contas-fixas";

export const dynamic = "force-dynamic";

/** Resumo do mês para a tela inicial do app. GET ?mes=YYYY-MM */
export async function GET(req: NextRequest) {
  const u = await exigirApi(req, "pessoal");
  if (u instanceof Response) return u;
  const mes = mesValido(req.nextUrl.searchParams.get("mes") ?? undefined);
  await gerarContasVencidas(u.id);
  const lm = limitesMes(mes);
  const la = limitesMes(somaMes(mes, -1));
  const [atual, anterior, cartoes, entA, res] = await Promise.all([
    lancamentos(u.id, { de: lm.de, ate: lm.ate, origem: "pessoal" }),
    lancamentos(u.id, { de: la.de, ate: la.ate, origem: "pessoal" }),
    cartoesComFatura(u.id),
    entradas(u.id, lm.de, lm.ate),
    dadosReserva(u.id),
  ]);
  const soma = (l: { valor: number }[]) => Math.round(l.reduce((a, x) => a + Number(x.valor), 0) * 100) / 100;
  const calc = calcular(res.movimentos, res.taxas, res.pct, hoje(), res.isento);
  const cat = new Map<string, number>();
  for (const l of atual) cat.set(l.categoria, (cat.get(l.categoria) ?? 0) + Number(l.valor));
  const gasto = soma(atual);
  const entrou = soma(entA);
  return json({
    mes,
    gasto,
    gastoAnterior: soma(anterior),
    entradas: entrou,
    saldo: Math.round((entrou - gasto) * 100) / 100,
    reserva: { saldo: calc.saldoBruto, rendeuMes: calc.rendimentoPorMes.get(mes) ?? 0, existe: res.movimentos.length > 0 },
    porCategoria: [...cat.entries()].map(([categoria, total]) => ({ categoria, total: Math.round(total * 100) / 100 })).sort((a, b) => b.total - a.total),
    cartoes: cartoes.map((c) => ({ id: c.id, nome: c.nome, fatura: c.fatura_atual, competencia: c.comp_atual, fechamento: c.fechamento_atual, vencimento: c.vencimento_atual, limite: c.limite, emAberto: c.em_aberto })),
    ultimos: atual.slice(0, 8),
  });
}
