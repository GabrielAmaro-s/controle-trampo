import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // o gerador de PDF roda direto do node_modules (não empacotado)
  serverExternalPackages: ["pdfkit", "@react-pdf/renderer", "web-push", "exceljs"],
};

export default nextConfig;
