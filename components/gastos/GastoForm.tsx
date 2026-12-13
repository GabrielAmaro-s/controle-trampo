"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { salvarGasto, salvarSuprimento } from "@/app/gastos/actions";
import { FORMAS, CATEGORIAS, CATEGORIAS_EMPRESA, competencia, datasFatura, mesCurto, valorParcela } from "@/lib/fatura";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dataBR = (iso: string) => iso.split("-").reverse().join("/");

function parse(v: string): number {
  let s = v.trim().replace(/[R$\s]/g, "");
  if (!s) return 0;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

export type CartaoOpcao = {
  id: number;
  nome: string;
  dia_fechamento: number;
  dia_vencimento: number;
  limite: number | null;
  comp_atual: string;
  fatura_atual: number;
  em_aberto: number;
};

export type GastoEdicao = {
  id: number;
  data: string;
  descricao: string;
  categoria: string;
  valor: number;
  forma_pagamento: string;
  cartao_id: number | null;
  parcelas: number;
  observacao: string | null;
  fornecedor?: string | null;
  quantidade?: number;
};

type Props = {
  modo?: "pessoal" | "empresa";
  fornecedores?: string[];
  gasto?: GastoEdicao;
  hoje: string;
  cartoes: CartaoOpcao[];
  categoriasUsadas: string[];
  descricoes: string[];
  formaPadrao: string;
};

const fmt2 = (n: number) => (Math.round(n * 100) / 100).toFixed(2).replace(".", ",");
const fmtQtd = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");

export default function GastoForm({ gasto, hoje, cartoes, categoriasUsadas, descricoes, formaPadrao, modo = "pessoal", fornecedores = [] }: Props) {
  const empresa = modo === "empresa";
  const [estado, acao, enviando] = useActionState(empresa ? salvarSuprimento : salvarGasto, {});
  const [qtd, setQtd] = useState(gasto?.quantidade ? fmtQtd(gasto.quantidade) : "1");
  const [unit, setUnit] = useState(gasto && gasto.quantidade ? fmt2(gasto.valor / gasto.quantidade) : "");
  const [data, setData] = useState(gasto?.data ?? hoje);
  const [valor, setValor] = useState(gasto ? gasto.valor.toFixed(2).replace(".", ",") : "");
  const [forma, setForma] = useState(gasto?.forma_pagamento ?? formaPadrao);
  const [cartaoId, setCartaoId] = useState<number | "">(gasto?.cartao_id ?? (cartoes.length === 1 ? cartoes[0].id : ""));
  const [parcelas, setParcelas] = useState(gasto?.parcelas ?? 1);
  const [categoria, setCategoria] = useState(gasto?.categoria ?? "");

  const categorias = useMemo(() => {
    const base = empresa ? CATEGORIAS_EMPRESA : CATEGORIAS;
    const extras = categoriasUsadas.filter((c) => !base.includes(c));
    return [...base.filter((c) => c !== "Outros"), ...extras, "Outros"];
  }, [categoriasUsadas, empresa]);

  const cartao = cartoes.find((c) => c.id === cartaoId);
  const total = parse(valor);

  const previa = useMemo(() => {
    if (forma !== "credito" || !cartao || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return null;
    const lista = Array.from({ length: parcelas }, (_, i) => {
      const comp = competencia(data, cartao.dia_fechamento, cartao.dia_vencimento, i);
      return { comp, valor: total ? valorParcela(total, parcelas, i) : 0, venc: datasFatura(comp, cartao.dia_fechamento, cartao.dia_vencimento).vencimento };
    });
    return lista;
  }, [forma, cartao, data, parcelas, total]);

  const naFaturaAtual = previa?.find((p) => p.comp === cartao?.comp_atual)?.valor ?? 0;

  return (
    <form action={acao} className="card form">
      {gasto && <input type="hidden" name="id" value={gasto.id} />}

      {empresa ? (
        <>
          <div className="grid2 data-cliente">
            <label>
              O que foi comprado
              <input name="descricao" list="lista-desc-gastos" defaultValue={gasto?.descricao} placeholder="Ex.: Pasta térmica, chave Philips, pendrives" required autoComplete="off" autoFocus={!gasto} />
            </label>
            <label>
              Data
              <input type="date" name="data" value={data} onChange={(e) => setData(e.target.value)} required />
            </label>
          </div>
          <div className="grid3 compacto">
            <label>
              Quantidade
              <input
                name="quantidade"
                inputMode="decimal"
                value={qtd}
                onChange={(e) => {
                  setQtd(e.target.value);
                  const q = parse(e.target.value), u = parse(unit);
                  if (q > 0 && u > 0) setValor(fmt2(q * u));
                }}
              />
            </label>
            <label>
              Valor unitário
              <input
                inputMode="decimal"
                placeholder="0,00"
                value={unit}
                onChange={(e) => {
                  setUnit(e.target.value);
                  const q = parse(qtd) || 1, u = parse(e.target.value);
                  setValor(u ? fmt2(q * u) : "");
                }}
              />
            </label>
            <label>
              Valor total
              <input
                name="valor"
                inputMode="decimal"
                placeholder="0,00"
                value={valor}
                required
                className="valor-grande"
                onChange={(e) => {
                  setValor(e.target.value);
                  const q = parse(qtd) || 1, t = parse(e.target.value);
                  setUnit(t ? fmt2(t / q) : "");
                }}
              />
            </label>
          </div>
          <label>
            Fornecedor / loja <span className="muted">(opcional)</span>
            <input name="fornecedor" list="lista-fornecedores" defaultValue={gasto?.fornecedor ?? ""} placeholder="Ex.: Kabum, Mercado Livre, loja do centro" autoComplete="off" />
          </label>
        </>
      ) : (
        <>
          <div className="grid2 compacto">
            <label>
              Valor
              <input name="valor" inputMode="decimal" placeholder="0,00" value={valor} onChange={(e) => setValor(e.target.value)} required autoFocus={!gasto} className="valor-grande" />
            </label>
            <label>
              Data
              <input type="date" name="data" value={data} onChange={(e) => setData(e.target.value)} required />
            </label>
          </div>

          <label>
            Descrição
            <input name="descricao" list="lista-desc-gastos" defaultValue={gasto?.descricao} placeholder="Ex.: Mercado, Uber, Netflix" required autoComplete="off" />
          </label>
        </>
      )}

      <div className="campo">
        <span className="rotulo">Categoria</span>
        <div className="chips-escolha">
          {categorias.map((c) => (
            <button type="button" key={c} className={`chip ${categoria === c ? "ativo" : ""}`} onClick={() => setCategoria(c)}>
              {c}
            </button>
          ))}
        </div>
        <input name="categoria" value={categoria} onChange={(e) => setCategoria(e.target.value)} placeholder="Ou digite uma categoria nova" />
        {empresa && categoria === "Peças para estoque" && (
          <p className="dica">
            Use para peças compradas para ter em estoque. Se a peça foi comprada para um serviço específico, lance o custo dentro do próprio serviço, senão ela conta duas vezes.
          </p>
        )}
      </div>

      <div className="campo">
        <span className="rotulo">Forma de pagamento</span>
        <div className="segmentado">
          {FORMAS.map((f) => (
            <button type="button" key={f.id} className={forma === f.id ? "ativo" : ""} onClick={() => setForma(f.id)}>
              {f.nome}
            </button>
          ))}
        </div>
        <input type="hidden" name="forma_pagamento" value={forma} />
      </div>

      {forma === "credito" && (
        <fieldset>
          <legend>Cartão de crédito</legend>
          {cartoes.length === 0 ? (
            <p className="dica">
              Nenhum cartão cadastrado. <Link href="/gastos/cartoes" className="sublinhado">Cadastre um cartão</Link> para as compras irem somando na fatura.
            </p>
          ) : (
            <>
              <div className="cartoes-escolha">
                {cartoes.map((c) => (
                  <button type="button" key={c.id} className={`cartao-opcao ${cartaoId === c.id ? "ativo" : ""}`} onClick={() => setCartaoId(c.id)}>
                    <strong>{c.nome}</strong>
                    <span>Fatura de {mesCurto(c.comp_atual)}: {brl.format(c.fatura_atual)}</span>
                    {c.limite ? <span className="muted">Disponível {brl.format(Math.max(0, c.limite - c.em_aberto))}</span> : null}
                  </button>
                ))}
              </div>
              <input type="hidden" name="cartao_id" value={cartaoId} />
              <label className="parcelas">
                Parcelas
                <select name="parcelas" value={parcelas} onChange={(e) => setParcelas(Number(e.target.value))}>
                  {Array.from({ length: 24 }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n === 1 ? "À vista (1x)" : `${n}x${total ? ` de ${brl.format(total / n)}` : ""}`}
                    </option>
                  ))}
                </select>
              </label>
              {previa && cartao && (
                <div className="previa-fatura">
                  {parcelas === 1 ? (
                    <p>
                      Vai para a <b>fatura de {mesCurto(previa[0].comp)}</b>, que vence em {dataBR(previa[0].venc)}.
                    </p>
                  ) : (
                    <p>
                      {parcelas} parcelas, da <b>fatura de {mesCurto(previa[0].comp)}</b> até a de <b>{mesCurto(previa[previa.length - 1].comp)}</b>.
                    </p>
                  )}
                  {!gasto && naFaturaAtual > 0 && (
                    <p>
                      A fatura aberta do {cartao.nome} vai de {brl.format(cartao.fatura_atual)} para <b>{brl.format(cartao.fatura_atual + naFaturaAtual)}</b>.
                    </p>
                  )}
                  {!gasto && cartao.limite ? (
                    <p className={cartao.em_aberto + total > cartao.limite ? "neg" : "muted"}>
                      Limite usado depois desta compra: {brl.format(cartao.em_aberto + total)} de {brl.format(cartao.limite)}.
                    </p>
                  ) : null}
                </div>
              )}
            </>
          )}
        </fieldset>
      )}

      <label>
        Observação
        <textarea name="observacao" rows={2} defaultValue={gasto?.observacao ?? ""} placeholder="Opcional" />
      </label>

      {estado?.erro && <p className="erro">{estado.erro}</p>}

      <div className="acoes">
        <button type="submit" className="btn primario" disabled={enviando}>
          {enviando ? "Salvando..." : gasto ? "Salvar alterações" : empresa ? "Salvar suprimento" : "Salvar gasto"}
        </button>
        {!gasto && (
          <button type="submit" name="continuar" value="1" className="btn" disabled={enviando}>
            Salvar e lançar outro
          </button>
        )}
      </div>

      <datalist id="lista-desc-gastos">{descricoes.map((d) => <option key={d} value={d} />)}</datalist>
      {empresa && <datalist id="lista-fornecedores">{fornecedores.map((f) => <option key={f} value={f} />)}</datalist>}
    </form>
  );
}
