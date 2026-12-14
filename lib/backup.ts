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
    sql: `SELECT data, cliente, equipamento, descricao, peca, custo_peca, acrescimo_pct, valor_peca, valor_servico, outros_custos,
       valor_peca + valor_servico AS total, valor_peca + valor_servico - custo_peca - outros_custos AS lucro, pago, recibo_numero, observacao
FROM servicos
WHERE usuario_id = $1
ORDER BY data, id`,
    colunas: [t("Data", "data", "data"), t("Cliente", "cliente", "texto", 24), t("Equipamento", "equipamento", "texto", 22), t("Serviço", "descricao", "texto", 32), t("Peça", "peca", "texto", 22), t("Custo da peça", "custo_peca", "moeda"), t("Acréscimo %", "acrescimo_pct", "pct"), t("Peça ao cliente", "valor_peca", "moeda"), t("Mão de obra", "valor_servico", "moeda"), t("Outros gastos", "outros_custos", "moeda"), t("Total", "total", "moeda"), t("Lucro", "lucro", "moeda"), t("Pago", "pago", "simnao"), t("Recibo Nº", "recibo_numero", "num"), t("Observação", "observacao", "texto", 30)],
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
