import sharp from "sharp";

/**
 * Transforma a foto/scan de uma assinatura em PNG com fundo transparente:
 * o que é escuro vira tinta (cor única), o papel some, e as bordas vazias são cortadas.
 * Devolve um data URL pronto para guardar e desenhar no recibo.
 */
export async function prepararAssinatura(entrada: Buffer): Promise<string> {
  const base = sharp(entrada, { failOn: "none" }).rotate().flatten({ background: "#ffffff" }).resize({ width: 1400, height: 1400, fit: "inside", withoutEnlargement: true });
  const { data, info } = await base.clone().greyscale().normalise().raw().toBuffer({ resolveWithObject: true });

  // papel claro some; traço escuro fica opaco; meio-termo suaviza a borda
  const CLARO = 200;
  const ESCURO = 110;
  const rgba = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0; i < info.width * info.height; i++) {
    const v = data[i];
    const a = v >= CLARO ? 0 : v <= ESCURO ? 255 : Math.round(((CLARO - v) / (CLARO - ESCURO)) * 255);
    // azul-marinho de caneta
    rgba[i * 4] = 28;
    rgba[i * 4 + 1] = 52;
    rgba[i * 4 + 2] = 110;
    rgba[i * 4 + 3] = a;
  }

  const png = await sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } })
    .trim({ threshold: 1 })
    .resize({ width: 700, height: 260, fit: "inside", withoutEnlargement: true })
    .png({ compressionLevel: 9 })
    .toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
}
