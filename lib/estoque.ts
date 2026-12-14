import { sql } from "@/lib/db";

export type ItemEstoque = { id: number; nome: string; quantidade: number; custo_medio: number; minimo: number; valor: number; baixo: boolean };

export const listarEstoque = (uid: number) =>
  sql<ItemEstoque>(
    `SELECT id,
       nome,
       quantidade,
       custo_medio::float8                         AS custo_medio,
       minimo,
       (quantidade * custo_medio)::float8          AS valor,
       (minimo > 0 AND quantidade <= minimo)       AS baixo
FROM estoque_itens
WHERE usuario_id = $1
  AND ativo
ORDER BY LOWER(nome)`,
    [uid],
  );

/** Entrada de peças: atualiza a quantidade e o custo médio ponderado. */
export async function darEntrada(uid: number, itemId: number, qtd: number, custoUnit: number, obs: string | null) {
  await sql(
    `UPDATE estoque_itens
SET custo_medio = CASE WHEN quantidade + $3 > 0
                       THEN ROUND((GREATEST(quantidade, 0) * custo_medio + $3 * $4) / (GREATEST(quantidade, 0) + $3), 2)
                       ELSE $4 END,
    quantidade  = quantidade + $3
WHERE usuario_id = $1
  AND id = $2`,
    [uid, itemId, qtd, custoUnit],
  );
  await sql(
    `INSERT INTO estoque_movimentos (data, usuario_id, item_id, tipo, quantidade, custo_unit, obs)
VALUES ((NOW() AT TIME ZONE 'America/Sao_Paulo')::date, $1, $2, 'entrada', $3, $4, $5)`,
    [uid, itemId, qtd, custoUnit, obs],
  );
}

/** Baixa a peça usada num serviço (uma vez por serviço). Devolve o custo unitário usado. */
export async function baixarParaServico(uid: number, itemId: number, servicoId: number, qtd = 1): Promise<number | null> {
  const [ja] = await sql(`SELECT 1\nFROM estoque_movimentos\nWHERE usuario_id = $1\n  AND servico_id = $2\n  AND tipo = 'saida'`, [uid, servicoId]);
  if (ja) return null;
  const [item] = await sql<{ custo: number }>(
    `UPDATE estoque_itens
SET quantidade = quantidade - $3
WHERE usuario_id = $1
  AND id = $2
RETURNING custo_medio::float8 AS custo`,
    [uid, itemId, qtd],
  );
  if (!item) return null;
  await sql(
    `INSERT INTO estoque_movimentos (data, usuario_id, item_id, tipo, quantidade, custo_unit, servico_id)
VALUES ((NOW() AT TIME ZONE 'America/Sao_Paulo')::date, $1, $2, 'saida', $3, $4, $5)`,
    [uid, itemId, qtd, item.custo, servicoId],
  );
  return item.custo;
}

/** Serviço excluído: a peça volta para o estoque. */
export async function devolverDoServico(uid: number, servicoId: number) {
  const movs = await sql<{ item_id: number; quantidade: number }>(
    `DELETE FROM estoque_movimentos
WHERE usuario_id = $1
  AND servico_id = $2
  AND tipo = 'saida'
RETURNING item_id,
          quantidade`,
    [uid, servicoId],
  );
  for (const m of movs) await sql(`UPDATE estoque_itens\nSET quantidade = quantidade + $3\nWHERE usuario_id = $1\n  AND id = $2`, [uid, m.item_id, m.quantidade]);
}

export const movimentos = (uid: number) =>
  sql<{ id: number; data: string; nome: string; tipo: string; quantidade: number; custo_unit: number; servico_id: number | null; cliente: string | null }>(
    `SELECT m.id,
       TO_CHAR(m.data, 'YYYY-MM-DD') AS data,
       i.nome,
       m.tipo,
       m.quantidade,
       m.custo_unit::float8          AS custo_unit,
       m.servico_id,
       s.cliente
FROM estoque_movimentos AS m
JOIN estoque_itens AS i
  ON i.id = m.item_id
LEFT JOIN servicos AS s
       ON s.id = m.servico_id
WHERE m.usuario_id = $1
ORDER BY m.id DESC
LIMIT 30`,
    [uid],
  );
