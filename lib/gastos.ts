import { sql } from "@/lib/db";
import { competenciaAtual, datasFatura, somaMes } from "@/lib/fatura";
import { hoje } from "@/lib/format";
import { totais } from "@/lib/relatorio";

/**
 * Todas as consultas daqui recebem o id do usuário como $1 (o CTE filtra por ele).
 * Cada gasto vira uma linha por parcela. data_ref é a data da compra + i meses
 * (é o que conta no mês do painel); competencia é o mês da fatura do cartão.
 */
export type Origem = "pessoal" | "empresa";

export const PARCELAS_CTE = `
lancs AS (
  SELECT 'pessoal' AS origem, id, data, descricao, categoria, valor, forma_pagamento, cartao_id, parcelas, automatico
  FROM gastos
  WHERE usuario_id = $1
  UNION ALL
  SELECT 'empresa' AS origem, id, data, descricao, categoria, valor, forma_pagamento, cartao_id, parcelas, FALSE AS automatico
  FROM suprimentos
  WHERE usuario_id = $1
),
parcelas AS (
  SELECT g.origem,
         g.id,
         g.descricao,
         g.categoria,
         g.forma_pagamento,
         g.cartao_id,
         c.nome                                                       AS cartao,
         g.parcelas,
         g.automatico,
         s.i + 1                                                      AS parcela,
         TO_CHAR(g.data, 'YYYY-MM-DD')                                AS data_compra,
         (g.data + MAKE_INTERVAL(months => s.i))::date                AS data_ref,
         CASE
           WHEN s.i = g.parcelas - 1 THEN g.valor - ROUND(g.valor / g.parcelas, 2) * (g.parcelas - 1)
           ELSE ROUND(g.valor / g.parcelas, 2)
         END::float8                                                  AS valor,
         g.valor::float8                                              AS valor_total,
         CASE
           WHEN g.forma_pagamento = 'credito' AND c.id IS NOT NULL THEN
             TO_CHAR(DATE_TRUNC('month', g.data) + MAKE_INTERVAL(months => s.i
               + CASE WHEN EXTRACT(DAY FROM g.data) >= LEAST(c.dia_fechamento, EXTRACT(DAY FROM (DATE_TRUNC('month', g.data) + INTERVAL '1 month - 1 day'))) THEN 1 ELSE 0 END
               + CASE WHEN c.dia_vencimento <= c.dia_fechamento THEN 1 ELSE 0 END), 'YYYY-MM')
         END                                                          AS competencia
  FROM lancs g
  LEFT JOIN cartoes c
         ON c.id = g.cartao_id
        AND c.usuario_id = $1
  CROSS JOIN LATERAL GENERATE_SERIES(0, g.parcelas - 1) AS s(i)
)`;

export type Cartao = {
  id: number;
  nome: string;
  dia_fechamento: number;
  dia_vencimento: number;
  limite: number | null;
  ativo: boolean;
};

export type CartaoResumo = Cartao & {
  comp_atual: string;
  fatura_atual: number;
  em_aberto: number;
  fechamento_atual: string;
  vencimento_atual: string;
  /** limite e usado vieram do banco (Open Finance) */
  oficial?: boolean;
};

export async function listarCartoes(uid: number, soAtivos = false): Promise<Cartao[]> {
  return sql<Cartao>(
    `SELECT id,
       nome,
       dia_fechamento,
       dia_vencimento,
       limite::float8 AS limite,
       ativo
FROM cartoes
WHERE usuario_id = $1
${soAtivos ? "  AND ativo\n" : ""}ORDER BY ativo DESC, nome`,
    [uid],
  );
}

