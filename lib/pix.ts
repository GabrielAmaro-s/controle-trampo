/**
 * Pix "copia e cola" estático (BR Code, padrão EMV do Banco Central), com valor.
 * Não passa por banco nem tem custo: o app do cliente lê a chave, o nome e o valor.
 */

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");

function cpfValido(d: string) {
  if (!/^\d{11}$/.test(d) || /^(\d)\1+$/.test(d)) return false;
  const dv = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}

/** Deixa a chave no formato que o Pix espera. Devolve null se não parecer uma chave válida. */
export function normalizarChave(bruta: string): string | null {
  const k = bruta.trim();
  if (!k) return null;
  if (k.includes("@")) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(k) ? k.toLowerCase() : null;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(k)) return k.toLowerCase();
  const d = k.replace(/\D/g, "");
  if (k.startsWith("+")) return d.length >= 12 && d.length <= 13 ? `+${d}` : null;
  if (d.length === 14) return d; // CNPJ
  if (d.length === 11 && cpfValido(d)) return d; // CPF
  if (d.length === 10 || d.length === 11) return `+55${d}`; // celular sem +55
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) return `+${d}`;
  return null;
}

const campo = (id: string, valor: string) => `${id}${String(valor.length).padStart(2, "0")}${valor}`;

function crc16(txt: string) {
  let crc = 0xffff;
  for (const b of Buffer.from(txt, "utf8")) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function payloadPix(o: { chave: string; nome: string; cidade: string; valor?: number; referencia?: string; descricao?: string }): string | null {
  const chave = normalizarChave(o.chave);
  if (!chave) return null;
  const limpa = (s: string, max: number) => semAcento(s).replace(/[^A-Za-z0-9 .,\-/]/g, "").trim().slice(0, max).toUpperCase();
  const nome = limpa(o.nome, 25) || "RECEBEDOR";
  const cidade = limpa(o.cidade.split("/")[0] ?? "", 15) || "BRASIL";
  const txid = (o.referencia ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
  const desc = o.descricao ? limpa(o.descricao, 40) : "";
  const conta = campo("00", "br.gov.bcb.pix") + campo("01", chave) + (desc && chave.length + desc.length < 70 ? campo("02", desc) : "");
  let p =
    campo("00", "01") +
    campo("26", conta) +
    campo("52", "0000") +
    campo("53", "986") +
    (o.valor && o.valor > 0 ? campo("54", o.valor.toFixed(2)) : "") +
    campo("58", "BR") +
    campo("59", nome) +
    campo("60", cidade) +
    campo("62", campo("05", txid)) +
    "6304";
  p += crc16(p);
  return p;
}

export async function qrSvg(payload: string): Promise<string> {
  const QR = await import("qrcode");
  return QR.toString(payload, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
}

export async function qrPng(payload: string): Promise<string> {
  const QR = await import("qrcode");
  return QR.toDataURL(payload, { margin: 1, width: 360, errorCorrectionLevel: "M" });
}
