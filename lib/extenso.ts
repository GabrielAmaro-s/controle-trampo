/** Valor em reais por extenso, em português do Brasil. */

const UNID = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const DEZ = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const CEM = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];

function ate999(n: number): string {
  if (n === 0) return "";
  if (n === 100) return "cem";
  const c = Math.floor(n / 100), r = n % 100;
  const partes: string[] = [];
  if (c) partes.push(CEM[c]);
  if (r < 20) {
    if (r) partes.push(UNID[r]);
  } else {
    const d = Math.floor(r / 10), u = r % 10;
    partes.push(u ? `${DEZ[d]} e ${UNID[u]}` : DEZ[d]);
  }
  return partes.join(" e ");
}

function inteiroPorExtenso(n: number): string {
  if (n === 0) return "zero";
  const grupos: [number, string, string][] = [
    [1_000_000_000, "bilhão", "bilhões"],
    [1_000_000, "milhão", "milhões"],
    [1_000, "mil", "mil"],
    [1, "", ""],
  ];
  const partes: { txt: string; valor: number }[] = [];
  let resto = n;
  for (const [div, sing, plur] of grupos) {
    const q = Math.floor(resto / div);
    resto %= div;
    if (!q) continue;
    const txt = div === 1 ? ate999(q) : div === 1000 && q === 1 ? "mil" : `${ate999(q)} ${q === 1 ? sing : plur}`;
    partes.push({ txt, valor: q });
  }
  // "e" antes do último grupo só se ele for menor que 100 ou uma centena redonda:
  // "mil e duzentos", "dois mil e cinco", mas "mil duzentos e cinquenta"
  if (partes.length > 1) {
    const ult = partes[partes.length - 1];
    const usaE = ult.valor < 100 || ult.valor % 100 === 0;
    const inicio = partes.slice(0, -1).map((p) => p.txt).join(" ");
    return `${inicio}${usaE ? " e " : " "}${ult.txt}`;
  }
  return partes[0].txt;
}

export function valorPorExtenso(valor: number): string {
  const centavosTot = Math.round(valor * 100);
  const reais = Math.floor(centavosTot / 100), cent = centavosTot % 100;
  const de = reais >= 1_000_000 && reais % 1_000_000 === 0 ? " de" : "";
  const parteReais = reais ? `${inteiroPorExtenso(reais)}${de} ${reais === 1 ? "real" : "reais"}` : "";
  const parteCent = cent ? `${ate999(cent)} ${cent === 1 ? "centavo" : "centavos"}` : "";
  if (parteReais && parteCent) return `${parteReais} e ${parteCent}`;
  return parteReais || parteCent || "zero reais";
}
