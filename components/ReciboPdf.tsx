import type * as ReactPdf from "@react-pdf/renderer";
import type { DadosEmissor } from "@/lib/recibo";
import { documentoFormatado } from "@/lib/cpf";

export type DadosRecibo = {
  numero: number;
  emissao: string; // YYYY-MM-DD
  emissor: DadosEmissor;
  servico: {
    data: string;
    cliente: string;
    cpf?: string | null;
    descricao: string;
    equipamento: string | null;
    peca: string | null;
    valor_peca: number;
    valor_servico: number;
    total: number;
    pago: boolean;
    observacao: string | null;
  };
  extenso: string;
  pix?: { qr: string; copiaCola: string; chave: string } | null;
};

const VERDE = "#0f766e";
const ESCURO = "#0f172a";
const CINZA = "#64748b";
const LINHA = "#e2e8f0";

const brl = (v: number) => "R$ " + v.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const dataBR = (iso: string) => iso.split("-").reverse().join("/");
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const dataExtenso = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
};
const somaDias = (iso: string, n: number) => {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/**
 * O modelo recebe a biblioteca de PDF como parâmetro em vez de importá-la:
 * assim ela só é carregada depois de as fontes serem registradas (ver lib/pdf-fontes.ts).
 */
export function criarReciboPdf(R: typeof ReactPdf) {
  const { Document, Page, View, Text, StyleSheet, Svg, Rect, Path, Defs, LinearGradient, Stop, Font, Image } = R;
  // sem hifenização automática: palavras só quebram inteiras
  Font.registerHyphenationCallback((palavra) => [palavra]);

const s = StyleSheet.create({
  pagina: { paddingTop: 40, paddingBottom: 56, paddingHorizontal: 46, fontFamily: "Helvetica", fontSize: 10, color: ESCURO, lineHeight: 1.4 },
  topo: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  emissorNome: { fontFamily: "Helvetica-Bold", fontSize: 17, lineHeight: 1.2, marginBottom: 4 },
  emissorInfo: { color: CINZA, fontSize: 9.5 },
  caixaTitulo: { alignItems: "flex-end", maxWidth: 210, marginLeft: 16 },
  titulo: { fontFamily: "Helvetica-Bold", fontSize: 20, color: VERDE, letterSpacing: 1, lineHeight: 1.15, marginBottom: 6, textAlign: "right" },
  numero: { fontFamily: "Helvetica-Bold", fontSize: 11, lineHeight: 1.2 },
  pequeno: { fontSize: 9, color: CINZA },
  faixa: { height: 3, backgroundColor: VERDE, marginTop: 16, marginBottom: 18, borderRadius: 2 },
  grade: { flexDirection: "row", gap: 12, marginBottom: 18 },
  campo: { flexGrow: 1, flexBasis: 0, backgroundColor: "#f8fafc", borderRadius: 6, padding: 10, borderWidth: 1, borderColor: LINHA },
  rotulo: { fontSize: 8, color: CINZA, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 3 },
  valorCampo: { fontFamily: "Helvetica-Bold", fontSize: 11 },
  tabela: { borderWidth: 1, borderColor: LINHA, borderRadius: 6 },
  linhaCab: { flexDirection: "row", backgroundColor: "#f1f5f9", paddingVertical: 7, paddingHorizontal: 10, borderTopLeftRadius: 6, borderTopRightRadius: 6 },
  linha: { flexDirection: "row", paddingVertical: 9, paddingHorizontal: 10, borderTopWidth: 1, borderTopColor: LINHA },
  colDesc: { flexGrow: 1, flexBasis: 0 },
  colValor: { width: 110, textAlign: "right" },
  cab: { fontSize: 8, color: CINZA, textTransform: "uppercase", letterSpacing: 0.6, fontFamily: "Helvetica-Bold" },
  itemTitulo: { fontFamily: "Helvetica-Bold" },
  itemSub: { fontSize: 9, color: CINZA },
  total: { flexDirection: "row", paddingVertical: 11, paddingHorizontal: 10, borderTopWidth: 1, borderTopColor: LINHA, backgroundColor: "#f0fdfa", borderBottomLeftRadius: 6, borderBottomRightRadius: 6 },
  totalTxt: { fontFamily: "Helvetica-Bold", fontSize: 13 },
  selo: { alignSelf: "flex-start", fontFamily: "Helvetica-Bold", fontSize: 8.5, paddingVertical: 3, paddingHorizontal: 8, borderRadius: 10, marginTop: 4, letterSpacing: 0.5 },
  declaracao: { marginTop: 16, fontSize: 10.5, lineHeight: 1.55 },
  obs: { marginTop: 12, fontSize: 9.5, color: "#334155" },
  pix: { marginTop: 16, flexDirection: "row", gap: 14, alignItems: "center", borderWidth: 1, borderColor: "#e2e8f0", borderRadius: 8, padding: 12 },
  pixQr: { width: 96, height: 96 },
  pixH: { fontFamily: "Helvetica-Bold", fontSize: 12, color: "#0f172a", marginBottom: 3 },
  pixTxt: { fontSize: 9, color: "#334155", lineHeight: 1.45 },
  pixCodigo: { fontSize: 6.5, color: "#64748b", marginTop: 5, lineHeight: 1.3 },
  garantia: { marginTop: 18, borderWidth: 1, borderColor: "#99f6e4", backgroundColor: "#f0fdfa", borderRadius: 8, padding: 12 },
  garantiaTitulo: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 },
  garantiaH: { fontFamily: "Helvetica-Bold", fontSize: 12, color: VERDE },
  garantiaTxt: { fontSize: 9, color: "#334155", lineHeight: 1.5 },
  assinaturas: { marginTop: 40, alignItems: "center" },
  localData: { marginBottom: 34, fontSize: 10 },
  assinaturaImg: { width: 200, height: 66, objectFit: "contain", marginTop: -26, marginBottom: -24 },
  traco: { width: 260, borderTopWidth: 1, borderTopColor: ESCURO, marginBottom: 4 },
  tracoComAssinatura: { marginBottom: 26 },
  rodape: { position: "absolute", bottom: 24, left: 46, right: 46, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: "#94a3b8" },
});

function Escudo() {
  return (
    <Svg width={14} height={16} viewBox="0 0 24 28">
      <Path d="M12 1 L22 5 V13 C22 20 17.5 25 12 27 C6.5 25 2 20 2 13 V5 Z" fill={VERDE} />
      <Path d="M7.5 14 L10.8 17.3 L16.8 10.8" stroke="#ffffff" strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function MiniLogo() {
  return (
    <Svg width={9} height={9} viewBox="0 0 64 64">
      <Defs>
        <LinearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#14b8a6" />
          <Stop offset="1" stopColor="#0f5f58" />
        </LinearGradient>
      </Defs>
      <Rect width="64" height="64" rx="16" fill="url(#g)" />
      <Path d="M15 46V27.5a6.5 6.5 0 0 1 13 0V46M28 27.5a6.5 6.5 0 0 1 13 0V33l9-12" fill="none" stroke="#fff" strokeWidth={5.2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M43.5 19.5h7.5v7.5" fill="none" stroke="#fff" strokeWidth={5.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function ReciboPdf({ numero, emissao, emissor, servico, extenso, pix }: DadosRecibo) {
  const num = String(numero).padStart(4, "0");
  const titulo = emissor.titulo.trim() || (servico.pago ? "RECIBO" : "COMPROVANTE");
  const tamTitulo = titulo.length <= 12 ? 20 : titulo.length <= 20 ? 16 : 13;
  const fimGarantia = somaDias(servico.data, emissor.garantia_dias);
  const contato = [emissor.documento && documentoFormatado(emissor.documento), emissor.telefone, emissor.email]
    .filter(Boolean)
    .join("  ·  ");
  const nomeEmissor = emissor.nome || "Prestador de serviço";

  return (
    <Document title={`${titulo} ${num} - ${servico.cliente}`} author={nomeEmissor} creator="myControl" producer="myControl" language="pt-BR">
      <Page size="A4" style={s.pagina}>
        <View style={s.topo}>
          <View style={{ maxWidth: 330 }}>
            <Text style={s.emissorNome}>{nomeEmissor}</Text>
            {contato ? <Text style={s.emissorInfo}>{contato}</Text> : null}
            {emissor.endereco ? <Text style={s.emissorInfo}>{emissor.endereco}</Text> : null}
          </View>
          <View style={s.caixaTitulo}>
            <Text style={[s.titulo, { fontSize: tamTitulo, letterSpacing: emissor.titulo.trim() ? 0.2 : 1 }]}>{titulo}</Text>
            <Text style={s.numero}>Nº {num}</Text>
            <Text style={s.pequeno}>Emitido em {dataBR(emissao)}</Text>
          </View>
        </View>

        <View style={s.faixa} />

        <View style={s.grade}>
          <View style={s.campo}>
            <Text style={s.rotulo}>Cliente</Text>
            <Text style={s.valorCampo}>{servico.cliente}</Text>
            {servico.cpf ? <Text style={s.pequeno}>{servico.cpf.length > 14 ? "CNPJ" : "CPF"} {servico.cpf}</Text> : null}
          </View>
          {servico.equipamento ? (
            <View style={s.campo}>
              <Text style={s.rotulo}>Equipamento</Text>
              <Text style={s.valorCampo}>{servico.equipamento}</Text>
            </View>
          ) : null}
          <View style={[s.campo, { flexGrow: 0, flexBasis: 120 }]}>
            <Text style={s.rotulo}>Data do serviço</Text>
            <Text style={s.valorCampo}>{dataBR(servico.data)}</Text>
          </View>
        </View>

        <View style={s.tabela}>
          <View style={s.linhaCab}>
            <Text style={[s.colDesc, s.cab]}>Descrição</Text>
            <Text style={[s.colValor, s.cab]}>Valor</Text>
          </View>
          {servico.valor_servico > 0 || !servico.peca ? (
            <View style={s.linha}>
              <View style={s.colDesc}>
                <Text style={s.itemTitulo}>{servico.descricao}</Text>
                <Text style={s.itemSub}>Mão de obra</Text>
              </View>
              <Text style={s.colValor}>{brl(servico.valor_servico)}</Text>
            </View>
          ) : null}
          {servico.peca ? (
            <View style={s.linha}>
              <View style={s.colDesc}>
                <Text style={s.itemTitulo}>{servico.peca}</Text>
                <Text style={s.itemSub}>{servico.valor_servico > 0 ? "Peça" : `Peça · ${servico.descricao}`}</Text>
              </View>
              <Text style={s.colValor}>{brl(servico.valor_peca)}</Text>
            </View>
          ) : null}
          <View style={s.total}>
            <Text style={[s.colDesc, s.totalTxt]}>Total</Text>
            <Text style={[s.colValor, s.totalTxt]}>{brl(servico.total)}</Text>
          </View>
        </View>

        <Text style={[s.selo, servico.pago ? { backgroundColor: "#d1fae5", color: "#047857" } : { backgroundColor: "#fef3c7", color: "#b45309" }]}>
          {servico.pago ? "PAGO" : "A RECEBER"}
        </Text>

        <Text style={s.declaracao}>
          {servico.pago ? (
            <>
              Recebi de <Text style={{ fontFamily: "Helvetica-Bold" }}>{servico.cliente}</Text>
              {servico.cpf ? `, ${servico.cpf.length > 14 ? "CNPJ" : "CPF"} ${servico.cpf},` : ""} a importância de{" "}
              <Text style={{ fontFamily: "Helvetica-Bold" }}>{brl(servico.total)}</Text> ({extenso}), referente aos serviços descritos acima.
            </>
          ) : (
            <>
              Serviço prestado a <Text style={{ fontFamily: "Helvetica-Bold" }}>{servico.cliente}</Text>
              {servico.cpf ? `, ${servico.cpf.length > 14 ? "CNPJ" : "CPF"} ${servico.cpf}` : ""}, no valor de{" "}
              <Text style={{ fontFamily: "Helvetica-Bold" }}>{brl(servico.total)}</Text> ({extenso}), ainda a pagar.
            </>
          )}
        </Text>

        {servico.observacao ? <Text style={s.obs}>Observação: {servico.observacao}</Text> : null}

        {pix ? (
          <View style={s.pix} wrap={false}>
            <Image src={pix.qr} style={s.pixQr} />
            <View style={{ flex: 1 }}>
              <Text style={s.pixH}>Pague com Pix</Text>
              <Text style={s.pixTxt}>{`Abra o app do banco, escolha Pix e depois Ler QR Code. O valor de ${brl(servico.total)} já vem preenchido.`}</Text>
              <Text style={[s.pixTxt, { marginTop: 4 }]}>Chave: {pix.chave}</Text>
              <Text style={s.pixCodigo}>{pix.copiaCola.match(/.{1,72}/g)?.join("\n")}</Text>
            </View>
          </View>
        ) : null}

        {emissor.garantia_dias > 0 ? (
          <View style={s.garantia} wrap={false}>
            <View style={s.garantiaTitulo}>
              <Escudo />
              <Text style={s.garantiaH}>Garantia de {emissor.garantia_dias} dias</Text>
            </View>
            <Text style={[s.garantiaTxt, { fontFamily: "Helvetica-Bold", marginBottom: 3 }]}>
              Válida de {dataBR(servico.data)} até {dataBR(fimGarantia)}
              {servico.equipamento ? `, para o equipamento ${servico.equipamento}` : ""}.
            </Text>
            <Text style={s.garantiaTxt}>{emissor.garantia_texto}</Text>
          </View>
        ) : null}

        <View style={s.assinaturas} wrap={false}>
          <Text style={s.localData}>
            {emissor.cidade ? `${emissor.cidade}, ` : ""}
            {dataExtenso(emissao)}.
          </Text>
          {emissor.assinatura ? <Image src={emissor.assinatura} style={s.assinaturaImg} /> : null}
          <View style={emissor.assinatura ? [s.traco, s.tracoComAssinatura] : s.traco} />
          <Text style={{ fontFamily: "Helvetica-Bold" }}>{nomeEmissor}</Text>
          {emissor.documento ? <Text style={s.pequeno}>{contato.split("  ·  ")[0]}</Text> : null}
        </View>

        <View style={s.rodape} fixed>
          <Text>
            {titulo} Nº {num} · {servico.cliente}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
            <MiniLogo />
            <Text>Emitido com myControl</Text>
          </View>
        </View>
      </Page>
    </Document>
  );
}

  return ReciboPdf;
}
