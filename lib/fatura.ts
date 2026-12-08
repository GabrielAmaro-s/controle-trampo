/**
 * Regras de fatura do cartão (puras, usadas no servidor e no navegador).
 *
 * Competência = mês em que a fatura VENCE (ex.: "fatura de janeiro" vence em janeiro).
 * Compra feita no dia do fechamento ou depois vai para a fatura seguinte.
 * Se o vencimento é num dia menor ou igual ao fechamento, a fatura vence no mês seguinte ao fechamento.
 */

export const FORMAS = [
  { id: "pix", nome: "Pix" },
  { id: "debito", nome: "Débito" },
  { id: "credito", nome: "Crédito" },
  { id: "dinheiro", nome: "Dinheiro" },
  { id: "boleto", nome: "Boleto" },
  { id: "outro", nome: "Outro" },
] as const;

export const nomeForma = (id: string) => FORMAS.find((f) => f.id === id)?.nome ?? id;

export const CATEGORIAS = [
  "Alimentação",
  "Mercado",
  "Transporte",
  "Moradia",
  "Contas da casa",
  "Saúde",
  "Lazer",
  "Compras",
  "Assinaturas",
  "Educação",
  "Trabalho",
  "Outros",
];

export const CATEGORIAS_EMPRESA = [
  "Ferramentas",
  "Material de consumo",
  "Peças para estoque",
  "Equipamentos",
  "Software e licenças",
  "Internet e telefone",
  "Transporte",
  "Marketing",
  "Espaço e aluguel",
  "Impostos e taxas",
  "Outros",
];

export const CATEGORIAS_ENTRADA = ["Salário", "Extra", "Freela", "Retirada do trampo", "13º e férias", "Reembolso", "Presente", "Outros"];

const ultimoDia = (ano: number, mes1: number) => new Date(Date.UTC(ano, mes1, 0)).getUTCDate();
const pad = (n: number) => String(n).padStart(2, "0");

/** Soma meses a um "YYYY-MM". */
export function somaMes(ym: string, n: number): string {
  const [a, m] = ym.split("-").map(Number);
  const t = a * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`;
}

/** Competência ("YYYY-MM") da parcela i (0 = primeira) de uma compra no crédito. */
export function competencia(dataISO: string, fechamento: number, vencimento: number, i = 0): string {
  const [a, m, d] = dataISO.split("-").map(Number);
  const fechaNoMes = Math.min(fechamento, ultimoDia(a, m));
  let n = i + (d >= fechaNoMes ? 1 : 0) + (vencimento <= fechamento ? 1 : 0);
  return somaMes(`${a}-${pad(m)}`, n);
}

/** Datas de fechamento e vencimento (ISO) de uma competência. */
export function datasFatura(comp: string, fechamento: number, vencimento: number) {
  const [a, m] = comp.split("-").map(Number);
  const venc = `${comp}-${pad(Math.min(vencimento, ultimoDia(a, m)))}`;
  const mesFech = vencimento <= fechamento ? somaMes(comp, -1) : comp;
  const [af, mf] = mesFech.split("-").map(Number);
  const fech = `${mesFech}-${pad(Math.min(fechamento, ultimoDia(af, mf)))}`;
  return { fechamento: fech, vencimento: venc };
}

/** Fatura aberta hoje (a que recebe uma compra feita hoje). */
export const competenciaAtual = (hojeISO: string, f: number, v: number) => competencia(hojeISO, f, v, 0);

/** Valor de cada parcela (última absorve o arredondamento). */
export function valorParcela(total: number, parcelas: number, i: number): number {
  const base = Math.round((total / parcelas) * 100) / 100;
  return i === parcelas - 1 ? Math.round((total - base * (parcelas - 1)) * 100) / 100 : base;
}

const MESES_C = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MESES_L = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const mesCurto = (ym: string) => `${MESES_C[Number(ym.slice(5, 7)) - 1]}/${ym.slice(2, 4)}`;
export const mesLongo = (ym: string) => `${MESES_L[Number(ym.slice(5, 7)) - 1]} de ${ym.slice(0, 4)}`;
