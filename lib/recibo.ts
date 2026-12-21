import { sql } from "@/lib/db";

export type DadosEmissor = {
  titulo: string;
  nome: string;
  documento: string;
  telefone: string;
  email: string;
  endereco: string;
  cidade: string;
  garantia_dias: number;
  garantia_texto: string;
  pix: string;
  /** PNG da assinatura (data URL), desenhado no lugar da linha de assinatura */
  assinatura: string;
};

export const GARANTIA_PADRAO =
  "Cobre defeitos de execução do serviço e das peças substituídas. Não cobre mau uso, quedas, contato com líquidos, oscilação de energia, " +
  "vírus ou programas instalados depois do serviço, nem equipamento aberto ou consertado por terceiros. Para usar a garantia, apresente este recibo.";

const CHAVES = ["titulo", "nome", "documento", "telefone", "email", "endereco", "cidade", "garantia_dias", "garantia_texto", "pix"] as const;

export async function dadosEmissor(uid: number, nomePadrao: string | null): Promise<DadosEmissor> {
  const linhas = await sql<{ chave: string; valor: string }>(
    `SELECT chave,
       valor
FROM config
WHERE usuario_id = $1
  AND chave LIKE 'recibo_%'`,
    [uid],
  );
  const c = Object.fromEntries(linhas.map((l) => [l.chave.slice(7), l.valor]));
  const dias = Number(c.garantia_dias);
  return {
    titulo: c.titulo ?? "",
    nome: c.nome ?? nomePadrao ?? "",
    documento: c.documento ?? "",
    telefone: c.telefone ?? "",
    email: c.email ?? "",
    endereco: c.endereco ?? "",
    cidade: c.cidade ?? "",
    garantia_dias: Number.isFinite(dias) && dias >= 0 ? dias : 30,
    garantia_texto: c.garantia_texto ?? GARANTIA_PADRAO,
    pix: c.pix ?? "",
    assinatura: c.assinatura ?? "",
  };
}

export async function salvarAssinatura(uid: number, dataUrl: string | null) {
  if (!dataUrl) {
    await sql(`DELETE FROM config\nWHERE usuario_id = $1\n  AND chave = 'recibo_assinatura'`, [uid]);
    return;
  }
  await sql(
    `INSERT INTO config (usuario_id, chave, valor)
VALUES ($1, 'recibo_assinatura', $2)
ON CONFLICT (usuario_id, chave) DO UPDATE
SET valor = EXCLUDED.valor`,
    [uid, dataUrl],
  );
}

export async function salvarEmissor(uid: number, d: Omit<DadosEmissor, "assinatura">) {
  const pares = CHAVES.map((k) => [`recibo_${k}`, String(d[k] ?? "")]);
  await sql(
    `INSERT INTO config (usuario_id, chave, valor)
SELECT $1,
       x.chave,
       x.valor
FROM UNNEST($2::text[], $3::text[]) AS x(chave, valor)
ON CONFLICT (usuario_id, chave) DO UPDATE
SET valor = EXCLUDED.valor`,
    [uid, pares.map((p) => p[0]), pares.map((p) => p[1])],
  );
}

/** Número do recibo do serviço: atribuído na primeira emissão, sequencial por conta, nunca muda. */
export async function numeroRecibo(uid: number, servicoId: number): Promise<number | null> {
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    const [atual] = await sql<{ recibo_numero: number | null }>(
      `SELECT recibo_numero
FROM servicos
WHERE usuario_id = $1
  AND id = $2`,
      [uid, servicoId],
    );
    if (!atual) return null;
    if (atual.recibo_numero) return atual.recibo_numero;
    try {
      const [r] = await sql<{ recibo_numero: number }>(
        `UPDATE servicos
SET recibo_numero = (SELECT COALESCE(MAX(recibo_numero), 0) + 1 FROM servicos WHERE usuario_id = $1)
WHERE usuario_id = $1
  AND id = $2
  AND recibo_numero IS NULL
RETURNING recibo_numero`,
        [uid, servicoId],
      );
      if (r) return r.recibo_numero;
    } catch (e) {
      if ((e as { code?: string }).code !== "23505") throw e; // corrida: outro recibo pegou o número, tenta de novo
    }
  }
  throw new Error("Não foi possível numerar o recibo");
}

export { valorPorExtenso } from "@/lib/extenso";
