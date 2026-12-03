import { sql } from "@/lib/db";

export async function sugestoes() {
  const [clientes, descricoes, ultimo] = await Promise.all([
    sql<{ v: string }>(`SELECT cliente AS v\nFROM servicos\nGROUP BY cliente\nORDER BY MAX(data) DESC\nLIMIT 300`),
    sql<{ v: string }>(`SELECT MIN(descricao) AS v\nFROM servicos\nGROUP BY LOWER(TRIM(descricao))\nORDER BY COUNT(*) DESC\nLIMIT 100`),
    sql<{ p: number }>(`SELECT acrescimo_pct::float8 AS p\nFROM servicos\nWHERE custo_peca > 0\nORDER BY id DESC\nLIMIT 1`),
  ]);
  return {
    clientes: clientes.map((c) => c.v),
    descricoes: descricoes.map((d) => d.v),
    acrescimoPadrao: ultimo[0]?.p ?? 30,
  };
}
