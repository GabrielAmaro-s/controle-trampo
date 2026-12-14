import type * as ReactPdf from "@react-pdf/renderer";
import type { DadosEmissor } from "@/lib/recibo";
import type { Orcamento } from "@/lib/orcamentos";

const VERDE = "#0f766e";
const ESCURO = "#0f172a";
const CINZA = "#64748b";
const LINHA = "#e2e8f0";
const brl = (v: number) => "R$ " + v.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const dataBR = (iso: string) => iso.split("-").reverse().join("/");

/** Recebe a biblioteca de PDF como parâmetro (mesmo motivo do ReciboPdf: fontes registradas antes). */
export function criarOrcamentoPdf(R: typeof ReactPdf) {
  const { Document, Page, View, Text, StyleSheet, Font } = R;
  Font.registerHyphenationCallback((palavra) => [palavra]);

  const s = StyleSheet.create({
    pagina: { paddingTop: 40, paddingBottom: 56, paddingHorizontal: 46, fontFamily: "Helvetica", fontSize: 10, color: ESCURO, lineHeight: 1.4 },
    topo: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
    emissorNome: { fontFamily: "Helvetica-Bold", fontSize: 17, lineHeight: 1.2, marginBottom: 4 },
    emissorInfo: { color: CINZA, fontSize: 9.5 },
    caixaTitulo: { alignItems: "flex-end", marginLeft: 16 },
    titulo: { fontFamily: "Helvetica-Bold", fontSize: 20, color: VERDE, letterSpacing: 1, lineHeight: 1.15, marginBottom: 6 },
    numero: { fontFamily: "Helvetica-Bold", fontSize: 11 },
    pequeno: { fontSize: 9, color: CINZA },
    faixa: { height: 3, backgroundColor: VERDE, marginTop: 16, marginBottom: 18, borderRadius: 2 },
    grade: { flexDirection: "row", gap: 12, marginBottom: 18 },
    campo: { flexGrow: 1, flexBasis: 0, backgroundColor: "#f8fafc", borderRadius: 6, padding: 10, borderWidth: 1, borderColor: LINHA },
    rotulo: { fontSize: 8, color: CINZA, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 3 },
    valorCampo: { fontFamily: "Helvetica-Bold", fontSize: 11 },
    tabela: { borderWidth: 1, borderColor: LINHA, borderRadius: 6 },
    linhaCab: { flexDirection: "row", backgroundColor: "#f1f5f9", paddingVertical: 7, paddingHorizontal: 10 },
    linha: { flexDirection: "row", paddingVertical: 9, paddingHorizontal: 10, borderTopWidth: 1, borderTopColor: LINHA },
    colDesc: { flexGrow: 1, flexBasis: 0 },
    colValor: { width: 110, textAlign: "right" },
    cab: { fontSize: 8, color: CINZA, textTransform: "uppercase", letterSpacing: 0.6, fontFamily: "Helvetica-Bold" },
    itemTitulo: { fontFamily: "Helvetica-Bold" },
    itemSub: { fontSize: 9, color: CINZA },
    total: { flexDirection: "row", paddingVertical: 11, paddingHorizontal: 10, borderTopWidth: 1, borderTopColor: LINHA, backgroundColor: "#f0fdfa" },
    totalTxt: { fontFamily: "Helvetica-Bold", fontSize: 13 },
    validade: { marginTop: 14, padding: 10, borderRadius: 6, backgroundColor: "#fffbeb", borderWidth: 1, borderColor: "#fde68a", fontSize: 10 },
    obs: { marginTop: 12, fontSize: 9.5, color: "#334155" },
    aceite: { marginTop: 48, flexDirection: "row", justifyContent: "space-between", gap: 30 },
    aceiteBloco: { flexGrow: 1, flexBasis: 0, alignItems: "center" },
    traco: { alignSelf: "stretch", borderTopWidth: 1, borderTopColor: ESCURO, marginBottom: 4 },
    rodape: { position: "absolute", bottom: 24, left: 46, right: 46, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: "#94a3b8" },
  });

  return function OrcamentoPdf({ o, emissor }: { o: Orcamento; emissor: DadosEmissor }) {
    const num = String(o.numero).padStart(4, "0");
    const nome = emissor.nome || "Prestador de serviço";
    const contato = [emissor.documento && (emissor.documento.replace(/\D/g, "").length > 11 ? `CNPJ ${emissor.documento}` : `CPF ${emissor.documento}`), emissor.telefone, emissor.email]
      .filter(Boolean)
      .join("  ·  ");
    return (
      <Document title={`Orçamento ${num} - ${o.cliente}`} author={nome} creator="myControl" producer="myControl" language="pt-BR">
        <Page size="A4" style={s.pagina}>
          <View style={s.topo}>
            <View style={{ maxWidth: 330 }}>
              <Text style={s.emissorNome}>{emissor.titulo || nome}</Text>
              {contato ? <Text style={s.emissorInfo}>{contato}</Text> : null}
              {emissor.endereco ? <Text style={s.emissorInfo}>{emissor.endereco}</Text> : null}
            </View>
            <View style={s.caixaTitulo}>
              <Text style={s.titulo}>ORÇAMENTO</Text>
              <Text style={s.numero}>Nº {num}</Text>
              <Text style={s.pequeno}>Emitido em {dataBR(o.data)}</Text>
            </View>
          </View>
          <View style={s.faixa} />
          <View style={s.grade}>
            <View style={s.campo}>
              <Text style={s.rotulo}>Cliente</Text>
              <Text style={s.valorCampo}>{o.cliente}</Text>
            </View>
            {o.equipamento ? (
              <View style={s.campo}>
                <Text style={s.rotulo}>Equipamento</Text>
                <Text style={s.valorCampo}>{o.equipamento}</Text>
              </View>
            ) : null}
          </View>
          <View style={s.tabela}>
            <View style={s.linhaCab}>
              <Text style={[s.colDesc, s.cab]}>Descrição</Text>
              <Text style={[s.colValor, s.cab]}>Valor</Text>
            </View>
            <View style={s.linha}>
              <View style={s.colDesc}>
                <Text style={s.itemTitulo}>{o.descricao}</Text>
                <Text style={s.itemSub}>Mão de obra</Text>
              </View>
              <Text style={s.colValor}>{brl(o.valor_servico)}</Text>
            </View>
            {o.peca ? (
              <View style={s.linha}>
                <View style={s.colDesc}>
                  <Text style={s.itemTitulo}>{o.peca}</Text>
                  <Text style={s.itemSub}>Peça</Text>
                </View>
                <Text style={s.colValor}>{brl(o.valor_peca)}</Text>
              </View>
            ) : null}
            <View style={s.total}>
              <Text style={[s.colDesc, s.totalTxt]}>Total</Text>
              <Text style={[s.colValor, s.totalTxt]}>{brl(o.total)}</Text>
            </View>
          </View>
          <Text style={s.validade}>
            {`Orçamento válido por ${o.validade_dias} dia${o.validade_dias === 1 ? "" : "s"}, até ${dataBR(o.valido_ate)}. Valores sujeitos a alteração caso, ao abrir o equipamento, apareça outro defeito; nesse caso o cliente é avisado antes.`}
          </Text>
          {o.observacao ? <Text style={s.obs}>Observação: {o.observacao}</Text> : null}
          <View style={s.aceite} wrap={false}>
            <View style={s.aceiteBloco}>
              <View style={s.traco} />
              <Text style={s.pequeno}>{nome}</Text>
            </View>
            <View style={s.aceiteBloco}>
              <View style={s.traco} />
              <Text style={s.pequeno}>Aprovado por {o.cliente} · data ___/___/____</Text>
            </View>
          </View>
          <View style={s.rodape} fixed>
            <Text>Orçamento Nº {num} · {o.cliente}</Text>
            <Text>Emitido com myControl</Text>
          </View>
        </Page>
      </Document>
    );
  };
}
