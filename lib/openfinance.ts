import { sql } from "@/lib/db";
import { categoriaPara } from "@/lib/integracao";

/**
 * Open Finance pela Pluggy (Meu Pluggy, uso pessoal).
 * O banco manda os dados para o Meu Pluggy uma vez por dia; aqui o myControl lê as contas de cartão
 * de crédito, atualiza limite e vencimento oficiais e lança as compras que ainda não estavam lançadas.
 */
const BASE = process.env.PLUGGY_URL ?? "https://api.pluggy.ai";

export const openFinanceConfigurado = () => Boolean(process.env.PLUGGY_CLIENT_ID && process.env.PLUGGY_CLIENT_SECRET);

let chave: { valor: string; ate: number } | null = null;

async function apiKey(): Promise<string> {
  if (chave && chave.ate > Date.now()) return chave.valor;
  const r = await fetch(`${BASE}/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientId: process.env.PLUGGY_CLIENT_ID, clientSecret: process.env.PLUGGY_CLIENT_SECRET }),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? "Client ID ou Client Secret da Pluggy não conferem." : `A Pluggy não respondeu (erro ${r.status}).`);
  const d = (await r.json()) as { apiKey: string };
  chave = { valor: d.apiKey, ate: Date.now() + 100 * 60 * 1000 }; // vale 2 h; renova antes
  return d.apiKey;
}

async function pluggy<T>(caminho: string): Promise<T> {
  const r = await fetch(`${BASE}${caminho}`, { headers: { "X-API-KEY": await apiKey() }, cache: "no-store" });
  if (r.status === 404) throw new Error("Conexão não encontrada na Pluggy. Confira o ID do item.");
  if (!r.ok) throw new Error(`A Pluggy não respondeu (erro ${r.status}).`);
  return (await r.json()) as T;
}

type Item = { id: string; status: string; lastUpdatedAt?: string | null; consentExpiresAt?: string | null; connector?: { name?: string }; error?: { message?: string } | null };
type Conta = {
  id: string;
  type: string;
  subtype?: string;
  name: string;
  marketingName?: string | null;
  number?: string | null;
  balance?: number | null;
  creditData?: { creditLimit?: number | null; availableCreditLimit?: number | null; balanceDueDate?: string | null } | null;
};
type Transacao = {
  id: string;
  date: string;
  description: string;
  amount: number;
  type?: string;
  status?: string;
  creditCardMetadata?: { installmentNumber?: number | null; totalInstallments?: number | null; totalAmount?: number | null; purchaseDate?: string | null } | null;
};

/** Data no fuso de Brasília (yyyy-mm-dd). */
export function dataLocal(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

const somaDias = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** "UBER *TRIP HELP.UBER.COM" → "Uber *Trip Help.uber.com" */
export function nomeLoja(s: string): string {
  let t = s.replace(/\s+/g, " ").replace(/\s*-?\s*parcela\s*\d+\s*\/\s*\d+$/i, "").trim();
  if (!t) return "Compra no cartão";
  if (t === t.toUpperCase()) t = t.toLowerCase().replace(/(^|[\s*/-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
  return t[0].toUpperCase() + t.slice(1);
}

/**
 * Transforma uma transação do cartão numa compra do myControl.
 * Parcelado: as parcelas chegam uma por fatura; todas viram a mesma compra (chave pela data da compra e valor).
 * Devolve null para pagamento de fatura, estorno e crédito (valor negativo).
 */
export function compraDaTransacao(accountId: string, t: Transacao) {
  if (!(t.amount > 0)) return null;
  const meta = t.creditCardMetadata ?? {};
  const parcelas = Math.max(1, Math.min(48, Number(meta.totalInstallments) || 1));
  const data = dataLocal(meta.purchaseDate || t.date);
  const total = Math.round((meta.totalAmount && meta.totalAmount > 0 ? meta.totalAmount : t.amount * parcelas) * 100) / 100;
  const descricao = nomeLoja(t.description);
  const chave = parcelas > 1 ? `compra:${accountId}:${data}:${total.toFixed(2)}:${normalizar(descricao).slice(0, 40)}` : `tx:${t.id}`;
  return { chave, data, descricao, valor: total, parcelas };
}

/** Qual cartão do myControl é esta conta? Pelo nome (ex.: "Nubank" no nome do cartão e do banco). */
function cartaoPorNome(cartoes: { id: number; nome: string }[], banco: string, conta: Conta): number | null {
  const textos = [banco, conta.name, conta.marketingName ?? ""].map(normalizar).join(" ");
  const achados = cartoes.filter((c) => {
    const n = normalizar(c.nome);
    return n.length >= 2 && (textos.includes(n) || n.split(" ").some((p) => p.length >= 3 && textos.includes(p)));
  });
  return achados.length === 1 ? achados[0].id : null;
}

export type ResultadoSync = { banco: string; cartoes: number; lancados: number; vinculados: number; erro?: string };

/** Lê o item na Pluggy, atualiza as contas de cartão e lança as compras novas. */
export async function sincronizarItem(uid: number, itemId: string): Promise<ResultadoSync> {
  let banco = "Banco";
  try {
    const item = await pluggy<Item>(`/items/${encodeURIComponent(itemId)}`);
    banco = item.connector?.name ?? banco;
    await sql(
      `UPDATE pluggy_itens
SET banco             = $3,
    status            = $4,
    atualizado_banco  = $5,
    consentimento_ate = $6,
    erro              = $7
WHERE usuario_id = $1
  AND item_id = $2`,
      [uid, itemId, banco, item.status, item.lastUpdatedAt ?? null, item.consentExpiresAt ?? null, item.error?.message ?? null],
    );

    const { results: contas } = await pluggy<{ results: Conta[] }>(`/accounts?itemId=${encodeURIComponent(itemId)}&type=CREDIT`);
    const meusCartoes = await sql<{ id: number; nome: string }>(`SELECT id,\n       nome\nFROM cartoes\nWHERE usuario_id = $1\n  AND ativo`, [uid]);
    let lancados = 0;
    let vinculados = 0;
    for (const c of contas.filter((x) => x.type === "CREDIT")) {
      const cd = c.creditData ?? {};
      const [salva] = await sql<{ cartao_id: number | null }>(
        `INSERT INTO pluggy_contas (usuario_id, item_id, account_id, nome, final, cartao_id, limite, disponivel, usado, vencimento, atualizado_em)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
ON CONFLICT (account_id) DO UPDATE
SET nome          = EXCLUDED.nome,
    final         = EXCLUDED.final,
    limite        = EXCLUDED.limite,
    disponivel    = EXCLUDED.disponivel,
    usado         = EXCLUDED.usado,
    vencimento    = EXCLUDED.vencimento,
    cartao_id     = COALESCE(pluggy_contas.cartao_id, EXCLUDED.cartao_id),
    atualizado_em = NOW()
RETURNING cartao_id`,
        [uid, itemId, c.id, c.marketingName || c.name, c.number ?? null, cartaoPorNome(meusCartoes, banco, c), cd.creditLimit ?? null, cd.availableCreditLimit ?? null, c.balance ?? null, cd.balanceDueDate ?? null],
      );
      if (!salva.cartao_id) continue; // sem cartão escolhido: só mostra o limite, não lança nada

      // últimos 40 dias (as parcelas antigas de compras parceladas também vêm, com a data da compra)
      const desde = somaDias(dataLocal(new Date().toISOString()), -40);
      let proximo: string | null = `?accountId=${encodeURIComponent(c.id)}&dateFrom=${desde}`;
      const transacoes: Transacao[] = [];
      for (let paginas = 0; proximo && paginas < 10; paginas++) {
        const pg: { results: Transacao[]; next: string | null } = await pluggy(`/v2/transactions${proximo}`);
        transacoes.push(...pg.results);
        proximo = pg.next;
      }
      for (const t of transacoes) {
        const r = await lancarCompra(uid, salva.cartao_id, banco, compraDaTransacao(c.id, t));
        if (r === "lancado") lancados++;
        if (r === "vinculado") vinculados++;
      }
    }
    await sql(`UPDATE pluggy_itens\nSET ultima_sync = NOW()\nWHERE usuario_id = $1\n  AND item_id = $2`, [uid, itemId]);
    return { banco, cartoes: contas.length, lancados, vinculados };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Erro desconhecido";
    await sql(`UPDATE pluggy_itens\nSET erro        = $3,\n    ultima_sync = NOW()\nWHERE usuario_id = $1\n  AND item_id = $2`, [uid, itemId, msg]);
    return { banco, cartoes: 0, lancados: 0, vinculados: 0, erro: msg };
  }
}

/**
 * Lança a compra se ainda não existe. Se já existe uma parecida lançada à mão ou pela notificação
 * (mesmo valor, até 3 dias de diferença, no cartão ou "auto" no crédito), só liga as duas.
 */
async function lancarCompra(
  uid: number,
  cartaoId: number,
  banco: string,
  compra: ReturnType<typeof compraDaTransacao>,
): Promise<"lancado" | "vinculado" | "existe" | "ignorado"> {
  if (!compra) return "ignorado";
  const [ja] = await sql(`SELECT 1\nFROM gastos\nWHERE usuario_id = $1\n  AND pluggy_id = $2`, [uid, compra.chave]);
  if (ja) return "existe";
  const [parecida] = await sql<{ id: number }>(
    `SELECT id
FROM gastos
WHERE usuario_id = $1
  AND pluggy_id IS NULL
  AND ABS(valor - $2) <= 0.05
  AND data BETWEEN ($3::date - 3) AND ($3::date + 3)
  AND (cartao_id = $4 OR (automatico AND forma_pagamento = 'credito'))
ORDER BY ABS(data - $3::date), id
LIMIT 1`,
    [uid, compra.valor, compra.data, cartaoId],
  );
  if (parecida) {
    await sql(
      `UPDATE gastos
SET pluggy_id       = $3,
    cartao_id       = $4,
    forma_pagamento = 'credito',
    parcelas        = GREATEST(parcelas, $5)
WHERE usuario_id = $1
  AND id = $2`,
      [uid, parecida.id, compra.chave, cartaoId, compra.parcelas],
    );
    return "vinculado";
  }
  const r = await sql(
    `INSERT INTO gastos (data, descricao, categoria, valor, forma_pagamento, cartao_id, parcelas, observacao, automatico, pluggy_id, usuario_id)
VALUES ($1, $2, $3, $4, 'credito', $5, $6, $7, TRUE, $8, $9)
ON CONFLICT DO NOTHING
RETURNING id`,
    [compra.data, compra.descricao, await categoriaPara(uid, compra.descricao), compra.valor, cartaoId, compra.parcelas, `Open Finance (${banco})`, compra.chave, uid],
  );
  return r.length ? "lancado" : "existe";
}

/** Usada pela rotina diária: sincroniza todas as conexões. */
export async function sincronizarTodos(): Promise<ResultadoSync[]> {
  if (!openFinanceConfigurado()) return [];
  const itens = await sql<{ usuario_id: number; item_id: string }>(`SELECT usuario_id,\n       item_id\nFROM pluggy_itens\nORDER BY id`);
  const r: ResultadoSync[] = [];
  for (const i of itens) r.push(await sincronizarItem(i.usuario_id, i.item_id));
  return r;
}
