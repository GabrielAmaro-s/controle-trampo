import { sql } from "@/lib/db";
import { categoriaPara } from "@/lib/integracao";
import { competenciaAtual, datasFatura, somaMes } from "@/lib/fatura";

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
  currencyCode?: string | null;
  amountInAccountCurrency?: number | null;
  category?: string | null;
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

/** "Senac Rs Portal 5/5" → { n: 5, de: 5 }. Só aceita n ≤ total e total de 2 a 48. */
export function parcelaDoTexto(s: string): { n: number; de: number } | null {
  const m = /(?:parcela\s*)?(\d{1,2})\s*\/\s*(\d{1,2})\s*$/i.exec(s.trim());
  if (!m) return null;
  const n = Number(m[1]);
  const de = Number(m[2]);
  return n >= 1 && de >= 2 && de <= 48 && n <= de ? { n, de } : null;
}

/** "UBER *TRIP HELP.UBER.COM" → "Uber *Trip Help.uber.com"; tira "3/12" do fim e o horário das corridas da 99 */
export function nomeLoja(s: string): string {
  let t = s.replace(/\s+/g, " ");
  if (parcelaDoTexto(t)) t = t.replace(/\s*-?\s*(?:parcela\s*)?\d{1,2}\s*\/\s*\d{1,2}\s*$/i, "");
  t = t
    .replace(/^pop \d{1,2}[a-z]{3} \d{1,2}h\d{2}min$/i, "99 Pop")
    .trim();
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
  const valor = valorEmReais(t);
  if (valor == null || !(valor > 0)) return null;
  const meta = t.creditCardMetadata ?? {};
  const doTexto = parcelaDoTexto(t.description);
  const parcelas = Math.max(1, Math.min(48, Number(meta.totalInstallments) || doTexto?.de || 1));
  const n = Math.max(1, Number(meta.installmentNumber) || doTexto?.n || 1);
  // sem a data da compra, estima: a parcela n cai n-1 meses depois da compra
  const data = meta.purchaseDate ? dataLocal(meta.purchaseDate) : somaMeses(dataLocal(t.date), -(n - 1));
  const total = Math.round((meta.totalAmount && meta.totalAmount > 0 ? meta.totalAmount : valor * parcelas) * 100) / 100;
  const descricao = nomeLoja(t.description);
  // parcelas da mesma compra chegam em faturas diferentes: a chave usa o mês da compra (o valor de cada parcela pode variar centavos)
  const chave = parcelas > 1 ? `compra:${accountId}:${data.slice(0, 7)}:${parcelas}x:${normalizar(descricao).slice(0, 40)}` : `tx:${t.id}`;
  return { chave, data, descricao, valor: total, parcelas, antiga: n > 1, categoriaBanco: t.category ?? null };
}

/** Valor em reais. Compra em dólar só entra quando o banco já informa o valor convertido. */
export function valorEmReais(t: Transacao): number | null {
  if (!t.currencyCode || t.currencyCode === "BRL") return t.amount;
  return typeof t.amountInAccountCurrency === "number" ? t.amountInAccountCurrency : null;
}

