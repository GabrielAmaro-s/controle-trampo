import { sql } from "@/lib/db";
import { hoje, diffDias } from "@/lib/format";

export type ContaFixa = {
  id: number;
  descricao: string;
  categoria: string;
  valor: number;
  dia: number;
  forma: string;
  cartao_id: number | null;
  cartao: string | null;
  automatico: boolean;
  ativo: boolean;
  inicio: string;
};

const pad = (n: number) => String(n).padStart(2, "0");
const ultimoDia = (ano: number, mes: number) => new Date(Date.UTC(ano, mes, 0)).getUTCDate();
/** Vencimento da conta num mês (dia 31 em fevereiro vira 28/29). */
export const vencimento = (mes: string, dia: number) => {
  const [a, m] = mes.split("-").map(Number);
  return `${mes}-${pad(Math.min(dia, ultimoDia(a, m)))}`;
};
const somaMes = (mes: string, n: number) => {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
};

export const listarContas = (uid: number, todas = false) =>
  sql<ContaFixa>(
    `SELECT f.id,
       f.descricao,
       f.categoria,
       f.valor::float8              AS valor,
       f.dia,
       f.forma,
       f.cartao_id,
       c.nome                       AS cartao,
       f.automatico,
       f.ativo,
       TO_CHAR(f.inicio, 'YYYY-MM-DD') AS inicio
FROM contas_fixas AS f
LEFT JOIN cartoes AS c
       ON c.id = f.cartao_id
WHERE f.usuario_id = $1${todas ? "" : "\n  AND f.ativo"}
ORDER BY f.dia,
         f.descricao`,
    [uid],
  );

async function lancar(uid: number, c: ContaFixa, mes: string, valor = c.valor, data = vencimento(mes, c.dia)) {
  await sql(
    `INSERT INTO gastos (data, descricao, categoria, valor, forma_pagamento, cartao_id, parcelas, observacao, usuario_id, conta_fixa_id, conta_fixa_mes)
VALUES ($1, $2, $3, $4, $5, $6, 1, 'Conta fixa', $7, $8, $9)
ON CONFLICT DO NOTHING`,
    [data, c.descricao, c.categoria, valor, c.cartao_id ? "credito" : c.forma, c.cartao_id, uid, c.id, mes],
  );
}

/** Lança sozinho as contas automáticas que já venceram (este mês e os 2 anteriores, se o app ficou fechado). */
export async function gerarContasVencidas(uid: number) {
  const h = hoje();
  const contas = (await listarContas(uid)).filter((c) => c.automatico);
  if (!contas.length) return;
  const feitos = await sql<{ id: number; mes: string }>(
    `SELECT conta_fixa_id AS id,
       conta_fixa_mes AS mes
FROM gastos
WHERE usuario_id = $1
  AND conta_fixa_id IS NOT NULL
  AND conta_fixa_mes >= $2`,
    [uid, somaMes(h.slice(0, 7), -2)],
  );
  const ja = new Set(feitos.map((f) => `${f.id}:${f.mes}`));
  for (const c of contas)
    for (let i = -2; i <= 0; i++) {
      const mes = somaMes(h.slice(0, 7), i);
      const venc = vencimento(mes, c.dia);
      if (venc <= h && venc >= c.inicio && !ja.has(`${c.id}:${mes}`)) await lancar(uid, c, mes);
    }
}

export type Pendencia = { conta: ContaFixa; mes: string; vencimento: string; dias: number; lancada: boolean };

/** Situação das contas no mês corrente: o que vence nos próximos dias e o que venceu sem ser lançado. */
export async function situacaoContas(uid: number): Promise<Pendencia[]> {
  const h = hoje();
  const mes = h.slice(0, 7);
  const contas = await listarContas(uid);
  const feitos = await sql<{ id: number; mes: string }>(
    `SELECT conta_fixa_id AS id,
       conta_fixa_mes AS mes
FROM gastos
WHERE usuario_id = $1
  AND conta_fixa_mes IN ($2, $3)`,
    [uid, mes, somaMes(mes, 1)],
  );
  const ja = new Set(feitos.map((f) => `${f.id}:${f.mes}`));
  const out: Pendencia[] = [];
  for (const c of contas)
    for (const m of [mes, somaMes(mes, 1)]) {
      const v = vencimento(m, c.dia);
      if (v < c.inicio) continue;
      const dias = diffDias(h, v);
      const lancada = ja.has(`${c.id}:${m}`);
      if ((m === mes && !lancada) || (dias >= 0 && dias <= 7)) out.push({ conta: c, mes: m, vencimento: v, dias, lancada });
    }
  return out.sort((a, b) => a.vencimento.localeCompare(b.vencimento));
}

export async function pagarConta(uid: number, contaId: number, mes: string, valor?: number) {
  const [c] = (await listarContas(uid, true)).filter((x) => x.id === contaId);
  if (!c) return;
  // pagou antes do vencimento: entra com a data de hoje
  const venc = vencimento(mes, c.dia);
  await lancar(uid, c, mes, valor && valor > 0 ? valor : c.valor, venc > hoje() ? hoje() : venc);
}
