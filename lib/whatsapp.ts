/** Monta links do WhatsApp com mensagem pronta (sem API, sem custo: abre o app com o texto). */

export function numeroWhats(telefone: string | null | undefined): string | null {
  if (!telefone) return null;
  let d = telefone.replace(/\D/g, "");
  if (d.startsWith("0")) d = d.replace(/^0+/, "");
  if (d.length === 10 || d.length === 11) d = "55" + d;
  return d.length >= 12 && d.length <= 13 ? d : null;
}

export const linkWhats = (telefone: string | null | undefined, texto: string) => {
  const n = numeroWhats(telefone);
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(texto)}` : null;
};

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dataBR = (iso: string) => iso.split("-").reverse().join("/");

export type DadosMensagem = {
  cliente: string;
  equipamento: string | null;
  descricao: string;
  total: number;
  data: string;
  assinatura: string;
  garantiaDias: number;
  pix?: string;
};

export const MODELOS = [
  {
    id: "pronto",
    nome: "Pronto para retirar",
    texto: (d: DadosMensagem) =>
      `Oi ${primeiro(d.cliente)}! ${d.equipamento ? `Seu ${d.equipamento} já está pronto` : "Seu serviço já está pronto"} pra retirar. ✅\n${d.descricao}\nTotal: ${brl.format(d.total)}${d.pix ? `\n\nSe preferir, paga por Pix (copia e cola):\n${d.pix}` : ""}${assina(d)}`,
  },
  {
    id: "orcamento",
    nome: "Passar o valor",
    texto: (d: DadosMensagem) =>
      `Oi ${primeiro(d.cliente)}! Analisei ${d.equipamento ? `o ${d.equipamento}` : "o equipamento"}.\nServiço: ${d.descricao}\nValor: ${brl.format(d.total)}\nPosso seguir com o conserto?${assina(d)}`,
  },
  {
    id: "cobranca",
    nome: "Lembrar do pagamento",
    texto: (d: DadosMensagem) =>
      `Oi ${primeiro(d.cliente)}, tudo bem? Passando pra lembrar do pagamento de ${brl.format(d.total)} do serviço de ${dataBR(d.data)} (${d.descricao}). Qualquer coisa me chama!${d.pix ? `\n\nPix copia e cola (o valor já vai preenchido):\n${d.pix}` : ""}${assina(d)}`,
  },
  {
    id: "obrigado",
    nome: "Agradecer e lembrar da garantia",
    texto: (d: DadosMensagem) =>
      `Oi ${primeiro(d.cliente)}! Obrigado pela confiança. 🙌${d.garantiaDias > 0 ? `\nO serviço tem garantia de ${d.garantiaDias} dias: se der qualquer problema, é só me chamar.` : ""}${assina(d)}`,
  },
] as const;

const primeiro = (nome: string) => nome.trim().split(/\s+/)[0] || nome;
const assina = (d: DadosMensagem) => (d.assinatura ? `\n\n${d.assinatura}` : "");