/** Cartões com o total da fatura aberta hoje e o total ainda não pago (limite usado). */
export async function cartoesComFatura(uid: number, soAtivos = true): Promise<CartaoResumo[]> {
  const cartoes = await listarCartoes(uid, soAtivos);
  if (!cartoes.length) return [];
  const linhas = await sql<{ cartao_id: number; competencia: string; total: number; paga: boolean }>(
    `WITH ${PARCELAS_CTE}
SELECT p.cartao_id,
       p.competencia,
       SUM(p.valor)::float8   AS total,
       (fp.cartao_id IS NOT NULL) AS paga
FROM parcelas p
LEFT JOIN faturas_pagas fp
       ON fp.cartao_id = p.cartao_id
      AND TO_CHAR(fp.competencia, 'YYYY-MM') = p.competencia
WHERE p.competencia IS NOT NULL
GROUP BY p.cartao_id, p.competencia, fp.cartao_id`,
    [uid],
  );
  const h = hoje();
  // cartão ligado ao Open Finance: limite e usado de verdade, do banco
  const doBanco = await sql<{ cartao_id: number; limite: number | null; usado: number | null }>(
    `SELECT cartao_id,
       limite::float8 AS limite,
       usado::float8  AS usado
FROM pluggy_contas
WHERE usuario_id = $1
  AND cartao_id IS NOT NULL`,
    [uid],
  );
  return cartoes.map((c) => {
    const oficial = doBanco.find((b) => b.cartao_id === c.id && b.usado != null);
    const comp = competenciaAtual(h, c.dia_fechamento, c.dia_vencimento);
    const minhas = linhas.filter((l) => l.cartao_id === c.id);
    const datas = datasFatura(comp, c.dia_fechamento, c.dia_vencimento);
    return {
      ...c,
      comp_atual: comp,
      fatura_atual: minhas.find((l) => l.competencia === comp)?.total ?? 0,
      em_aberto: oficial ? Number(oficial.usado) : minhas.filter((l) => !l.paga).reduce((a, l) => a + l.total, 0),
      limite: oficial?.limite != null ? Number(oficial.limite) : c.limite,
      oficial: Boolean(oficial),
      fechamento_atual: datas.fechamento,
      vencimento_atual: datas.vencimento,
    };
  });
}

export type Fatura = {
  competencia: string;
  total: number;
  qtd: number;
  paga: boolean;
  pago_em: string | null;
  fechamento: string;
  vencimento: string;
  status: "aberta" | "fechada" | "vencida" | "paga" | "futura";
};

export async function faturasDoCartao(uid: number, c: Cartao): Promise<Fatura[]> {
  const linhas = await sql<{ competencia: string; total: number; qtd: number; pago_em: string | null }>(
    `WITH ${PARCELAS_CTE}
SELECT p.competencia,
       SUM(p.valor)::float8                AS total,
       COUNT(*)::int                       AS qtd,
       TO_CHAR(fp.pago_em, 'YYYY-MM-DD')   AS pago_em
FROM parcelas p
LEFT JOIN faturas_pagas fp
       ON fp.cartao_id = p.cartao_id
      AND TO_CHAR(fp.competencia, 'YYYY-MM') = p.competencia
WHERE p.cartao_id = $2
  AND p.competencia IS NOT NULL
GROUP BY p.competencia, fp.pago_em
ORDER BY p.competencia DESC`,
    [uid, c.id],
  );
  const h = hoje();
  const atual = competenciaAtual(h, c.dia_fechamento, c.dia_vencimento);
  // garante que a fatura aberta apareça mesmo vazia
  if (!linhas.some((l) => l.competencia === atual)) linhas.push({ competencia: atual, total: 0, qtd: 0, pago_em: null });
  linhas.sort((a, b) => b.competencia.localeCompare(a.competencia));
  return linhas.map((l) => {
    const d = datasFatura(l.competencia, c.dia_fechamento, c.dia_vencimento);
    let status: Fatura["status"];
    if (l.pago_em) status = "paga";
    else if (l.competencia > atual) status = "futura";
    else if (l.competencia === atual) status = "aberta";
    else if (h > d.vencimento) status = "vencida";
    else status = "fechada";
    return { ...l, ...d, paga: !!l.pago_em, status };
  });
}

export type Lancamento = {
  origem: Origem;
  id: number;
  descricao: string;
  categoria: string;
  forma_pagamento: string;
  cartao_id: number | null;
  cartao: string | null;
  parcelas: number;
  parcela: number;
  automatico: boolean;
  data_compra: string;
  data_ref: string;
  valor: number;
  valor_total: number;
  competencia: string | null;
};

