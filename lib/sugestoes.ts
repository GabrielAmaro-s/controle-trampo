import { sql } from "@/lib/db";

export async function sugestoes(uid: number) {
  const [clientes, descricoes, ultimo] = await Promise.all([
    sql<{ v: string }>(`SELECT cliente AS v\nFROM servicos\nWHERE usuario_id = $1\nGROUP BY cliente\nORDER BY MAX(data) DESC\nLIMIT 300`, [uid]),
    sql<{ v: string }>(`SELECT MIN(descricao) AS v\nFROM servicos\nWHERE usuario_id = $1\nGROUP BY LOWER(TRIM(descricao))\nORDER BY COUNT(*) DESC\nLIMIT 100`, [uid]),
    sql<{ p: number }>(`SELECT acrescimo_pct::float8 AS p\nFROM servicos\nWHERE usuario_id = $1\n  AND custo_peca > 0\nORDER BY id DESC\nLIMIT 1`, [uid]),
  ]);
  return {
    clientes: clientes.map((c) => c.v),
    descricoes: descricoes.map((d) => d.v),
    acrescimoPadrao: ultimo[0]?.p ?? 30,
  };
}
