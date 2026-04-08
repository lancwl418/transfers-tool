import sharp from "sharp";

export interface GangSheetItem {
  filePath: string;
  widthIn: number;
  heightIn: number;
  qty: number;
}

export interface GangSheetConfig {
  sheetWidthIn: number;
  maxHeightIn: number;
  dpi: 150 | 300;
  gapIn: number;
}

export interface GangSheetResult {
  sheets: Buffer[];
  placed: number;
  overflow: number;
}

interface Placement {
  input: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

export async function generateGangSheet(
  items: GangSheetItem[],
  config: GangSheetConfig,
): Promise<GangSheetResult> {
  const { sheetWidthIn, maxHeightIn, dpi, gapIn } = config;
  const sheetWidthPx = Math.floor(sheetWidthIn * dpi);
  const maxHeightPx = Math.floor(maxHeightIn * dpi);
  const gapPx = Math.floor(gapIn * dpi);

  const expanded: { filePath: string; widthPx: number; heightPx: number }[] = [];
  for (const item of items) {
    const widthPx = Math.floor(item.widthIn * dpi);
    const heightPx = Math.floor(item.heightIn * dpi);
    for (let i = 0; i < item.qty; i++) {
      expanded.push({ filePath: item.filePath, widthPx, heightPx });
    }
  }

  expanded.sort((a, b) => b.widthPx * b.heightPx - a.widthPx * a.heightPx);

  const allSheetPlacements: Placement[][] = [];
  let currentPlacements: Placement[] = [];
  let cursorX = 0;
  let cursorY = 0;
  let rowHeight = 0;
  let placed = 0;

  for (const item of expanded) {
    if (cursorX + item.widthPx > sheetWidthPx) {
      cursorX = 0;
      cursorY += rowHeight + gapPx;
      rowHeight = 0;
    }

    if (cursorY + item.heightPx > maxHeightPx) {
      if (currentPlacements.length > 0) {
        allSheetPlacements.push(currentPlacements);
      }
      currentPlacements = [];
      cursorX = 0;
      cursorY = 0;
      rowHeight = 0;
    }

    const resizedPath = item.filePath + `_resized_${placed}.png`;
    await sharp(item.filePath)
      .resize(item.widthPx, item.heightPx, { fit: "fill" })
      .png()
      .toFile(resizedPath);

    currentPlacements.push({
      input: resizedPath,
      left: cursorX,
      top: cursorY,
      width: item.widthPx,
      height: item.heightPx,
    });

    cursorX += item.widthPx + gapPx;
    rowHeight = Math.max(rowHeight, item.heightPx);
    placed++;
  }

  if (currentPlacements.length > 0) {
    allSheetPlacements.push(currentPlacements);
  }

  const sheets: Buffer[] = [];
  for (const placements of allSheetPlacements) {
    if (placements.length === 0) continue;
    const totalHeight = Math.max(...placements.map((p) => p.top + p.height)) + gapPx;
    const compositeInputs = placements.map((p) => ({
      input: p.input,
      left: p.left,
      top: p.top,
    }));
    const sheetBuffer = await sharp({
      create: {
        width: sheetWidthPx,
        height: totalHeight,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 1 },
      },
    })
      .composite(compositeInputs)
      .png()
      .toBuffer();
    sheets.push(sheetBuffer);
  }

  return { sheets, placed, overflow: 0 };
}
