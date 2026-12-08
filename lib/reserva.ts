/**
 * Estimativa da reserva de emergência atrelada ao CDI.
 *
 * - Capitalização diária só em dias úteis (seg a sex, menos feriados nacionais), base 252.
 * - Fator do dia: 1 + ((1 + CDI)^(1/252) − 1) × percentual do CDI.
 * - Dinheiro aplicado no dia D começa a render em D (rende de D para D+1 útil).
 * - Resgates saem dos aportes mais antigos primeiro (como nos bancos), o que afeta o IR.
 * - IR regressivo por aporte (22,5% até 180 dias ... 15% acima de 720) e IOF nos primeiros 30 dias.
 * É uma estimativa: o valor no banco pode variar alguns centavos (arredondamentos, feriados locais).
 */

export type Movimento = { id?: number; data: string; tipo: "aporte" | "resgate"; valor: number };
export type Taxa = { desde: string; taxa_aa: number };

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const parse = (s: string) => new Date(s + "T00:00:00Z");
export const addDias = (s: string, n: number) => {
  const d = parse(s);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
export const diasEntre = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000);

function pascoa(ano: number): Date {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(ano, mes - 1, dia));
}

const cacheFeriados = new Map<number, Set<string>>();
export function feriadosNacionais(ano: number): Set<string> {
  let f = cacheFeriados.get(ano);
  if (f) return f;
  const p = pascoa(ano);
  const rel = (n: number) => { const d = new Date(p); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
  f = new Set([
    `${ano}-01-01`, rel(-48), rel(-47), rel(-2), `${ano}-04-21`, `${ano}-05-01`, rel(60),
    `${ano}-09-07`, `${ano}-10-12`, `${ano}-11-02`, `${ano}-11-15`, `${ano}-12-25`,
    ...(ano >= 2024 ? [`${ano}-11-20`] : []),
  ]);
  cacheFeriados.set(ano, f);
  return f;
}

export function diaUtil(s: string): boolean {
  const dow = parse(s).getUTCDay();
  return dow !== 0 && dow !== 6 && !feriadosNacionais(Number(s.slice(0, 4))).has(s);
}

export function fatorDia(taxaAA: number, pctCdi: number): number {
  return 1 + (Math.pow(1 + taxaAA / 100, 1 / 252) - 1) * (pctCdi / 100);
}

const IOF = [96, 93, 90, 86, 83, 80, 76, 73, 70, 66, 63, 60, 56, 53, 50, 46, 43, 40, 36, 33, 30, 26, 23, 20, 16, 13, 10, 6, 3];
export const aliquotaIOF = (dias: number) => (dias >= 1 && dias <= 29 ? IOF[dias - 1] / 100 : dias <= 0 ? 1 : 0);
export const aliquotaIR = (dias: number) => (dias <= 180 ? 0.225 : dias <= 360 ? 0.2 : dias <= 720 ? 0.175 : 0.15);

type Lote = { inicio: string; principal: number; bruto: number };

export type Ponto = { data: string; saldo: number; aportado: number; rendimento: number };

export type Resultado = {
  saldoBruto: number;
  aportadoAtual: number; // principal ainda aplicado
  rendimentoBruto: number; // rendimento ainda aplicado
  rendimentoTotal: number; // inclui o que já saiu em resgates
  ir: number;
  iof: number;
  saldoLiquido: number;
  totalAportado: number;
  totalResgatado: number;
  rendimentoPorMes: Map<string, number>;
  serie: Ponto[];
  taxaAtual: number;
  fatorHoje: number;
  lotes: Lote[];
};

export function taxaEm(taxas: Taxa[], dia: string): number {
  let t = taxas[0]?.taxa_aa ?? 0;
  for (const x of taxas) if (x.desde <= dia) t = x.taxa_aa;
  return t;
}

export function calcular(movs: Movimento[], taxas: Taxa[], pctCdi: number, ate: string, isento = false): Resultado {
  const ord = [...movs].sort((a, b) => a.data.localeCompare(b.data) || (a.id ?? 0) - (b.id ?? 0));
  const tx = [...taxas].sort((a, b) => a.desde.localeCompare(b.desde));
  const lotes: Lote[] = [];
  const serie: Ponto[] = [];
  const porMes = new Map<string, number>();
  let totalAportado = 0, totalResgatado = 0, rendTotal = 0;

  if (ord.length) {
    let i = 0;
    for (let d = ord[0].data; d <= ate; d = addDias(d, 1)) {
      while (i < ord.length && ord[i].data === d) {
        const m = ord[i++];
        if (m.tipo === "aporte") {
          lotes.push({ inicio: d, principal: m.valor, bruto: m.valor });
          totalAportado += m.valor;
        } else {
          let falta = m.valor;
          for (const l of lotes) {
            if (falta <= 0) break;
            if (l.bruto <= 0) continue;
            const tira = Math.min(l.bruto, falta);
            l.principal *= 1 - tira / l.bruto;
            l.bruto -= tira;
            falta -= tira;
          }
          totalResgatado += m.valor - Math.max(0, falta);
        }
      }
      let rendDia = 0;
      if (d < ate && diaUtil(d)) {
        const f = fatorDia(taxaEm(tx, d), pctCdi);
        for (const l of lotes) {
          const r = l.bruto * (f - 1);
          l.bruto += r;
          rendDia += r;
        }
        rendTotal += rendDia;
        const mes = d.slice(0, 7);
        porMes.set(mes, (porMes.get(mes) ?? 0) + rendDia);
      }
      const saldo = lotes.reduce((a, l) => a + l.bruto, 0);
      serie.push({ data: d, saldo, aportado: lotes.reduce((a, l) => a + l.principal, 0), rendimento: rendDia });
    }
  }

  let ir = 0, iof = 0;
  for (const l of lotes) {
    const rend = Math.max(0, l.bruto - l.principal);
    const dias = diasEntre(l.inicio, ate);
    const io = isento ? 0 : rend * aliquotaIOF(dias);
    iof += io;
    if (!isento) ir += (rend - io) * aliquotaIR(dias);
  }
  const saldoBruto = lotes.reduce((a, l) => a + l.bruto, 0);
  const aportadoAtual = lotes.reduce((a, l) => a + l.principal, 0);
  const taxaAtual = taxaEm(tx, ate);
  return {
    saldoBruto,
    aportadoAtual,
    rendimentoBruto: saldoBruto - aportadoAtual,
    rendimentoTotal: rendTotal,
    ir,
    iof,
    saldoLiquido: saldoBruto - ir - iof,
    totalAportado,
    totalResgatado,
    rendimentoPorMes: porMes,
    serie,
    taxaAtual,
    fatorHoje: fatorDia(taxaAtual, pctCdi),
    lotes,
  };
}

/** Projeção mês a mês com a taxa atual (21 dias úteis por mês) e aporte mensal opcional. */
export function projetar(saldo: number, taxaAA: number, pctCdi: number, meses: number, aporteMensal = 0) {
  const fMes = Math.pow(fatorDia(taxaAA, pctCdi), 21);
  const out: { mes: number; saldo: number; aportado: number }[] = [];
  let s = saldo, ap = 0;
  for (let m = 1; m <= meses; m++) {
    s = s * fMes + aporteMensal;
    ap += aporteMensal;
    out.push({ mes: m, saldo: s, aportado: ap });
  }
  return out;
}

/** Taxa efetiva ao ano do investimento (ex.: 120% de 13,65% ≈ 16,5% a.a.). */
export const taxaEfetivaAA = (taxaAA: number, pctCdi: number) => (Math.pow(fatorDia(taxaAA, pctCdi), 252) - 1) * 100;
