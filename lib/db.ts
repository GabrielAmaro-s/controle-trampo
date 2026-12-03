import { Pool } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __pool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __schema: Promise<void> | undefined;
}

function getPool(): Pool {
  if (!global.__pool) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL não configurada");
    const isLocal = /localhost|127\.0\.0\.1/.test(url);
    global.__pool = new Pool({
      connectionString: url.replace(/[?&]sslmode=[^&]+/, "").replace(/[?&]channel_binding=[^&]+/, ""),
      ssl: isLocal ? false : { rejectUnauthorized: true },
      max: 3,
    });
  }
  return global.__pool;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS servicos (
  id            SERIAL PRIMARY KEY,
  data          DATE NOT NULL DEFAULT CURRENT_DATE,
  cliente       TEXT NOT NULL,
  descricao     TEXT NOT NULL,
  peca          TEXT,
  custo_peca    NUMERIC(12,2) NOT NULL DEFAULT 0,
  acrescimo_pct NUMERIC(8,2)  NOT NULL DEFAULT 0,
  valor_peca    NUMERIC(12,2) NOT NULL DEFAULT 0,
  valor_servico NUMERIC(12,2) NOT NULL DEFAULT 0,
  outros_custos NUMERIC(12,2) NOT NULL DEFAULT 0,
  pago          BOOLEAN NOT NULL DEFAULT TRUE,
  observacao    TEXT,
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS servicos_data_idx ON servicos (data);
`;

function ensureSchema(): Promise<void> {
  if (!global.__schema) {
    global.__schema = getPool()
      .query(SCHEMA)
      .then(() => undefined)
      .catch((e) => {
        global.__schema = undefined;
        throw e;
      });
  }
  return global.__schema;
}

export async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  await ensureSchema();
  const res = await getPool().query(text, params);
  return res.rows as T[];
}

export type Servico = {
  id: number;
  data: string;
  cliente: string;
  descricao: string;
  peca: string | null;
  custo_peca: number;
  acrescimo_pct: number;
  valor_peca: number;
  valor_servico: number;
  outros_custos: number;
  pago: boolean;
  observacao: string | null;
  total: number;
  custo_total: number;
  lucro: number;
};

export const SELECT_SERVICO = `
SELECT id,
       TO_CHAR(data, 'YYYY-MM-DD')                    AS data,
       cliente,
       descricao,
       peca,
       custo_peca::float8                             AS custo_peca,
       acrescimo_pct::float8                          AS acrescimo_pct,
       valor_peca::float8                             AS valor_peca,
       valor_servico::float8                          AS valor_servico,
       outros_custos::float8                          AS outros_custos,
       pago,
       observacao,
       (valor_peca + valor_servico)::float8           AS total,
       (custo_peca + outros_custos)::float8           AS custo_total,
       (valor_peca + valor_servico - custo_peca - outros_custos)::float8 AS lucro
FROM servicos`;
