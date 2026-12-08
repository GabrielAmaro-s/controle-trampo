import { sql } from "@/lib/db";
import { addDias, diffDias, hoje, MESES, MESES_LONGOS, dataBR } from "@/lib/format";

export type Totais = {
  qtd: number;
  faturamento: number;
  mao_obra: number;
  pecas_venda: number;
  pecas_custo: number;
  outros: number;
  lucro: number;
  a_receber: number;
  qtd_a_receber: number;
  prejuizos: number;
};

export async function totais(uid: number, de: string, ate: string): Promise<Totais> {
  const [r] = await sql<Totais>(
    `SELECT COUNT(*)::int                                                                   AS qtd,
       COALESCE(SUM(valor_peca + valor_servico), 0)::float8                                 AS faturamento,
       COALESCE(SUM(valor_servico), 0)::float8                                              AS mao_obra,
       COALESCE(SUM(valor_peca), 0)::float8                                                 AS pecas_venda,
       COALESCE(SUM(custo_peca), 0)::float8                                                 AS pecas_custo,
       COALESCE(SUM(outros_custos), 0)::float8                                              AS outros,
       COALESCE(SUM(valor_peca + valor_servico - custo_peca - outros_custos), 0)::float8    AS lucro,
       COALESCE(SUM(valor_peca + valor_servico) FILTER (WHERE NOT pago), 0)::float8         AS a_receber,
       COUNT(*) FILTER (WHERE NOT pago)::int                                                AS qtd_a_receber,
       COUNT(*) FILTER (WHERE valor_peca + valor_servico - custo_peca - outros_custos < 0)::int AS prejuizos
FROM servicos
WHERE usuario_id = $3
  AND data BETWEEN $1 AND $2`,
    [de, ate, uid],
  );
  return r;
}

export type Ponto = { chave: string; rotulo: string; faturamento: number; lucro: number; custo: number; qtd: number };

/** Série temporal: por dia até 45 dias, por semana até ~6 meses, depois por mês. */
export async function serie(uid: number, de: string, ateInformado: string): Promise<{ pontos: Ponto[]; unidade: "dia" | "semana" | "mês" }> {
  const h = hoje();
  const ate = ateInformado > h && de <= h ? h : ateInformado;
  const dias = diffDias(de, ate) + 1;
  const unidade = dias <= 45 ? "dia" : dias <= 190 ? "semana" : "mês";
  const trunc = unidade === "dia" ? "day" : unidade === "semana" ? "week" : "month";
  const passo = unidade === "dia" ? "1 day" : unidade === "semana" ? "1 week" : "1 month";

  const linhas = await sql<{ chave: string; faturamento: number; lucro: number; custo: number; qtd: number }>(
    `WITH periodos AS (
  SELECT generate_series(DATE_TRUNC('${trunc}', $1::date), DATE_TRUNC('${trunc}', $2::date), INTERVAL '${passo}')::date AS inicio
)
SELECT TO_CHAR(p.inicio, 'YYYY-MM-DD')                                                    AS chave,
       COALESCE(SUM(s.valor_peca + s.valor_servico), 0)::float8                           AS faturamento,
       COALESCE(SUM(s.valor_peca + s.valor_servico - s.custo_peca - s.outros_custos), 0)::float8 AS lucro,
       COALESCE(SUM(s.custo_peca + s.outros_custos), 0)::float8                           AS custo,
       COUNT(s.id)::int                                                                   AS qtd
FROM periodos p
LEFT JOIN servicos s
       ON DATE_TRUNC('${trunc}', s.data)::date = p.inicio
      AND s.data BETWEEN $1 AND $2
      AND s.usuario_id = $3
GROUP BY p.inicio
ORDER BY p.inicio`,
    [de, ate, uid],
  );

  const pontos = linhas.map((l) => {
    const [a, m, d] = l.chave.split("-");
    const rotulo =
      unidade !== "mês" ? `${d}/${m}` : `${MESES[Number(m) - 1]}/${a.slice(2)}`;
    return { ...l, rotulo };
  });
  return { pontos, unidade };
}

export async function topClientes(uid: number, de: string, ate: string, limite = 8) {
  return sql<{ cliente: string; qtd: number; faturamento: number; lucro: number }>(
    `SELECT cliente,
       COUNT(*)::int                                                         AS qtd,
       SUM(valor_peca + valor_servico)::float8                               AS faturamento,
       SUM(valor_peca + valor_servico - custo_peca - outros_custos)::float8  AS lucro
FROM servicos
WHERE usuario_id = $4
  AND data BETWEEN $1 AND $2
GROUP BY cliente
ORDER BY faturamento DESC
LIMIT $3`,
    [de, ate, limite, uid],
  );
}

