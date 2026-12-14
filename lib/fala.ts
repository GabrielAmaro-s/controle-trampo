/** Entende frases ditadas para a Siri: "gastei 30 no mercado", "uber 18,50 no crédito nubank", "recebi 500 de salário". */

export type Interpretado = {
  tipo: "gasto" | "entrada";
  valor: number | null;
  descricao: string;
  forma: "pix" | "debito" | "credito" | "dinheiro" | "boleto" | null;
  parcelas: number;
};

const sem = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function numeroDe(token: string): number | null {
  let s = token.replace(/[^\d.,]/g, "");
  if (!s) return null;
  const v = s.lastIndexOf(","), p = s.lastIndexOf(".");
  if (v >= 0 && p >= 0) s = v > p ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else if (v >= 0) s = s.replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

const FORMAS: [Interpretado["forma"], RegExp][] = [
  ["pix", /\b(no |via |de |com |pelo )?pix\b/],
  ["dinheiro", /\b(em |no |com )?(dinheiro|especie|cash)\b/],
  ["debito", /\b(no |em |de |com )?(cartao de )?debito\b/],
  ["credito", /\b(no |em |de |com )?(cartao de credito|cartao|credito)\b/],
  ["boleto", /\b(no |em |de |com )?boleto\b/],
];

const VERBOS = /\b(gastei|paguei|comprei|foi|deu|custou|torrei|recebi|ganhei|entrou|caiu|recebido|gasto|compra|pagamento)\b/g;
const LIGA = new Set(["no", "na", "nos", "nas", "em", "de", "do", "da", "dos", "das", "com", "pra", "para", "o", "a", "os", "as", "um", "uma", "e", "por", "pelo", "pela", "hoje", "agora"]);

export function interpretar(textoOriginal: string, nomesCartoes: string[] = []): Interpretado {
  const original = textoOriginal.replace(/\s+/g, " ").trim();
  let t = sem(original);
  const tipo: Interpretado["tipo"] = /^(eu )?(recebi|ganhei|entrou|caiu|recebido)\b/.test(t) || /\bsalario\b/.test(t) && !/\b(gastei|paguei)\b/.test(t) ? "entrada" : "gasto";

  // parcelas: "em 3x", "3 vezes"
  let parcelas = 1;
  const mp = t.match(/\b(em )?(\d{1,2}) ?(x|vezes)\b/);
  if (mp) {
    parcelas = Math.min(48, Math.max(1, Number(mp[2])));
    t = t.replace(mp[0], " ");
  }

  // valor: primeiro número; "30 reais e 50 (centavos)"
  let valor: number | null = null;
  const mv = t.match(/(r\$ ?)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)( ?reais?)?( e (\d{1,2})( centavos?)?)?/);
  if (mv) {
    valor = numeroDe(mv[2]);
    if (valor !== null && mv[5] && mv[3]) valor = Math.round((valor + Number(mv[5]) / 100) * 100) / 100;
    t = t.replace(mv[0], " ");
  }

  let forma: Interpretado["forma"] = null;
  for (const [f, re] of FORMAS) {
    if (re.test(t)) {
      forma = f;
      t = t.replace(re, " ");
      break;
    }
  }
  // nome do cartão citado ("no nubank") também indica crédito
  for (const nome of nomesCartoes) {
    const n = sem(nome).trim();
    if (n.length >= 2 && new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(t)) {
      if (!forma) forma = "credito";
      t = t.replace(new RegExp(`\\b(no |do |pelo |com o )?${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`), " ");
    }
  }

  t = t.replace(VERBOS, " ").replace(/\b(reais|real|centavos?|r\$)\b/g, " ");
  const palavras = t.split(/\s+/).filter(Boolean);
  while (palavras.length && LIGA.has(palavras[0])) palavras.shift();
  while (palavras.length && LIGA.has(palavras[palavras.length - 1])) palavras.pop();
  // recupera a grafia original (com acentos) das palavras que sobraram
  const origPalavras = original.split(/\s+/);
  const descricao = palavras
    .map((p) => origPalavras.find((o) => sem(o).replace(/[^a-z0-9]/g, "") === p.replace(/[^a-z0-9]/g, ""))?.replace(/[.,!?]+$/, "") ?? p)
    .join(" ")
    .trim();

  return {
    tipo,
    valor,
    descricao: descricao ? descricao[0].toUpperCase() + descricao.slice(1) : tipo === "entrada" ? "Entrada" : "Gasto",
    forma,
    parcelas: forma === "credito" ? parcelas : 1,
  };
}

export function categoriaEntrada(desc: string): string {
  const d = sem(desc);
  if (/salario|pagamento do mes/.test(d)) return "Salário";
  if (/freela|job|projeto/.test(d)) return "Freela";
  if (/reembolso|devolu/.test(d)) return "Reembolso";
  if (/presente|aniversario/.test(d)) return "Presente";
  if (/13|ferias|decimo/.test(d)) return "13º e férias";
  if (/trampo|servico|conserto/.test(d)) return "Retirada do trampo";
  return "Extra";
}
