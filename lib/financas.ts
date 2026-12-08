import { sql } from "@/lib/db";
import type { Movimento, Taxa } from "@/lib/reserva";

export { CATEGORIAS_ENTRADA } from "@/lib/fatura";

export type Entrada = { id: number; data: string; descricao: string; categoria: string; valor: number; observacao: string | null };

export async function entradas(uid: number, de: string, ate: string): Promise<Entrada[]> {
  return sql<Entrada>(
    `SELECT id,
       TO_CHAR(data, 'YYYY-MM-DD') AS data,
       descricao,
       categoria,
       valor::float8               AS valor,
       observacao
FROM entradas
WHERE usuario_id = $3
  AND data BETWEEN $1 AND $2
ORDER BY data DESC, id DESC`,
    [de, ate, uid],
  );
}

export async function sugestoesEntrada(uid: number) {
  const linhas = await sql<{ v: string }>(`SELECT MIN(descricao) AS v\nFROM entradas\nWHERE usuario_id = $1\nGROUP BY LOWER(TRIM(descricao))\nORDER BY COUNT(*) DESC\nLIMIT 50`, [uid]);
  return linhas.map((l) => l.v);
}

export type DadosReserva = { movimentos: (Movimento & { id: number; observacao: string | null })[]; taxas: Taxa[]; pct: number; isento: boolean };

export async function dadosReserva(uid: number): Promise<DadosReserva> {
  const [movimentos, taxas, cfg] = await Promise.all([
    sql<Movimento & { id: number; observacao: string | null }>(
      `SELECT id,
       TO_CHAR(data, 'YYYY-MM-DD') AS data,
       tipo,
       valor::float8               AS valor,
       observacao
FROM reserva_movimentos
WHERE usuario_id = $1
ORDER BY data, id`,
      [uid],
    ),
    sql<Taxa>(`SELECT TO_CHAR(desde, 'YYYY-MM-DD') AS desde,\n       taxa_aa::float8              AS taxa_aa\nFROM taxas_cdi\nWHERE usuario_id = $1\nORDER BY desde`, [uid]),
    sql<{ chave: string; valor: string }>(`SELECT chave,\n       valor\nFROM config\nWHERE usuario_id = $1\n  AND chave LIKE 'reserva_%'`, [uid]),
  ]);
  const c = Object.fromEntries(cfg.map((x) => [x.chave, x.valor]));
  if (!taxas.length) taxas.push({ desde: "2000-01-01", taxa_aa: 13.65 });
  return { movimentos, taxas, pct: Number(c.reserva_pct_cdi ?? 120), isento: c.reserva_isento === "1" };
}