export async function lancamentos(uid: number, filtro: { de?: string; ate?: string; competencia?: string; cartaoId?: number; origem?: Origem }) {
  const cond: string[] = [];
  const params: unknown[] = [uid];
  if (filtro.origem) { params.push(filtro.origem); cond.push(`origem = $${params.length}`); }
  if (filtro.de) { params.push(filtro.de); cond.push(`data_ref >= $${params.length}`); }
  if (filtro.ate) { params.push(filtro.ate); cond.push(`data_ref <= $${params.length}`); }
  if (filtro.competencia) { params.push(filtro.competencia); cond.push(`competencia = $${params.length}`); }
  if (filtro.cartaoId) { params.push(filtro.cartaoId); cond.push(`cartao_id = $${params.length}`); }
  return sql<Lancamento>(
    `WITH ${PARCELAS_CTE}
SELECT origem,
       id,
       descricao,
       categoria,
       forma_pagamento,
       cartao_id,
       cartao,
       parcelas,
       parcela,
       automatico,
       data_compra,
       TO_CHAR(data_ref, 'YYYY-MM-DD') AS data_ref,
       valor,
       valor_total,
       competencia
FROM parcelas
${cond.length ? `WHERE ${cond.join("\n  AND ")}\n` : ""}ORDER BY data_ref DESC, id DESC`,
    params,
  );
}

/** Intervalo de datas de um mês "YYYY-MM". */
export function limitesMes(ym: string) {
  const [a, m] = ym.split("-").map(Number);
  const fim = new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
  return { de: `${ym}-01`, ate: fim, dias: Number(fim.slice(8)) };
}

/** Totais por mês (data_ref) dos últimos n meses até `ym`. */
export async function historico(uid: number, ym: string, n = 6, origem: Origem = "pessoal") {
  const inicio = somaMes(ym, -(n - 1));
  const { ate } = limitesMes(ym);
  const linhas = await sql<{ mes: string; total: number }>(
    `WITH ${PARCELAS_CTE}
SELECT TO_CHAR(data_ref, 'YYYY-MM') AS mes,
       SUM(valor)::float8             AS total
FROM parcelas
WHERE data_ref BETWEEN $2 AND $3
  AND origem = $4
GROUP BY 1`,
    [uid, `${inicio}-01`, ate, origem],
  );
  return Array.from({ length: n }, (_, i) => {
    const mes = somaMes(inicio, i);
    return { mes, total: linhas.find((l) => l.mes === mes)?.total ?? 0 };
  });
}

export function mesValido(m?: string): string {
  return m && /^\d{4}-\d{2}$/.test(m) ? m : hoje().slice(0, 7);
}

export async function sugestoesGasto(uid: number, origem: Origem = "pessoal") {
  const t = origem === "empresa" ? "suprimentos" : "gastos";
  const [cats, descs, forma, fornecedores] = await Promise.all([
    sql<{ v: string }>(`SELECT categoria AS v\nFROM ${t}\nWHERE usuario_id = $1\nGROUP BY categoria\nORDER BY COUNT(*) DESC`, [uid]),
    sql<{ v: string }>(`SELECT MIN(descricao) AS v\nFROM ${t}\nWHERE usuario_id = $1\nGROUP BY LOWER(TRIM(descricao))\nORDER BY COUNT(*) DESC\nLIMIT 150`, [uid]),
    sql<{ v: string }>(`SELECT forma_pagamento AS v\nFROM ${t}\nWHERE usuario_id = $1\nGROUP BY forma_pagamento\nORDER BY COUNT(*) DESC\nLIMIT 1`, [uid]),
    origem === "empresa"
      ? sql<{ v: string }>(`SELECT MIN(fornecedor) AS v\nFROM suprimentos\nWHERE usuario_id = $1\n  AND fornecedor IS NOT NULL\nGROUP BY LOWER(TRIM(fornecedor))\nORDER BY COUNT(*) DESC\nLIMIT 100`, [uid])
      : Promise.resolve([]),
  ]);
  return {
    categoriasUsadas: cats.map((c) => c.v),
    descricoes: descs.map((d) => d.v),
    formaPadrao: forma[0]?.v ?? "pix",
    fornecedores: fornecedores.map((f) => f.v),
  };
}

/** Despesas da empresa (suprimentos) no período, parcela por mês. */
export async function despesasEmpresa(uid: number, de: string, ate: string): Promise<number> {
  const [r] = await sql<{ total: number }>(
    `WITH ${PARCELAS_CTE}
SELECT COALESCE(SUM(valor), 0)::float8 AS total
FROM parcelas
WHERE origem = 'empresa'
  AND data_ref BETWEEN $2 AND $3`,
    [uid, de, ate],
  );
  return r.total;
}

/** Lucro dos serviços menos suprimentos da empresa. */
export async function lucroReal(uid: number, de: string, ate: string) {
  const [t, despesas] = await Promise.all([totais(uid, de, ate), despesasEmpresa(uid, de, ate)]);
  return { servicos: t.lucro, despesas, real: t.lucro - despesas };
}
