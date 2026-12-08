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

CREATE TABLE IF NOT EXISTS cartoes (
  id             SERIAL PRIMARY KEY,
  nome           TEXT NOT NULL,
  dia_fechamento INT NOT NULL CHECK (dia_fechamento BETWEEN 1 AND 31),
  dia_vencimento INT NOT NULL CHECK (dia_vencimento BETWEEN 1 AND 31),
  limite         NUMERIC(12,2),
  ativo          BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS gastos (
  id              SERIAL PRIMARY KEY,
  data            DATE NOT NULL DEFAULT CURRENT_DATE,
  descricao       TEXT NOT NULL,
  categoria       TEXT NOT NULL DEFAULT 'Outros',
  valor           NUMERIC(12,2) NOT NULL CHECK (valor >= 0),
  forma_pagamento TEXT NOT NULL DEFAULT 'pix',
  cartao_id       INT REFERENCES cartoes(id) ON DELETE SET NULL,
  parcelas        INT NOT NULL DEFAULT 1 CHECK (parcelas BETWEEN 1 AND 48),
  observacao      TEXT,
  criado_em       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS gastos_data_idx ON gastos (data);

CREATE TABLE IF NOT EXISTS suprimentos (
  id              SERIAL PRIMARY KEY,
  data            DATE NOT NULL DEFAULT CURRENT_DATE,
  descricao       TEXT NOT NULL,
  categoria       TEXT NOT NULL DEFAULT 'Outros',
  fornecedor      TEXT,
  quantidade      NUMERIC(10,2) NOT NULL DEFAULT 1 CHECK (quantidade > 0),
  valor           NUMERIC(12,2) NOT NULL CHECK (valor >= 0),
  forma_pagamento TEXT NOT NULL DEFAULT 'pix',
  cartao_id       INT REFERENCES cartoes(id) ON DELETE SET NULL,
  parcelas        INT NOT NULL DEFAULT 1 CHECK (parcelas BETWEEN 1 AND 48),
  observacao      TEXT,
  criado_em       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS suprimentos_data_idx ON suprimentos (data);

CREATE TABLE IF NOT EXISTS entradas (
  id          SERIAL PRIMARY KEY,
  data        DATE NOT NULL DEFAULT CURRENT_DATE,
  descricao   TEXT NOT NULL,
  categoria   TEXT NOT NULL DEFAULT 'Outros',
  valor       NUMERIC(12,2) NOT NULL CHECK (valor > 0),
  observacao  TEXT,
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS entradas_data_idx ON entradas (data);

CREATE TABLE IF NOT EXISTS reserva_movimentos (
  id          SERIAL PRIMARY KEY,
  data        DATE NOT NULL DEFAULT CURRENT_DATE,
  tipo        TEXT NOT NULL CHECK (tipo IN ('aporte', 'resgate')),
  valor       NUMERIC(12,2) NOT NULL CHECK (valor > 0),
  observacao  TEXT,
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS taxas_cdi (
  desde       DATE PRIMARY KEY,
  taxa_aa     NUMERIC(6,3) NOT NULL CHECK (taxa_aa >= 0)
);
INSERT INTO taxas_cdi (desde, taxa_aa)
SELECT '2000-01-01', 13.65
WHERE NOT EXISTS (SELECT 1 FROM taxas_cdi);

CREATE TABLE IF NOT EXISTS config (
  chave       TEXT PRIMARY KEY,
  valor       TEXT NOT NULL
);
INSERT INTO config (chave, valor)
VALUES ('reserva_pct_cdi', '120')
ON CONFLICT (chave) DO NOTHING;

CREATE TABLE IF NOT EXISTS faturas_pagas (
  cartao_id   INT NOT NULL REFERENCES cartoes(id) ON DELETE CASCADE,
  competencia DATE NOT NULL,
  pago_em     DATE NOT NULL DEFAULT CURRENT_DATE,
  PRIMARY KEY (cartao_id, competencia)
);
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
