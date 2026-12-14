/** Lê arquivos de fatura/extrato: CSV do Nubank (fatura e conta), CSV genérico (; ou ,) e OFX. */

export type Linha = { data: string; descricao: string; valor: number; parcela: number | null; parcelas: number | null; forma: "pix" | "debito" | null };

const iso = (s: string): string | null => {
  const t = s.trim().replace(/"/g, "");
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = t.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  m = t.match(/^(\d{4})(\d{2})(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  return null;
};

function numero(s: string): number | null {
  let t = s.trim().replace(/"/g, "").replace(/R\$\s?/i, "").replace(/\s/g, "");
  if (!t) return null;
  const neg = /^-|\($/.test(t) || /^\(/.test(t);
  t = t.replace(/[()+-]/g, "");
  const v = t.lastIndexOf(","), p = t.lastIndexOf(".");
  if (v >= 0 && p >= 0) t = v > p ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  else if (v >= 0) t = t.replace(",", ".");
  const n = Number(t);
  return Number.isFinite(n) ? (neg ? -n : n) : null;
}

function separarCsv(linha: string, sep: string): string[] {
  const out: string[] = [];
  let atual = "", aspas = false;
  for (let i = 0; i < linha.length; i++) {
    const ch = linha[i];
    if (ch === '"') {
      if (aspas && linha[i + 1] === '"') { atual += '"'; i++; } else aspas = !aspas;
    } else if (ch === sep && !aspas) { out.push(atual); atual = ""; } else atual += ch;
  }
  out.push(atual);
  return out.map((c) => c.trim());
}

const parcelaDe = (desc: string) => {
  const m = desc.match(/(?:parcela\s*)?(\d{1,2})\s*\/\s*(\d{1,2})\s*$/i) ?? desc.match(/parcela\s*(\d{1,2})\s*de\s*(\d{1,2})/i);
  if (!m) return { parcela: null, parcelas: null, limpa: desc };
  const k = Number(m[1]), n = Number(m[2]);
  if (!(k >= 1 && n >= 2 && k <= n && n <= 48)) return { parcela: null, parcelas: null, limpa: desc };
  return { parcela: k, parcelas: n, limpa: desc.replace(m[0], "").replace(/\s*[-–]\s*$/, "").trim() };
};

/** Tira os prefixos do extrato do banco e descobre a forma de pagamento. */
function limparDescricao(desc: string): { descricao: string; forma: Linha["forma"] } {
  const d = desc.trim();
  const regras: [RegExp, Linha["forma"]][] = [
    [/^transfer[eê]ncia enviada pelo pix\s*-\s*/i, "pix"],
    [/^pix enviado\s*-?\s*/i, "pix"],
    [/^pagamento de boleto efetuado\s*-\s*/i, null],
    [/^compra no d[eé]bito( via nupay)?\s*-\s*/i, "debito"],
    [/^compra (com )?cart[aã]o de d[eé]bito\s*-?\s*/i, "debito"],
  ];
  for (const [re, forma] of regras) if (re.test(d)) return { descricao: d.replace(re, "").split(" - ")[0].trim() || d, forma };
  return { descricao: d, forma: null };
}

const sem = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Devolve os lançamentos com valor POSITIVO = saída de dinheiro (gasto).
 * `sinal`: em faturas de cartão as compras vêm positivas; em extratos de conta, as saídas vêm negativas.
 */
export function lerArquivo(conteudo: string, nomeArquivo = ""): { linhas: Linha[]; formato: string; erro?: string } {
  const txt = conteudo.replace(/^﻿/, "");
  if (/<OFX>|<STMTTRN>/i.test(txt)) return lerOfx(txt);

  const linhas = txt.split(/\r?\n/).filter((l) => l.trim());
  if (linhas.length < 2) return { linhas: [], formato: "?", erro: "Arquivo vazio ou sem lançamentos." };
  const sep = (linhas[0].match(/;/g)?.length ?? 0) > (linhas[0].match(/,/g)?.length ?? 0) ? ";" : ",";
  const cab = separarCsv(linhas[0], sep).map(sem);
  const achar = (...nomes: string[]) => cab.findIndex((c) => nomes.some((n) => c === n || c.includes(n)));
  const iData = achar("date", "data");
  const iDesc = achar("title", "descricao", "historico", "estabelecimento", "lancamento", "memo", "description");
  const iValor = achar("amount", "valor", "value", "quantia");
  if (iData < 0 || iValor < 0) return { linhas: [], formato: "?", erro: "Não achei as colunas de data e valor. O arquivo precisa ter um cabeçalho (data, descrição, valor)." };

  // fatura (compras positivas) x extrato de conta (saídas negativas)
  const ehFatura = cab.includes("title") || /fatura|nubank_\d{4}/i.test(nomeArquivo) || cab.some((c) => c.includes("estabelecimento"));
  const formato = cab.includes("title") ? "Fatura Nubank (CSV)" : cab.includes("identificador") ? "Extrato Nubank (CSV)" : `CSV (${sep === ";" ? "ponto e vírgula" : "vírgula"})`;
  const out: Linha[] = [];
  for (const l of linhas.slice(1)) {
    const c = separarCsv(l, sep);
    const data = iso(c[iData] ?? "");
    const bruto = numero(c[iValor] ?? "");
    if (!data || bruto === null || bruto === 0) continue;
    const valor = ehFatura ? bruto : -bruto;
    const p = parcelaDe((iDesc >= 0 ? c[iDesc] : "") || "Lançamento");
    const ld = limparDescricao(p.limpa || "Lançamento");
    out.push({ data, descricao: ld.descricao, valor: Math.round(valor * 100) / 100, parcela: p.parcela, parcelas: p.parcelas, forma: ld.forma });
  }
  return { linhas: out, formato };
}

function lerOfx(txt: string) {
  const out: Linha[] = [];
  for (const bloco of txt.split(/<STMTTRN>/i).slice(1)) {
    const tag = (t: string) => bloco.match(new RegExp(`<${t}>([^<\\r\\n]*)`, "i"))?.[1]?.trim() ?? "";
    const data = iso(tag("DTPOSTED"));
    const v = numero(tag("TRNAMT"));
    if (!data || v === null || v === 0) continue;
    const p = parcelaDe(tag("MEMO") || tag("NAME") || "Lançamento");
    // no OFX saídas vêm negativas (cartão e conta)
    const ld = limparDescricao(p.limpa);
    out.push({ data, descricao: ld.descricao, valor: Math.round(-v * 100) / 100, parcela: p.parcela, parcelas: p.parcelas, forma: ld.forma });
  }
  return { linhas: out, formato: "OFX" };
}
