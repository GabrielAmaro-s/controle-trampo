import { createHash, randomBytes } from "node:crypto";
import { sql } from "@/lib/db";
import { hoje } from "@/lib/format";

/** Chave que o atalho do iPhone manda. Só o hash fica no banco. */
export function novaChave(): string {
  return "mc_" + randomBytes(24).toString("base64url");
}

export const hashChave = (chave: string) => createHash("sha256").update(chave.trim()).digest("hex");

export async function usuarioDaChave(chave: string | null | undefined) {
  if (!chave || !/^mc_[A-Za-z0-9_-]{20,}$/.test(chave.trim())) return null;
  const [u] = await sql<{ id: number; modulos: string }>(
    `UPDATE integracao_tokens AS t
SET usado_em = NOW()
FROM usuarios AS u
WHERE t.token_hash = $1
  AND u.id = t.usuario_id
RETURNING u.id,
          u.modulos`,
    [hashChave(chave)],
  );
  return u ?? null;
}

/** Aceita "R$ 1.234,56", "1234,56", "1,234.56", "12.5" ou número. */
export function lerValor(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : null;
  if (typeof v !== "string") return null;
  let s = v.replace(/[^\d.,]/g, "");
  if (!s) return null;
  const virg = s.lastIndexOf(","), ponto = s.lastIndexOf(".");
  if (virg >= 0 && ponto >= 0) s = virg > ponto ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else if (virg >= 0) s = s.replace(/,(?=.*,)/g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = Math.abs(Number(s));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

const PALAVRAS: [string, RegExp][] = [
  ["Transporte", /\b(uber|99 ?(app|pop|taxi)?|cabify|posto|shell|ipiranga|petrobras|br mania|combustiv|estacionamento|pedagio|sem parar|veloe|conectcar|onibus|passagem)\b/],
  ["Alimentação", /\b(ifood|rappi|ze delivery|restaurante|lanche|lancheria|pizzaria|pizza|burger|mc ?donald|bk|subway|padaria|cafe|cafeteria|bar|churrascaria|sorveteria|acai|confeitaria|doceria)\b/],
  ["Mercado", /\b(mercado|supermercado|atacad|zaffari|carrefour|assai|nacional|stok|macro|hortifruti|fruteira|acougue)\b/],
  ["Saúde", /\b(farmacia|drogaria|droga ?raia|panvel|sao joao|pague menos|clinica|laboratorio|hospital|odonto|dentista|otica)\b/],
  ["Assinaturas", /\b(netflix|spotify|disney|hbo max|hbo|prime video|amazon prime|youtube|apple\.com|icloud|google|deezer|globoplay|chatgpt|openai|claude|anthropic|microsoft|adobe)\b/],
  ["Compras", /\b(amazon|mercado ?livre|mercadolivre|shopee|shein|aliexpress|magalu|magazine|americanas|renner|riachuelo|c&a|cea|zara|centauro|decathlon|kabum)\b/],
  ["Lazer", /\b(cinema|cinemark|ingresso|sympla|eventim|teatro|show|steam|playstation|xbox|nintendo|parque)\b/],
  ["Contas da casa", /\b(ceee|equatorial|cpfl|sanep|corsan|claro|vivo|tim|internet|gas)\b/],
  ["Educação", /\b(livraria|saraiva|curso|udemy|alura|escola|faculdade|universidade|papelaria)\b/],
];

/** Categoria só pelas palavras-chave (sem consultar o histórico). */
export const categoriaPorPalavras = (descricao: string) => PALAVRAS.find(([, re]) => re.test(semAcento(descricao)))?.[0] ?? "Outros";

/** Categoria: primeiro o que a pessoa já usou para esse lugar, depois palavras-chave. */
export async function categoriaPara(uid: number, descricao: string): Promise<string> {
  const [antes] = await sql<{ categoria: string }>(
    `SELECT categoria
FROM gastos
WHERE usuario_id = $1
  AND LOWER(TRIM(descricao)) = LOWER(TRIM($2))
ORDER BY automatico,
         id DESC
LIMIT 1`,
    [uid, descricao],
  );
  if (antes) return antes.categoria;
  const d = semAcento(descricao);
  return PALAVRAS.find(([, re]) => re.test(d))?.[0] ?? "Outros";
}

const IGNORAR = new Set(["cartao", "card", "credito", "debito", "credit", "debit", "visa", "master", "mastercard", "elo", "black", "gold", "platinum", "international", "internacional"]);
const palavras = (s: string) => semAcento(s).split(/[^a-z0-9]+/).filter((p) => p.length >= 3 && !IGNORAR.has(p));

/** Acha o cartão cadastrado cujo nome bate com o nome do cartão na Carteira do iPhone. */
export async function cartaoPara(uid: number, nomeCarteira: string) {
  if (!nomeCarteira.trim()) return null;
  const cartoes = await sql<{ id: number; nome: string }>(
    `SELECT id,
       nome
FROM cartoes
WHERE usuario_id = $1
  AND ativo
ORDER BY id`,
    [uid],
  );
  const alvo = semAcento(nomeCarteira);
  const pa = new Set(palavras(nomeCarteira));
  let melhor: { id: number; nome: string; pontos: number } | null = null;
  for (const c of cartoes) {
    const n = semAcento(c.nome);
    let pontos = 0;
    if (n === alvo) pontos = 100;
    else if (alvo.includes(n) || n.includes(alvo)) pontos = 50;
    else pontos = palavras(c.nome).filter((p) => pa.has(p)).length * 10;
    if (pontos > 0 && (!melhor || pontos > melhor.pontos)) melhor = { ...c, pontos };
  }
  return melhor;
}

export type Recebido = { id: number; duplicado: boolean; valor: number; descricao: string; categoria: string; cartao: string | null; forma: string };

const curto = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Registra uma compra vinda do atalho. Repetições em 3 minutos não duplicam. */
export async function registrarTransacao(uid: number, corpo: Record<string, unknown>): Promise<Recebido | { erro: string }> {
  const valor = lerValor(corpo.valor ?? corpo.quantia ?? corpo.amount);
  if (!valor) return { erro: "Valor da compra não veio ou é inválido." };
  if (valor > 1_000_000) return { erro: "Valor alto demais para lançar automático." };
  const descricao = curto(corpo.estabelecimento ?? corpo.comerciante ?? corpo.merchant ?? corpo.descricao, 120) || "Compra no cartão";
  const nomeCartao = curto(corpo.cartao ?? corpo.card, 80);

  const cartao = await cartaoPara(uid, nomeCartao);
  const forma = cartao ? "credito" : "debito";
  const categoria = await categoriaPara(uid, descricao);
  const obs = nomeCartao && !cartao ? `Pelo iPhone · cartão na Carteira: ${nomeCartao}` : "Pelo iPhone";

  const [repetido] = await sql<{ id: number }>(
    `SELECT id
FROM gastos
WHERE usuario_id = $1
  AND automatico
  AND valor = $2
  AND LOWER(descricao) = LOWER($3)
  AND criado_em > NOW() - INTERVAL '3 minutes'
LIMIT 1`,
    [uid, valor, descricao],
  );
  if (repetido) return { id: repetido.id, duplicado: true, valor, descricao, categoria, cartao: cartao?.nome ?? null, forma };

  const [novo] = await sql<{ id: number }>(
    `INSERT INTO gastos (data, descricao, categoria, valor, forma_pagamento, cartao_id, parcelas, observacao, automatico, usuario_id)
VALUES ($1, $2, $3, $4, $5, $6, 1, $7, TRUE, $8)
RETURNING id`,
    [hoje(), descricao, categoria, valor, forma, cartao?.id ?? null, obs, uid],
  );
  return { id: novo.id, duplicado: false, valor, descricao, categoria, cartao: cartao?.nome ?? null, forma };
}

export async function estadoIntegracao(uid: number) {
  const [t] = await sql<{ criado: string; usado: string | null }>(
    `SELECT TO_CHAR(criado_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY') AS criado,
       TO_CHAR(usado_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY "às" HH24:MI') AS usado
FROM integracao_tokens
WHERE usuario_id = $1`,
    [uid],
  );
  const recentes = await sql<{ id: number; data: string; descricao: string; valor: number; categoria: string; cartao: string | null; forma: string }>(
    `SELECT g.id,
       TO_CHAR(g.data, 'YYYY-MM-DD') AS data,
       g.descricao,
       g.valor::float8               AS valor,
       g.categoria,
       c.nome                        AS cartao,
       g.forma_pagamento             AS forma
FROM gastos AS g
LEFT JOIN cartoes AS c
       ON c.id = g.cartao_id
WHERE g.usuario_id = $1
  AND g.automatico
ORDER BY g.id DESC
LIMIT 5`,
    [uid],
  );
  return { ativa: !!t, criado: t?.criado ?? null, usado: t?.usado ?? null, recentes };
}

/** Cartão ativo mais usado nos últimos 90 dias (ou o primeiro cadastrado). */
export async function cartaoMaisUsado(uid: number) {
  const [c] = await sql<{ id: number; nome: string }>(
    `SELECT c.id,
       c.nome
FROM cartoes AS c
LEFT JOIN gastos AS g
       ON g.cartao_id = c.id
      AND g.data > CURRENT_DATE - 90
WHERE c.usuario_id = $1
  AND c.ativo
GROUP BY c.id,
         c.nome
ORDER BY COUNT(g.id) DESC,
         c.id
LIMIT 1`,
    [uid],
  );
  return c ?? null;
}
