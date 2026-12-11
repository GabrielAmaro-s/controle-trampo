declare module "pdfkit" {
  export function registerStdFonts(...fontes: unknown[]): void;
}
declare module "pdfkit/standard-fonts/*" {
  const fonte: unknown;
  export default fonte;
}
