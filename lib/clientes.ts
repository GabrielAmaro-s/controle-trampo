import { sql, SELECT_SERVICO, type Servico } from "@/lib/db";

export type ResumoCliente = {
  chave: string;
  nome: string;
  qtd: number;
  total: number;
  lucro: number;
  a_receber: number;
  primeiro: string;
  ultimo: string;
  equipamentos: string[];
};

/** Clientes saem dos próprios serviços: o nome (sem diferenciar maiúsculas/espaços) é a chave. */
export async function listarClientes(uid: number, busca?: string, ordem: "recentes" | "valor" | "qtd" = "recentes") {
  const params: unknown[] = [uid];
  let filtro = "";
  if (busca?.trim()) {
    params.push(`%${busca.trim()}%`);
    filtro = `\n  AND (cliente ILIKE $2 OR equipamento ILIKE $2)`;
  }
  const ordenar = ordem === "valor" ? "total DESC" : ordem === "qtd" ? "qtd DESC, ultimo DESC" : "ultimo DESC";
  return sql<ResumoCliente>(
    `SELECT LOWER(TRIM(cliente))                                                         AS chave,
       (ARRAY_AGG(TRIM(cliente) ORDER BY data DESC, id DESC))[1]                     AS nome,
       COUNT(*)::int                                                                 AS qtd,
       SUM(valor_peca + valor_servico)::float8                                       AS total,
       SUM(valor_peca + valor_servico - custo_peca - outros_custos)::float8          AS lucro,
       SUM(CASE WHEN pago THEN 0 ELSE valor_peca + valor_servico END)::float8        AS a_receber,
       TO_CHAR(MIN(data), 'YYYY-MM-DD')                                              AS primeiro,
       TO_CHAR(MAX(data), 'YYYY-MM-DD')                                              AS ultimo,
       COALESCE(ARRAY_AGG(DISTINCT equipamento) FILTER (WHERE equipamento IS NOT NULL), '{}') AS equipamentos
FROM servicos
WHERE usuario_id = $1${filtro}
GROUP BY LOWER(TRIM(cliente))
ORDER BY ${ordenar}
LIMIT 500`,
    params,
  );
}

export async function cliente(uid: number, chave: string) {
  const [resumo] = (await listarClientes(uid)).filter((c) => c.chave === chave);
  if (!resumo) return null;
  const servicos = await sql<Servico>(`${SELECT_SERVICO}\n  AND LOWER(TRIM(cliente)) = $2\nORDER BY data DESC, id DESC`, [uid, chave]);
  return { resumo, servicos };
}
