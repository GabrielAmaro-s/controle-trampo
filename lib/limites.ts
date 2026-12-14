import { sql } from "@/lib/db";
import { lancamentos, limitesMes } from "@/lib/gastos";
import { somaMes } from "@/lib/fatura";

export const listarLimites = async (uid: number) =>
  Object.fromEntries((await sql<{ categoria: string; valor: number }>(`SELECT categoria,\n       valor::float8 AS valor\nFROM limites_categoria\nWHERE usuario_id = $1`, [uid])).map((l) => [l.categoria, l.valor])) as Record<string, number>;

export type UsoLimite = { categoria: string; limite: number; gasto: number; pct: number; previsto: number | null };

/** Quanto já foi gasto em cada categoria com limite no mês e, no mês corrente, a previsão no ritmo atual. */
export async function usoDosLimites(uid: number, mes: string, hoje: string): Promise<UsoLimite[]> {
  const limites = await listarLimites(uid);
  const cats = Object.keys(limites);
  if (!cats.length) return [];
  const lm = limitesMes(mes);
  const itens = await lancamentos(uid, { de: lm.de, ate: lm.ate, origem: "pessoal" });
  const corrente = hoje.slice(0, 7) === mes;
  const diaHoje = Number(hoje.slice(8, 10));
  return cats
    .map((categoria) => {
      const gasto = itens.filter((i) => i.categoria === categoria).reduce((a, i) => a + i.valor, 0);
      const limite = limites[categoria];
      const previsto = corrente && diaHoje >= 5 && diaHoje < lm.dias ? (gasto / diaHoje) * lm.dias : null;
      return { categoria, limite, gasto, pct: (gasto / limite) * 100, previsto };
    })
    .sort((a, b) => b.pct - a.pct);
}

/** Média dos últimos 3 meses fechados por categoria, para sugerir limites. */
export async function mediaPorCategoria(uid: number, mesAtual: string) {
  const de = limitesMes(somaMes(mesAtual, -3)).de;
  const ate = limitesMes(somaMes(mesAtual, -1)).ate;
  const itens = await lancamentos(uid, { de, ate, origem: "pessoal" });
  const soma: Record<string, number> = {};
  for (const i of itens) soma[i.categoria] = (soma[i.categoria] ?? 0) + i.valor;
  return Object.fromEntries(Object.entries(soma).map(([k, v]) => [k, v / 3]));
}