function somaMeses(iso: string, n: number): string {
  const [a, m, d] = iso.split("-").map(Number);
  const total = a * 12 + (m - 1) + n;
  const ano = Math.floor(total / 12);
  const mes = (total % 12) + 1;
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  return `${ano}-${String(mes).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
}

const ESTORNO = /estorno|cancelamento|reembolso|devolu/i;

/**
 * Compras que foram estornadas (ex.: "Estorno de Uber - NuPay" com o mesmo valor, até 7 dias de diferença).
 * Devolve os ids das compras que não devem contar como gasto.
 */
export function comprasEstornadas(ts: Transacao[]): Set<string> {
  const estornos = ts.filter((t) => t.amount < 0 && ESTORNO.test(t.description));
  const compras = ts.filter((t) => t.amount > 0);
  const anuladas = new Set<string>();
  for (const e of estornos) {
    const alvo = normalizar(e.description.replace(ESTORNO, "").replace(/\bde\b|nupay|compra/gi, ""));
    const dia = new Date(e.date).getTime();
    const par = compras
      .filter((c) => !anuladas.has(c.id) && Math.abs(c.amount + e.amount) <= 0.01 && Math.abs(new Date(c.date).getTime() - dia) <= 7 * 86400000)
      .filter((c) => {
        const nome = normalizar(nomeLoja(c.description));
        const palavra = nome.split(" ")[0] ?? "";
        return !alvo || (palavra.length >= 2 && alvo.includes(palavra)) || nome.includes(alvo);
      })
      .sort((a, b) => Math.abs(new Date(a.date).getTime() - dia) - Math.abs(new Date(b.date).getTime() - dia))[0];
    if (par) anuladas.add(par.id);
  }
  return anuladas;
}

/** Categoria que o banco manda → categoria do myControl */
const CATEGORIA_BANCO: [RegExp, string][] = [
  [/taxi|ride|transport|fuel|gas station|parking|toll|public transport|airline|flight/i, "Transporte"],
  [/grocer|supermarket/i, "Mercado"],
  [/eating out|restaurant|food delivery|bakery|coffee|bar/i, "Alimentação"],
  [/pharmac|health|hospital|clinic|dentist|gym|fitness/i, "Saúde"],
  [/school|education|course|bookstore|university/i, "Educação"],
  [/digital service|streaming|software|subscription/i, "Assinaturas"],
  [/telecom|internet|electricity|water|utilities/i, "Contas da casa"],
  [/rent|housing|condominium/i, "Moradia"],
  [/entertainment|leisure|tickets|games|travel|hotel|lodging/i, "Lazer"],
  [/shopping|clothing|electronics|department|online shopping|marketplace/i, "Compras"],
];
export const categoriaDoBanco = (c: string | null) => (c ? CATEGORIA_BANCO.find(([re]) => re.test(c))?.[1] ?? null : null);

/** Nome comercial do banco a partir do nome da instituição nas contas. */
const BANCOS: [RegExp, string][] = [
  [/nu pagamentos|nubank|nu financeira/i, "Nubank"],
  [/mercado ?pago|mercadopago|mercado livre/i, "Mercado Pago"],
  [/banco inter|\binter\b/i, "Inter"],
  [/ita[uú]|iti\b/i, "Itaú"],
  [/bradesco|next\b/i, "Bradesco"],
  [/santander/i, "Santander"],
  [/banco do brasil|\bbb\b/i, "Banco do Brasil"],
  [/caixa/i, "Caixa"],
  [/c6/i, "C6 Bank"],
  [/picpay/i, "PicPay"],
  [/pagseguro|pagbank/i, "PagBank"],
  [/neon/i, "Neon"],
  [/btg/i, "BTG"],
  [/sicredi/i, "Sicredi"],
  [/sicoob/i, "Sicoob"],
  [/banrisul/i, "Banrisul"],
  [/\bxp\b/i, "XP"],
  [/will ?bank/i, "Will Bank"],
  [/original/i, "Original"],
];
export function bancoDasContas(contas: { name?: string | null; marketingName?: string | null }[]): string | null {
  for (const c of contas) {
    const texto = `${c.name ?? ""} ${c.marketingName ?? ""}`;
    const achado = BANCOS.find(([re]) => re.test(texto));
    if (achado) return achado[1];
  }
  return null;
}

/** "platinum" (nome que o Nubank manda) → "Nubank Platinum" */
function nomeDaConta(banco: string, c: Conta): string {
  const n = (c.marketingName || c.name || "").trim();
  const bonito = n === n.toLowerCase() ? n.replace(/(^|\s)(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : n;
  return normalizar(bonito).includes(normalizar(banco)) ? bonito : `${banco} ${bonito}`.trim();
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

export type ResultadoSync = { banco: string; cartoes: number; lancados: number; vinculados: number; estornados: number; erro?: string };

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

    const { results: todas } = await pluggy<{ results: Conta[] }>(`/accounts?itemId=${encodeURIComponent(itemId)}`);
    // pelo Meu Pluggy o "banco" vem como "MeuPluggy": o nome de verdade está nas contas (ex.: "Nu Pagamentos S.A.")
    if (/meu\s*pluggy/i.test(banco)) banco = bancoDasContas(todas) ?? banco;
    await sql(`UPDATE pluggy_itens\nSET banco = $3\nWHERE usuario_id = $1\n  AND item_id = $2`, [uid, itemId, banco]);
    const contas = todas.filter((x) => x.type === "CREDIT");
    const meusCartoes = await sql<{ id: number; nome: string }>(`SELECT id,\n       nome\nFROM cartoes\nWHERE usuario_id = $1\n  AND ativo`, [uid]);
    let lancados = 0;
    let vinculados = 0;
    let estornados = 0;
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
        [uid, itemId, c.id, nomeDaConta(banco, c), c.number ?? null, cartaoPorNome(meusCartoes, banco, c), cd.creditLimit ?? null, cd.availableCreditLimit ?? null, c.balance ?? null, cd.balanceDueDate ?? null],
      );
      if (!salva.cartao_id) continue; // sem cartão escolhido: só mostra o limite, não lança nada
      await marcarFaturasVencidasComoPagas(salva.cartao_id);
      vinculados += await limparDuplicadas(uid, salva.cartao_id);

      // últimos 40 dias (as parcelas antigas de compras parceladas também vêm, com a data da compra)
      const desde = somaDias(dataLocal(new Date().toISOString()), -40);
      let proximo: string | null = `?accountId=${encodeURIComponent(c.id)}&dateFrom=${desde}`;
      const transacoes: Transacao[] = [];
      for (let paginas = 0; proximo && paginas < 10; paginas++) {
        const pg: { results: Transacao[]; next: string | null } = await pluggy(`/v2/transactions${proximo}`);
        transacoes.push(...pg.results);
        proximo = pg.next;
      }
      const anuladas = comprasEstornadas(transacoes);
      if (anuladas.size) {
        // estornada depois de já lançada (só tira o que foi lançado sozinho)
        const tirados = await sql(`DELETE FROM gastos\nWHERE usuario_id = $1\n  AND automatico\n  AND pluggy_id = ANY($2::text[])\nRETURNING id`, [uid, [...anuladas].map((id) => `tx:${id}`)]);
        estornados += tirados.length;
      }
      for (const t of transacoes) {
        if (anuladas.has(t.id)) continue;
        const r = await lancarCompra(uid, salva.cartao_id, banco, compraDaTransacao(c.id, t));
        if (r === "lancado") lancados++;
        if (r === "vinculado") vinculados++;
      }
    }
    await sql(`UPDATE pluggy_itens\nSET ultima_sync = NOW()\nWHERE usuario_id = $1\n  AND item_id = $2`, [uid, itemId]);
    return { banco, cartoes: contas.length, lancados, vinculados, estornados };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Erro desconhecido";
    await sql(`UPDATE pluggy_itens\nSET erro        = $3,\n    ultima_sync = NOW()\nWHERE usuario_id = $1\n  AND item_id = $2`, [uid, itemId, msg]);
    return { banco, cartoes: 0, lancados: 0, vinculados: 0, estornados: 0, erro: msg };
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
  if (await suprimentoIgual(uid, cartaoId, compra)) return "existe";
  const igual = await compraIgual(uid, cartaoId, compra);
  if (igual?.doBanco) return "existe";
  if (igual) {
    await sql(
      `UPDATE gastos
SET pluggy_id       = $3,
    cartao_id       = $4,
    forma_pagamento = 'credito'
WHERE usuario_id = $1
  AND id = $2`,
      [uid, igual.id, compra.chave, cartaoId],
    );
    return "vinculado";
  }
  const r = await sql(
    `INSERT INTO gastos (data, descricao, categoria, valor, forma_pagamento, cartao_id, parcelas, observacao, automatico, pluggy_id, usuario_id)
VALUES ($1, $2, $3, $4, 'credito', $5, $6, $7, TRUE, $8, $9)
ON CONFLICT DO NOTHING
RETURNING id`,
    [compra.data, compra.descricao, await categoria(uid, compra.descricao, compra.categoriaBanco), compra.valor, cartaoId, compra.parcelas, `Open Finance (${banco})`, compra.chave, uid],
  );
  return r.length ? "lancado" : "existe";
}

const DO_BANCO = "observacao LIKE 'Open Finance%'";

/**
 * Procura a mesma compra já lançada.
 * - À vista: mesmo valor, de 3 dias antes a 10 dias depois (muita gente lança uns dias depois).
 * - Parcelada: mesmo valor de parcela e parcelado também, a partir da data da compra até o fim das parcelas
 *   (quem lança à mão costuma lançar só as parcelas que faltam).
 * Devolve a lançada à mão (para ligar) ou uma que o próprio Open Finance já trouxe com outro nome (doBanco).
 */
async function compraIgual(uid: number, cartaoId: number, compra: NonNullable<ReturnType<typeof compraDaTransacao>>, excluir = 0) {
  const parcela = compra.valor / compra.parcelas;
  const [g] =
    compra.parcelas > 1
      ? await sql<{ id: number; doBanco: boolean }>(
          `SELECT id,
       (pluggy_id IS NOT NULL) AS "doBanco"
FROM gastos
WHERE usuario_id = $1
  AND (cartao_id = $2 OR (automatico AND forma_pagamento = 'credito'))
  AND parcelas > 1
  AND ABS(valor / parcelas - $3) <= 0.05
  AND data BETWEEN ($4::date - 5) AND ($4::date + $5::int * 31)
  AND (pluggy_id IS NULL OR pluggy_id LIKE 'compra:%' OR ${DO_BANCO})
  AND id <> $6
ORDER BY (pluggy_id IS NULL) DESC, ABS(data - $4::date), id
LIMIT 1`,
          [uid, cartaoId, parcela, compra.data, compra.parcelas, excluir],
        )
      : await sql<{ id: number; doBanco: boolean }>(
          `SELECT id,
       FALSE AS "doBanco"
FROM gastos
WHERE usuario_id = $1
  AND (cartao_id = $2 OR (automatico AND forma_pagamento = 'credito'))
  AND pluggy_id IS NULL
  AND parcelas = 1
  AND ABS(valor - $3) <= 0.05
  AND data BETWEEN ($4::date - 3) AND ($4::date + 10)
  AND id <> $5
ORDER BY ABS(data - $4::date), id
LIMIT 1`,
          [uid, cartaoId, compra.valor, compra.data, excluir],
        );
  return g ?? null;
}

/**
 * Compra feita para o trabalho já lançada em Suprimentos no mesmo cartão: não lança de novo como gasto pessoal.
 */
async function suprimentoIgual(uid: number, cartaoId: number, compra: NonNullable<ReturnType<typeof compraDaTransacao>>): Promise<boolean> {
  const parcela = compra.valor / compra.parcelas;
  const [s] =
    compra.parcelas > 1
      ? await sql(
          `SELECT 1
FROM suprimentos
WHERE usuario_id = $1
  AND cartao_id = $2
  AND parcelas > 1
  AND ABS(valor / parcelas - $3) <= 0.05
  AND data BETWEEN ($4::date - 5) AND ($4::date + $5::int * 31)
LIMIT 1`,
          [uid, cartaoId, parcela, compra.data, compra.parcelas],
        )
      : await sql(
          `SELECT 1
FROM suprimentos
WHERE usuario_id = $1
  AND cartao_id = $2
  AND parcelas = 1
  AND ABS(valor - $3) <= 0.05
  AND data BETWEEN ($4::date - 3) AND ($4::date + 10)
LIMIT 1`,
          [uid, cartaoId, compra.valor, compra.data],
        );
  return Boolean(s);
}

/**
 * Arruma duplicadas que o Open Finance trouxe antes desta regra: se existe a mesma compra lançada à mão,
 * fica a da pessoa (ligada ao banco) e sai a trazida; parcelada repetida com outro nome sai.
 */
async function limparDuplicadas(uid: number, cartaoId: number): Promise<number> {
  const trazidas = await sql<{ id: number; pluggy_id: string; data: string; valor: number; parcelas: number }>(
    `SELECT id,
       pluggy_id,
       TO_CHAR(data, 'YYYY-MM-DD') AS data,
       valor::float8               AS valor,
       parcelas
FROM gastos
WHERE usuario_id = $1
  AND cartao_id = $2
  AND automatico
  AND pluggy_id IS NOT NULL
  AND ${DO_BANCO}
ORDER BY id`,
    [uid, cartaoId],
  );
  let tiradas = 0;
  const vistas: typeof trazidas = [];
  for (const t of trazidas) {
    // parcelada repetida (o banco muda o nome entre as parcelas)
    const repetida =
      t.parcelas > 1 &&
      vistas.find(
        (v) =>
          v.parcelas === t.parcelas &&
          Math.abs(v.valor / v.parcelas - t.valor / t.parcelas) <= 0.05 &&
          Math.abs(new Date(v.data).getTime() - new Date(t.data).getTime()) <= 35 * 86400000,
      );
    if (repetida) {
      await sql(`DELETE FROM gastos\nWHERE usuario_id = $1\n  AND id = $2`, [uid, t.id]);
      tiradas++;
      continue;
    }
    const compra = { chave: t.pluggy_id, data: t.data, descricao: "", valor: t.valor, parcelas: t.parcelas, antiga: false, categoriaBanco: null };
    if (await suprimentoIgual(uid, cartaoId, compra)) {
      await sql(`DELETE FROM gastos\nWHERE usuario_id = $1\n  AND id = $2`, [uid, t.id]);
      tiradas++;
      continue;
    }
    const minha = await compraIgual(uid, cartaoId, compra, t.id);
    if (minha && !minha.doBanco) {
      await sql(`DELETE FROM gastos\nWHERE usuario_id = $1\n  AND id = $2`, [uid, t.id]);
      await sql(`UPDATE gastos\nSET pluggy_id = $3\nWHERE usuario_id = $1\n  AND id = $2`, [uid, minha.id, t.pluggy_id]);
      tiradas++;
    } else {
      vistas.push(t);
    }
  }
  return tiradas;
}

/** Primeiro o que a pessoa já usou para essa loja; senão a categoria do banco; senão o palpite pelo nome. */
async function categoria(uid: number, descricao: string, doBanco: string | null): Promise<string> {
  const palpite = await categoriaPara(uid, descricao);
  return palpite !== "Outros" ? palpite : (categoriaDoBanco(doBanco) ?? "Outros");
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** "3 compras novas lançadas, 2 que já estavam lançadas conferidas e 1 estorno descontado." */
export function resumoSync(r: Pick<ResultadoSync, "lancados" | "vinculados" | "estornados">): string {
  const partes = [
    r.lancados ? `${plural(r.lancados, "compra nova lançada", "compras novas lançadas")}` : "",
    r.vinculados ? `${plural(r.vinculados, "compra que já estava lançada foi conferida", "compras que já estavam lançadas foram conferidas")}` : "",
    r.estornados ? `${plural(r.estornados, "compra estornada saiu", "compras estornadas saíram")}` : "",
  ].filter(Boolean);
  if (!partes.length) return "Tudo em dia. Nenhuma compra nova.";
  const t = partes.length > 1 ? `${partes.slice(0, -1).join(", ")} e ${partes[partes.length - 1]}` : partes[0];
  return `${t[0].toUpperCase()}${t.slice(1)}.`;
}

/**
 * O banco só mostra como "usado" a fatura aberta e as parcelas futuras: as faturas que já venceram estão pagas.
 * Sem isso, as parcelas antigas trazidas pelo Open Finance contariam como dívida em faturas antigas.
 */
async function marcarFaturasVencidasComoPagas(cartaoId: number) {
  const [c] = await sql<{ dia_fechamento: number; dia_vencimento: number }>(
    `SELECT dia_fechamento,
       dia_vencimento
FROM cartoes
WHERE id = $1`,
    [cartaoId],
  );
  if (!c) return;
  const hoje = dataLocal(new Date().toISOString());
  const atual = competenciaAtual(hoje, c.dia_fechamento, c.dia_vencimento);
  for (let i = 1; i <= 24; i++) {
    const comp = somaMes(atual, -i);
    const { vencimento } = datasFatura(comp, c.dia_fechamento, c.dia_vencimento);
    if (vencimento >= hoje) continue;
    await sql(`INSERT INTO faturas_pagas (cartao_id, competencia, pago_em)\nVALUES ($1, $2, $3)\nON CONFLICT DO NOTHING`, [cartaoId, `${comp}-01`, vencimento]);
  }
}

/** Usada pela rotina diária: sincroniza todas as conexões. */
export async function sincronizarTodos(): Promise<ResultadoSync[]> {
  if (!openFinanceConfigurado()) return [];
  const itens = await sql<{ usuario_id: number; item_id: string }>(`SELECT usuario_id,\n       item_id\nFROM pluggy_itens\nORDER BY id`);
  const r: ResultadoSync[] = [];
  for (const i of itens) r.push(await sincronizarItem(i.usuario_id, i.item_id));
  return r;
}
