import { PaperSizeId, PaperSpec } from "./types";

// 96 DPI standard CSS pixel conversion: 1 mm = 3.7795275591 px
export const MM_TO_PX = 3.7795275591;

export const PAPER_SIZES: Record<PaperSizeId, PaperSpec> = {
  A4: {
    id: "A4",
    name: "A4",
    label: "A4 (210 × 297 mm)",
    widthMm: 210,
    heightMm: 297,
  },
  Letter: {
    id: "Letter",
    name: "Letter",
    label: "US Letter (216 × 279 mm)",
    widthMm: 215.9,
    heightMm: 279.4,
  },
  Legal: {
    id: "Legal",
    name: "Legal",
    label: "US Legal (216 × 356 mm)",
    widthMm: 215.9,
    heightMm: 355.6,
  },
  A3: {
    id: "A3",
    name: "A3",
    label: "A3 (297 × 420 mm)",
    widthMm: 297,
    heightMm: 420,
  },
  A5: {
    id: "A5",
    name: "A5",
    label: "A5 (148 × 210 mm)",
    widthMm: 148,
    heightMm: 210,
  },
  Receipt80: {
    id: "Receipt80",
    name: "80mm Thermal",
    label: "80mm Receipt (80 × 200 mm)",
    widthMm: 80,
    heightMm: 200,
  },
};

export function getPaperDimensionsPx(
  paperId: PaperSizeId,
  orientation: "portrait" | "landscape"
): { widthPx: number; heightPx: number; widthMm: number; heightMm: number } {
  const spec = PAPER_SIZES[paperId];
  const wMm = orientation === "portrait" ? spec.widthMm : spec.heightMm;
  const hMm = orientation === "portrait" ? spec.heightMm : spec.widthMm;
  return {
    widthMm: wMm,
    heightMm: hMm,
    widthPx: Math.round(wMm * MM_TO_PX),
    heightPx: Math.round(hMm * MM_TO_PX),
  };
}
