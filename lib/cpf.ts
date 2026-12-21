/** CPF (11 dígitos) ou CNPJ (14) do cliente, já formatado. Vazio vira null; inválido vira erro. */
export function documentoCliente(v: unknown): { ok: string | null } | { erro: string } {
  const d = String(v ?? "").replace(/\D/g, "");
  if (!d) return { ok: null };
  if (d.length === 11) {
    if (!cpfValido(d)) return { erro: "CPF do cliente não confere. Confira os números." };
    return { ok: `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` };
  }
  if (d.length === 14) return { ok: `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` };
  return { erro: "CPF do cliente precisa ter 11 números (ou 14, se for CNPJ)." };
}

function cpfValido(d: string) {
  if (/^(\d)\1{10}$/.test(d)) return false;
  for (const n of [9, 10]) {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    if (((soma * 10) % 11) % 10 !== Number(d[n])) return false;
  }
  return true;
}

/** "CPF 000.000.000-00" ou "CNPJ 00.000.000/0000-00"; outro formato sai como foi digitado. */
export const documentoFormatado = (doc: string) => {
  const d = doc.replace(/\D/g, "");
  if (d.length === 14) return `CNPJ ${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
  if (d.length === 11) return `CPF ${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  return d.length > 11 ? `CNPJ ${doc}` : `CPF ${doc}`;
};
