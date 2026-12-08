import { sql } from "@/lib/db";
import type { Movimento, Taxa } from "@/lib/reserva";

export { CATEGORIAS_ENTRADA } from "@/lib/fatura";

export type Entrada = { id: number; data: string; descricao: string; categoria: string; valor: number; observacao: string | null };

export async function entradas(de: string, ate: string): Promise<Entrada[]> {
  return sql<Entrada>(
    `SELECT id,
       TO_CHAR(data, 'YYYY-MM-DD') AS data,
       descricao,
       categoria,
       valor::float8               AS valor,
       observacao
FROM entradas
WHERE data BETWEEN $1 AND $2
ORDER BY data DESC, id DESC`,
    [de, ate],
  );
}

export async function sugestoesEntrada() {
  const linhas = await sql<{ v: string }>(`SELECT MIN(descricao) AS v\nFROM entradas\nGROUP BY LOWER(TRIM(descricao))\nORDER BY COUNT(*) DESC\nLIMIT 50`);
  return linhas.map((l) => l.v);
}

export type DadosReserva = { movimentos: (Movimento & { id: number; observacao: string | null })[]; taxas: Taxa[]; pct: number; isento: boolean };

export async function dadosReserva(): Promise<DadosReserva> {
  const [movimentos, taxas, cfg] = await Promise.all([
    sql<Movimento & { id: number; observacao: string | null }>(
      `SELECT id,
       TO_CHAR(data, 'YYYY-MM-DD') AS data,
       tipo,
       valor::float8               AS valor,
       observacao
FROM reserva_movimentos
ORDER BY data, id`,
    ),
    sql<Taxa>(`SELECT TO_CHAR(desde, 'YYYY-MM-DD') AS desde,\n       taxa_aa::float8              AS taxa_aa\nFROM taxas_cdi\nORDER BY desde`),
    sql<{ chave: string; valor: string }>(`SELECT chave,\n       valor\nFROM config\nWHERE chave LIKE 'reserva_%'`),
  ]);
  const c = Object.fromEntries(cfg.map((x) => [x.chave, x.valor]));
  return { movimentos, taxas, pct: Number(c.reserva_pct_cdi ?? 120), isento: c.reserva_isento === "1" };
}
