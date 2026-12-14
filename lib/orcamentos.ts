import { sql } from "@/lib/db";

export type Orcamento = {
  id: number;
  numero: number;
  data: string;
  cliente: string;
  equipamento: string | null;
  descricao: string;
  peca: string | null;
  custo_peca: number;
  acrescimo_pct: number;
  valor_peca: number;
  valor_servico: number;
  validade_dias: number;
  observacao: string | null;
  situacao: "pendente" | "aprovado" | "recusado";
  servico_id: number | null;
  total: number;
  valido_ate: string;
  vencido: boolean;
};

export const SITUACOES = { pendente: "Aguardando resposta", aprovado: "Aprovado", recusado: "Recusado" } as const;

export const SELECT_ORCAMENTO = `
SELECT id,
       numero,
       TO_CHAR(data, 'YYYY-MM-DD')                                  AS data,
       cliente,
       equipamento,
       descricao,
       peca,
       custo_peca::float8                                           AS custo_peca,
       acrescimo_pct::float8                                        AS acrescimo_pct,
       valor_peca::float8                                           AS valor_peca,
       valor_servico::float8                                        AS valor_servico,
       validade_dias,
       observacao,
       situacao,
       servico_id,
       (valor_peca + valor_servico)::float8                         AS total,
       TO_CHAR(data + validade_dias, 'YYYY-MM-DD')                  AS valido_ate,
       (situacao = 'pendente' AND data + validade_dias < (NOW() AT TIME ZONE 'America/Sao_Paulo')::date) AS vencido
FROM orcamentos
WHERE usuario_id = $1`;

export const listarOrcamentos = (uid: number, situacao?: string) =>
  sql<Orcamento>(
    `${SELECT_ORCAMENTO}${situacao && situacao in SITUACOES ? `\n  AND situacao = '${situacao}'` : ""}\nORDER BY numero DESC\nLIMIT 300`,
    [uid],
  );

export const buscarOrcamento = async (uid: number, id: number) => (await sql<Orcamento>(`${SELECT_ORCAMENTO}\n  AND id = $2`, [uid, id]))[0] ?? null;