export async function topServicos(uid: number, de: string, ate: string, limite = 8) {
  return sql<{ descricao: string; qtd: number; faturamento: number; lucro: number; ticket: number }>(
    `SELECT MIN(descricao)                                                       AS descricao,
       COUNT(*)::int                                                         AS qtd,
       SUM(valor_peca + valor_servico)::float8                               AS faturamento,
       SUM(valor_peca + valor_servico - custo_peca - outros_custos)::float8  AS lucro,
       AVG(valor_peca + valor_servico)::float8                               AS ticket
FROM servicos
WHERE usuario_id = $4
  AND data BETWEEN $1 AND $2
GROUP BY LOWER(TRIM(descricao))
ORDER BY lucro DESC
LIMIT $3`,
    [de, ate, limite, uid],
  );
}

export type Periodo = { de: string; ate: string; titulo: string; chave: string };

function inicioSemana(iso: string): string {
  const dow = new Date(iso + "T12:00:00Z").getUTCDay(); // 0 = domingo
  return addDias(iso, -((dow + 6) % 7)); // segunda-feira
}
function fimMes(ano: number, mes: number): string {
  return new Date(Date.UTC(ano, mes, 0)).toISOString().slice(0, 10);
}

export function resolverPeriodo(p: { periodo?: string; de?: string; ate?: string }): Periodo {
  const h = hoje();
  const [ano, mes] = h.split("-").map(Number);
  const iso = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined);

  if (iso(p.de) && iso(p.ate)) {
    const [de, ate] = [p.de!, p.ate!].sort();
    return { de, ate, chave: "personalizado", titulo: `${dataBR(de)} a ${dataBR(ate)}` };
  }
  switch (p.periodo) {
    case "semana": {
      const de = inicioSemana(h);
      return { de, ate: addDias(de, 6), chave: "semana", titulo: "Esta semana" };
    }
    case "semana-passada": {
      const de = addDias(inicioSemana(h), -7);
      return { de, ate: addDias(de, 6), chave: "semana-passada", titulo: "Semana passada" };
    }
    case "mes-passado": {
      const a = mes === 1 ? ano - 1 : ano;
      const m = mes === 1 ? 12 : mes - 1;
      return { de: `${a}-${String(m).padStart(2, "0")}-01`, ate: fimMes(a, m), chave: "mes-passado", titulo: `${MESES_LONGOS[m - 1]} de ${a}` };
    }
    case "90d":
      return { de: addDias(h, -89), ate: h, chave: "90d", titulo: "Últimos 90 dias" };
    case "ano":
      return { de: `${ano}-01-01`, ate: `${ano}-12-31`, chave: "ano", titulo: `Ano de ${ano}` };
    case "tudo":
      return { de: "2000-01-01", ate: h, chave: "tudo", titulo: "Todo o período" };
    default:
      return { de: `${ano}-${String(mes).padStart(2, "0")}-01`, ate: fimMes(ano, mes), chave: "mes", titulo: `${MESES_LONGOS[mes - 1]} de ${ano}` };
  }
}

/**
 * Período anterior para comparar. Se o período atual ainda está em andamento,
 * compara só a mesma quantidade de dias decorridos (ex.: 1 a 3 de dez vs 1 a 3 de nov).
 */
export function periodoAnterior(p: Periodo): { de: string; ate: string } {
  let base: { de: string; ate: string };
  if (p.chave === "mes" || p.chave === "mes-passado") {
    const [a, m] = p.de.split("-").map(Number);
    const pa = m === 1 ? a - 1 : a;
    const pm = m === 1 ? 12 : m - 1;
    base = { de: `${pa}-${String(pm).padStart(2, "0")}-01`, ate: fimMes(pa, pm) };
  } else if (p.chave === "ano") {
    const a = Number(p.de.slice(0, 4)) - 1;
    base = { de: `${a}-01-01`, ate: `${a}-12-31` };
  } else {
    const n = diffDias(p.de, p.ate) + 1;
    base = { de: addDias(p.de, -n), ate: addDias(p.de, -1) };
  }
  const h = hoje();
  if (p.ate > h && p.de <= h) {
    const corte = addDias(base.de, diffDias(p.de, h));
    if (corte < base.ate) base.ate = corte;
  }
  return base;
}
