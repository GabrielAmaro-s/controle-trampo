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
CREATE TABLE IF NOT EXISTS usuarios (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL,
  nome          TEXT,
  senha_hash    TEXT NOT NULL,
  modulos       TEXT NOT NULL DEFAULT 'ambos' CHECK (modulos IN ('pessoal', 'profissional', 'ambos')),
  admin         BOOLEAN NOT NULL DEFAULT FALSE,
  versao_token  INT NOT NULL DEFAULT 1,
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS usuarios_email_idx ON usuarios (LOWER(email));

CREATE TABLE IF NOT EXISTS app_config (
  chave         TEXT PRIMARY KEY,
  valor         TEXT NOT NULL
);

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

CREATE TABLE IF NOT EXISTS config (
  chave       TEXT PRIMARY KEY,
  valor       TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS faturas_pagas (
  cartao_id   INT NOT NULL REFERENCES cartoes(id) ON DELETE CASCADE,
  competencia DATE NOT NULL,
  pago_em     DATE NOT NULL DEFAULT CURRENT_DATE,
  PRIMARY KEY (cartao_id, competencia)
);
`;

const TABELAS_DO_USUARIO = ["servicos", "cartoes", "gastos", "suprimentos", "entradas", "reserva_movimentos", "taxas_cdi", "config"];

const MIGRACAO_USUARIOS = `
${TABELAS_DO_USUARIO.map(
  (t) => `ALTER TABLE ${t} ADD COLUMN IF NOT EXISTS usuario_id INT REFERENCES usuarios(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS ${t}_usuario_idx ON ${t} (usuario_id);`,
).join("\n")}
ALTER TABLE taxas_cdi DROP CONSTRAINT IF EXISTS taxas_cdi_pkey;
CREATE UNIQUE INDEX IF NOT EXISTS taxas_cdi_usuario_desde_idx ON taxas_cdi (usuario_id, desde);
ALTER TABLE config DROP CONSTRAINT IF EXISTS config_pkey;
CREATE UNIQUE INDEX IF NOT EXISTS config_usuario_chave_idx ON config (usuario_id, chave);
ALTER TABLE servicos ADD COLUMN IF NOT EXISTS equipamento TEXT;
ALTER TABLE servicos ADD COLUMN IF NOT EXISTS recibo_numero INT;
CREATE UNIQUE INDEX IF NOT EXISTS servicos_recibo_idx ON servicos (usuario_id, recibo_numero) WHERE recibo_numero IS NOT NULL;
ALTER TABLE servicos ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'entregue';
ALTER TABLE servicos ADD COLUMN IF NOT EXISTS status_em TIMESTAMPTZ;
ALTER TABLE servicos ADD COLUMN IF NOT EXISTS acompanhamento TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS servicos_acompanhamento_idx ON servicos (acompanhamento) WHERE acompanhamento IS NOT NULL;
ALTER TABLE servicos ADD COLUMN IF NOT EXISTS telefone TEXT;
ALTER TABLE servicos ADD COLUMN IF NOT EXISTS cpf TEXT;
CREATE TABLE IF NOT EXISTS orcamentos (
  id            SERIAL PRIMARY KEY,
  usuario_id    INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  numero        INT NOT NULL,
  data          DATE NOT NULL DEFAULT CURRENT_DATE,
  cliente       TEXT NOT NULL,
  equipamento   TEXT,
  descricao     TEXT NOT NULL,
  peca          TEXT,
  custo_peca    NUMERIC(12,2) NOT NULL DEFAULT 0,
  acrescimo_pct NUMERIC(8,2)  NOT NULL DEFAULT 0,
  valor_peca    NUMERIC(12,2) NOT NULL DEFAULT 0,
  valor_servico NUMERIC(12,2) NOT NULL DEFAULT 0,
  validade_dias INT NOT NULL DEFAULT 7,
  observacao    TEXT,
  situacao      TEXT NOT NULL DEFAULT 'pendente',
  servico_id    INT REFERENCES servicos(id) ON DELETE SET NULL,
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (usuario_id, numero)
);
CREATE TABLE IF NOT EXISTS estoque_itens (
  id          SERIAL PRIMARY KEY,
  usuario_id  INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  nome        TEXT NOT NULL,
  quantidade  INT NOT NULL DEFAULT 0,
  custo_medio NUMERIC(12,2) NOT NULL DEFAULT 0,
  minimo      INT NOT NULL DEFAULT 0,
  ativo       BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS estoque_movimentos (
  id          SERIAL PRIMARY KEY,
  usuario_id  INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  item_id     INT NOT NULL REFERENCES estoque_itens(id) ON DELETE CASCADE,
  data        DATE NOT NULL DEFAULT CURRENT_DATE,
  tipo        TEXT NOT NULL,
  quantidade  INT NOT NULL,
  custo_unit  NUMERIC(12,2) NOT NULL DEFAULT 0,
  servico_id  INT REFERENCES servicos(id) ON DELETE SET NULL,
  obs         TEXT,
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS estoque_mov_servico_idx ON estoque_movimentos (servico_id);
CREATE TABLE IF NOT EXISTS contas_fixas (
  id          SERIAL PRIMARY KEY,
  usuario_id  INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  descricao   TEXT NOT NULL,
  categoria   TEXT NOT NULL DEFAULT 'Contas da casa',
  valor       NUMERIC(12,2) NOT NULL CHECK (valor >= 0),
  dia         INT NOT NULL CHECK (dia BETWEEN 1 AND 31),
  forma       TEXT NOT NULL DEFAULT 'pix',
  cartao_id   INT REFERENCES cartoes(id) ON DELETE SET NULL,
  automatico  BOOLEAN NOT NULL DEFAULT TRUE,
  ativo       BOOLEAN NOT NULL DEFAULT TRUE,
  inicio      DATE NOT NULL DEFAULT CURRENT_DATE,
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE gastos ADD COLUMN IF NOT EXISTS conta_fixa_id INT REFERENCES contas_fixas(id) ON DELETE SET NULL;
ALTER TABLE gastos ADD COLUMN IF NOT EXISTS conta_fixa_mes TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS gastos_conta_fixa_mes_idx ON gastos (conta_fixa_id, conta_fixa_mes) WHERE conta_fixa_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS limites_categoria (
  usuario_id  INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  categoria   TEXT NOT NULL,
  valor       NUMERIC(12,2) NOT NULL CHECK (valor > 0),
  PRIMARY KEY (usuario_id, categoria)
);
CREATE TABLE IF NOT EXISTS app_config (
  chave  TEXT PRIMARY KEY,
  valor  TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS push_inscricoes (
  id          SERIAL PRIMARY KEY,
  usuario_id  INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  endpoint    TEXT NOT NULL UNIQUE,
  p256dh      TEXT NOT NULL,
  auth        TEXT NOT NULL,
  aparelho    TEXT,
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS notificacoes_enviadas (
  usuario_id  INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  chave       TEXT NOT NULL,
  enviado_em  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (usuario_id, chave)
);
ALTER TABLE gastos ADD COLUMN IF NOT EXISTS automatico BOOLEAN NOT NULL DEFAULT FALSE;
CREATE TABLE IF NOT EXISTS integracao_tokens (
  usuario_id  INT PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL UNIQUE,
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  usado_em    TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS pluggy_itens (
  id                SERIAL PRIMARY KEY,
  usuario_id        INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  item_id           TEXT NOT NULL UNIQUE,
  banco             TEXT,
  status            TEXT,
  atualizado_banco  TIMESTAMPTZ,
  consentimento_ate TIMESTAMPTZ,
  ultima_sync       TIMESTAMPTZ,
  erro              TEXT,
  criado_em         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS pluggy_contas (
  id            SERIAL PRIMARY KEY,
  usuario_id    INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  item_id       TEXT NOT NULL REFERENCES pluggy_itens(item_id) ON DELETE CASCADE,
  account_id    TEXT NOT NULL UNIQUE,
  nome          TEXT NOT NULL,
  final         TEXT,
  cartao_id     INT REFERENCES cartoes(id) ON DELETE SET NULL,
  limite        NUMERIC(12,2),
  disponivel    NUMERIC(12,2),
  usado         NUMERIC(12,2),
  vencimento    DATE,
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE gastos ADD COLUMN IF NOT EXISTS pluggy_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS gastos_pluggy_id ON gastos (usuario_id, pluggy_id) WHERE pluggy_id IS NOT NULL;
`;

/**
 * Cria as tabelas e migra a versão de um usuário só para contas.
 * Os dados que existiam antes das contas vão para o dono (APP_USER / APP_PASSWORD).
 */
async function migrar() {
  const cli = await getPool().connect();
  try {
    await cli.query("BEGIN");
    await cli.query("SELECT pg_advisory_xact_lock(727274)");
    await cli.query(SCHEMA);
    await cli.query(MIGRACAO_USUARIOS);
    const { rows } = await cli.query<{ n: number }>("SELECT COUNT(*)::int AS n FROM usuarios");
    if (rows[0].n === 0 && process.env.APP_PASSWORD) {
      const { hashSenha } = await import("@/lib/senha");
      const login = process.env.APP_OWNER_EMAIL || process.env.APP_USER || "admin";
      await cli.query(
        `INSERT INTO usuarios (email, nome, senha_hash, modulos, admin)
VALUES ($1, $2, $3, 'ambos', TRUE)`,
        [login, process.env.APP_USER ?? null, await hashSenha(process.env.APP_PASSWORD)],
      );
    }
    const dono = await cli.query<{ id: number }>("SELECT id FROM usuarios WHERE admin ORDER BY id LIMIT 1");
    if (dono.rows[0]) {
      for (const t of TABELAS_DO_USUARIO) {
        await cli.query(`UPDATE ${t} SET usuario_id = $1 WHERE usuario_id IS NULL`, [dono.rows[0].id]);
      }
    }
    await cli.query("COMMIT");
  } catch (e) {
    await cli.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    cli.release();
  }
}

function ensureSchema(): Promise<void> {
  if (!global.__schema) {
    global.__schema = migrar()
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
  equipamento: string | null;
  recibo_numero: number | null;
  status: string;
  acompanhamento: string | null;
  telefone: string | null;
  cpf: string | null;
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
       equipamento,
       recibo_numero,
       status,
       acompanhamento,
       telefone,
       cpf,
       (valor_peca + valor_servico)::float8           AS total,
       (custo_peca + outros_custos)::float8           AS custo_total,
       (valor_peca + valor_servico - custo_peca - outros_custos)::float8 AS lucro
FROM servicos
WHERE usuario_id = $1`;
