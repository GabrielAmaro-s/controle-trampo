/**
 * Registra as fontes Helvetica do PDF de forma explícita.
 * Sem isso o pdfkit tenta carregá-las do disco por um caminho dinâmico,
 * que a Vercel não inclui no servidor (o recibo falhava só em produção).
 *
 * O import é nativo (ESM) de propósito: é a mesma cópia do pdfkit que o
 * @react-pdf/renderer usa. Um require() pegaria a cópia CommonJS e o
 * registro não valeria para o PDF.
 */
let pronto: Promise<void> | null = null;

export function registrarFontesPdf(): Promise<void> {
  pronto ??= (async () => {
    const [pdfkit, h, hb, ho, hbo] = await Promise.all([
      import(/* webpackIgnore: true */ "pdfkit"),
      import(/* webpackIgnore: true */ "pdfkit/standard-fonts/Helvetica"),
      import(/* webpackIgnore: true */ "pdfkit/standard-fonts/HelveticaBold"),
      import(/* webpackIgnore: true */ "pdfkit/standard-fonts/HelveticaOblique"),
      import(/* webpackIgnore: true */ "pdfkit/standard-fonts/HelveticaBoldOblique"),
    ]);
    pdfkit.registerStdFonts(h.default, hb.default, ho.default, hbo.default);
  })().catch((e) => {
    pronto = null;
    throw e;
  });
  return pronto;
}
