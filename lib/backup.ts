import { sql } from "@/lib/db";
import type { Usuario } from "@/lib/auth";
import { usaPessoal, usaProfissional } from "@/lib/jwt";

type Tipo = "data" | "moeda" | "texto" | "num" | "simnao" | "pct";
export type Aba = { nome: string; colunas: { titulo: string; campo: string; tipo: Tipo; largura?: number }[]; linhas: Record<string, unknown>[] };

const t = (titulo: string, campo: string, tipo: Tipo = "texto", largura?: number) => ({ titulo, campo, tipo, largura });

/** Cada aba do backup: a consulta e as colunas. Para incluir uma tabela nova, é só acrescentar aqui. */
const ABAS: { nome: string; modulo: "pessoal" | "profissional" | null; sql: string; colunas: Aba["colunas"] }[] = [
  {
    nome: "Serviços",
    modulo: "profissional",
    sql: `SELECT data, cliente, cpf, telefone, equipamento, status, descricao, peca, custo_peca, acrescimo_pct, valor_peca, valor_servico, outros_custos,
       valor_peca + valor_servico AS total, valor_peca + valor_servico - custo_peca - outros_custos AS lucro, pago, recibo_numero, observacao
FROM servicos
WHERE usuario_id = $1
ORDER BY data, id`,
    colunas: [t("Data", "data", "data"), t("Cliente", "cliente", "texto", 24), t("CPF", "cpf", "texto", 16), t("WhatsApp", "telefone", "texto", 16), t("Equipamento", "equipamento", "texto", 22), t("Situação", "status", "texto", 12), t("Serviço", "descricao", "texto", 32), t("Peça", "peca", "texto", 22), t("Custo da peça", "custo_peca", "moeda"), t("Acréscimo %", "acrescimo_pct", "pct"), t("Peça ao cliente", "valor_peca", "moeda"), t("Mão de obra", "valor_servico", "moeda"), t("Outros gastos", "outros_custos", "moeda"), t("Total", "total", "moeda"), t("Lucro", "lucro", "moeda"), t("Pago", "pago", "simnao"), t("Recibo Nº", "recibo_numero", "num"), t("Observação", "observacao", "texto", 30)],
  },
  {
    nome: "Suprimentos",
    modulo: "profissional",
    sql: `SELECT s.data, s.descricao, s.categoria, s.fornecedor, s.quantidade, s.valor, s.forma_pagamento, c.nome AS cartao, s.parcelas, s.observacao
FROM suprimentos AS s
LEFT JOIN cartoes AS c
       ON c.id = s.cartao_id
WHERE s.usuario_id = $1
ORDER BY s.data, s.id`,
    colunas: [t("Data", "data", "data"), t("Descrição", "descricao", "texto", 30), t("Categoria", "categoria", "texto", 18), t("Fornecedor", "fornecedor", "texto", 20), t("Qtd", "quantidade", "num"), t("Valor", "valor", "moeda"), t("Pagamento", "forma_pagamento"), t("Cartão", "cartao"), t("Parcelas", "parcelas", "num"), t("Observação", "observacao", "texto", 30)],
  },
  {
    nome: "Gastos pessoais",
    modulo: "pessoal",
    sql: `SELECT g.data, g.descricao, g.categoria, g.valor, g.forma_pagamento, c.nome AS cartao, g.parcelas, g.automatico, g.observacao
FROM gastos AS g
LEFT JOIN cartoes AS c
       ON c.id = g.cartao_id
WHERE g.usuario_id = $1
ORDER BY g.data, g.id`,
    colunas: [t("Data", "data", "data"), t("Descrição", "descricao", "texto", 30), t("Categoria", "categoria", "texto", 18), t("Valor", "valor", "moeda"), t("Pagamento", "forma_pagamento"), t("Cartão", "cartao"), t("Parcelas", "parcelas", "num"), t("Automático", "automatico", "simnao"), t("Observação", "observacao", "texto", 30)],
  },
  {
    nome: "Entradas",
    modulo: "pessoal",
    sql: `SELECT data, descricao, categoria, valor, observacao
FROM entradas
WHERE usuario_id = $1
ORDER BY data, id`,
    colunas: [t("Data", "data", "data"), t("Descrição", "descricao", "texto", 30), t("Categoria", "categoria", "texto", 18), t("Valor", "valor", "moeda"), t("Observação", "observacao", "texto", 30)],
  },
  {
    nome: "Reserva",
    modulo: "pessoal",
    sql: `SELECT data, tipo, valor, observacao
FROM reserva_movimentos
WHERE usuario_id = $1
ORDER BY data, id`,
    colunas: [t("Data", "data", "data"), t("Tipo", "tipo"), t("Valor", "valor", "moeda"), t("Observação", "observacao", "texto", 30)],
  },
  {
    nome: "Orçamentos",
    modulo: "profissional",
    sql: `SELECT numero, data, cliente, equipamento, descricao, peca, custo_peca, valor_peca, valor_servico, valor_peca + valor_servico AS total, validade_dias, situacao, servico_id, observacao
FROM orcamentos
WHERE usuario_id = $1
ORDER BY numero`,
    colunas: [t("Nº", "numero", "num"), t("Data", "data", "data"), t("Cliente", "cliente", "texto", 24), t("Equipamento", "equipamento", "texto", 22), t("Serviço", "descricao", "texto", 30), t("Peça", "peca", "texto", 20), t("Custo da peça", "custo_peca", "moeda"), t("Peça ao cliente", "valor_peca", "moeda"), t("Mão de obra", "valor_servico", "moeda"), t("Total", "total", "moeda"), t("Validade (dias)", "validade_dias", "num"), t("Situação", "situacao"), t("Virou o serviço Nº", "servico_id", "num"), t("Observação", "observacao", "texto", 30)],
  },
  {
    nome: "Estoque",
    modulo: "profissional",
    sql: `SELECT nome, quantidade, custo_medio, quantidade * custo_medio AS valor, minimo, ativo
FROM estoque_itens
WHERE usuario_id = $1
ORDER BY nome`,
    colunas: [t("Peça", "nome", "texto", 28), t("Quantidade", "quantidade", "num"), t("Custo médio", "custo_medio", "moeda"), t("Valor em estoque", "valor", "moeda"), t("Avisar com", "minimo", "num"), t("Ativa", "ativo", "simnao")],
  },
  {
    nome: "Contas fixas",
    modulo: "pessoal",
    sql: `SELECT f.descricao, f.categoria, f.valor, f.dia, f.forma, c.nome AS cartao, f.automatico, f.ativo
FROM contas_fixas AS f
LEFT JOIN cartoes AS c
       ON c.id = f.cartao_id
WHERE f.usuario_id = $1
ORDER BY f.dia`,
    colunas: [t("Conta", "descricao", "texto", 24), t("Categoria", "categoria", "texto", 18), t("Valor", "valor", "moeda"), t("Vence dia", "dia", "num"), t("Pagamento", "forma"), t("Cartão", "cartao"), t("Lança sozinha", "automatico", "simnao"), t("Ativa", "ativo", "simnao")],
  },
  {
    nome: "Limites",
    modulo: "pessoal",
    sql: `SELECT categoria, valor
FROM limites_categoria
WHERE usuario_id = $1
ORDER BY categoria`,
    colunas: [t("Categoria", "categoria", "texto", 20), t("Limite por mês", "valor", "moeda")],
  },
  {
    nome: "Cartões",
    modulo: null,
    sql: `SELECT nome, dia_fechamento, dia_vencimento, limite, ativo
FROM cartoes
WHERE usuario_id = $1
ORDER BY id`,
    colunas: [t("Cartão", "nome", "texto", 20), t("Fecha dia", "dia_fechamento", "num"), t("Vence dia", "dia_vencimento", "num"), t("Limite", "limite", "moeda"), t("Ativo", "ativo", "simnao")],
  },
];

export async function abasDoBackup(u: Usuario): Promise<Aba[]> {
  const pes = usaPessoal(u.modulos), pro = usaProfissional(u.modulos);
  const out: Aba[] = [];
  for (const a of ABAS) {
    if ((a.modulo === "pessoal" && !pes) || (a.modulo === "profissional" && !pro)) continue;
    out.push({ nome: a.nome, colunas: a.colunas, linhas: await sql(a.sql, [u.id]) });
  }
  return out;
}
