/**
 * Entende o texto das notificações dos bancos no Android (lidas por um app de automação, como o MacroDroid).
 * Exemplos:
 *  "Compra aprovada · Compra de R$ 32,90 APROVADA em UBER *TRIP para o cartão com final 1234."
 *  "Compra no débito aprovada: R$ 18,50 em PADARIA CENTRAL"
 *  "Compra aprovada no seu cartão final 1234 de R$ 89,90 em 14/12 às 10:30, FARMACIA PANVEL."
 *  "Pix enviado · Você enviou R$ 50,00 para Maria Silva"
 *  "Pix recebido · Você recebeu um Pix de R$ 200,00 de João Souza"
 */

export type Notificacao =
  | { tipo: "gasto"; valor: number; descricao: string; forma: "pix" | "debito" | "credito" }
  | { tipo: "entrada"; valor: number; descricao: string }
  | { tipo: "ignorar"; motivo: string };

const sem = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function valorDe(texto: string): number | null {
  const m = texto.match(/R\$\s?(\d{1,3}(?:\.\d{3})+(?:,\d{2})?|\d+(?:[.,]\d{1,2})?)/i);
  if (!m) return null;
  let s = m[1];
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

const CORTES = /\s+(?:para o cart[aã]o|no cart[aã]o|com o cart[aã]o|com cart[aã]o|cart[aã]o final|final \d{4}|com final|[aà]s \d|em \d{1,2}\/\d{1,2}|foi aprovad|aprovad[ao]|no valor|no d[eé]bito|no cr[eé]dito|via pix)\b.*$/i;

function limpar(s: string): string {
  return s
    .replace(CORTES, "")
    .replace(/^[\s:,-]+|[\s.,;:!-]+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, 80);
}

const pareceData = (s: string) => /^\d{1,2}\/\d{1,2}/.test(s) || /^[aà]s \d/i.test(s);

function estabelecimento(texto: string): string {
  // depois do valor, o que vem após " em "
  const iv = texto.search(/R\$\s?\d/);
  const resto = iv >= 0 ? texto.slice(iv) : texto;
  const m = resto.match(/\bem\s+(.+)/i);
  if (m) {
    const nome = limpar(m[1].split(/[.;\n]/)[0]);
    if (nome && !pareceData(nome)) return nome;
  }
  // "R$ 12,00 - ESTACIONAMENTO SHOPPING"
  const tr = resto.match(/R\$\s?[\d.,]+\s*[-–]\s*([^.;\n]+)/);
  if (tr) {
    const nome = limpar(tr[1]);
    if (nome && !pareceData(nome)) return nome;
  }
  // "Compra aprovada ... em 14/12 às 10:30, FARMACIA PANVEL."
  const partes = texto.split(/,\s*/);
  const ultimo = limpar(partes[partes.length - 1] ?? "");
  if (partes.length > 1 && ultimo && !pareceData(ultimo) && !/R\$/.test(ultimo)) return ultimo;
  const m2 = texto.match(/\b(?:no|na)\s+estabelecimento\s+(.+)/i);
  if (m2) return limpar(m2[1]);
  return "";
}

function capitalizar(s: string): string {
  if (!s) return s;
  // nomes de loja vêm em maiúsculas: "UBER *TRIP" -> "Uber *Trip"
  if (s === s.toUpperCase()) s = s.toLowerCase().replace(/(^|[\s*/-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
  return s[0].toUpperCase() + s.slice(1);
}

export function interpretarNotificacao(textoBruto: string): Notificacao {
  const texto = textoBruto.replace(/\s+/g, " ").trim();
  const t = sem(texto);
  if (!texto) return { tipo: "ignorar", motivo: "notificação vazia" };
  if (/(negad|recusad|nao autorizad|cancelad|estorn|bloquead)/.test(t)) return { tipo: "ignorar", motivo: "compra negada, cancelada ou estornada" };
  if (/(fatura (fechou|fechada|vence|venceu|esta disponivel|paga)|pagamento (da fatura|recebido|de fatura)|limite disponivel|codigo de (verificacao|seguranca)|senha|token)/.test(t))
    return { tipo: "ignorar", motivo: "não é uma compra" };
  const valor = valorDe(texto);
  if (!valor) return { tipo: "ignorar", motivo: "sem valor em R$" };

  if (/(recebeu (um )?pix|pix recebido|recebeu uma transferencia|transferencia recebida|deposito recebido|voce recebeu)/.test(t)) {
    const de = texto.match(/\bde\s+(?!R\$)([^\d.,;\n][^.,;\n]*)$/i) ?? texto.match(/R\$\s?[\d.,]+\s+de\s+([^.,;\n]+)/i);
    return { tipo: "entrada", valor, descricao: capitalizar(limpar(de?.[1] ?? "")) ? `Pix de ${capitalizar(limpar(de![1]))}` : "Pix recebido" };
  }

  if (/\bpix\b|transferencia enviada|voce enviou|voce transferiu/.test(t)) {
    const para = texto.match(/\bpara\s+([^.,;\n]+)/i);
    const quem = capitalizar(limpar(para?.[1] ?? ""));
    return { tipo: "gasto", valor, descricao: quem ? `Pix para ${quem}` : "Pix enviado", forma: "pix" };
  }

  if (!/(compra|aprovad|pagamento|debito|credito|cartao)/.test(t)) return { tipo: "ignorar", motivo: "não parece uma compra" };
  const forma = /debito/.test(t) ? "debito" : "credito";
  return { tipo: "gasto", valor, descricao: capitalizar(estabelecimento(texto)) || "Compra no cartão", forma };
}
