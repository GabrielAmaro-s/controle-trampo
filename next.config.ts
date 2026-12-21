import type { NextConfig } from "next";

// Fontes padrão do PDF (Helvetica etc.). São carregadas por import dinâmico,
// que o rastreador da Vercel não segue, então precisam ser incluídas à mão
// nas rotas que geram PDF. Sem isso o recibo dá erro 500 só em produção.
const fontesPdf = ["./node_modules/pdfkit/js/standard-fonts/**/*", "./node_modules/pdfkit/js/data/**/*"];

const nextConfig: NextConfig = {
  // o gerador de PDF roda direto do node_modules (não empacotado)
  serverExternalPackages: ["pdfkit", "@react-pdf/renderer", "web-push", "exceljs"],
  // a foto da assinatura passa pelo formulário da conta
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  outputFileTracingIncludes: {
    "/api/recibo/[id]": fontesPdf,
    "/api/orcamento/[id]": fontesPdf,
  },
};

export default nextConfig;
