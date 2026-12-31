// Standard Code 128 bar/space module patterns (values 0..106)
const CODE128_PATTERNS: readonly string[] = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312",
  "132212", "221213", "221312", "231212", "112232", "122132", "122231", "113222",
  "123122", "123221", "223211", "221132", "221231", "213212", "223112", "312131",
  "311222", "321122", "321221", "312212", "322112", "322211", "212123", "212321",
  "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121",
  "313121", "211331", "231131", "213113", "213311", "213131", "311123", "311321",
  "331121", "312113", "312311", "332111", "314111", "221411", "431111", "111224",
  "111422", "121124", "121421", "141122", "141221", "112214", "112412", "122114",
  "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112",
  "421211", "212141", "214121", "412121", "111143", "111341", "131141", "114113",
  "114311", "411113", "411311", "113141", "114131", "311141", "411131", "211412",
  "211214", "211232", "2331112",
];

/**
 * Generates an inline SVG Code 128B barcode for the given text.
 */
export function generateCode128Svg(
  text: string,
  options: { height?: number; barWidth?: number } = {},
): string {
  const height = options.height ?? 54;
  const barWidth = options.barWidth ?? 2;

  const values: number[] = [104]; // Start Code B
  let checksum = 104;

  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    const val = code >= 32 && code <= 126 ? code - 32 : 0;
    values.push(val);
    checksum += val * (i + 1);
  }

  values.push(checksum % 103); // Check digit
  values.push(106); // Stop pattern

  const quietZone = 10;
  let x = quietZone;
  const rects: string[] = [];

  for (const val of values) {
    const pattern = CODE128_PATTERNS[val] ?? "212222";
    for (let j = 0; j < pattern.length; j++) {
      const widthModules = Number(pattern[j]);
      const w = widthModules * barWidth;
      if (j % 2 === 0) {
        rects.push(`<rect x="${x}" y="0" width="${w}" height="${height}" fill="#111111"/>`);
      }
      x += w;
    }
  }

  const totalWidth = x + quietZone;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${height}" width="100%" height="${height}" preserveAspectRatio="xMidYMid meet" shape-rendering="crispEdges">${rects.join("")}</svg>`;
}
