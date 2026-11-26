export type PaperSizeId = "A4" | "Letter" | "Legal" | "A3" | "A5" | "Receipt80";

export interface PaperSpec {
  id: PaperSizeId;
  name: string;
  label: string;
  widthMm: number;
  heightMm: number;
}

export type CanvasItemType = "image" | "pdf-page" | "text" | "whiteout" | "signature";

export interface CropBox {
  top: number;    // percentage 0 - 100
  right: number;  // percentage 0 - 100
  bottom: number; // percentage 0 - 100
  left: number;   // percentage 0 - 100
}

export interface CanvasItem {
  id: string;
  pageIndex: number;
  type: CanvasItemType;
  name: string;
  src?: string; // Data URL for image, rendered PDF page, or drawn signature
  x: number; // px relative to 96 DPI paper canvas
  y: number; // px relative to 96 DPI paper canvas
  width: number;
  height: number;
  rotation: number; // degrees
  flipH?: boolean;
  flipV?: boolean;
  locked?: boolean;
  opacity: number; // 0.1 to 1
  brightness: number; // 50 to 160 (%)
  contrast: number; // 50 to 180 (%)
  grayscale: boolean;
  crop: CropBox;
  // Saved per-color deep/fade levels (e.g. { "#dc2626": 150, "#16a34a": 125 })
  colorEdits?: Record<string, number>;
  // Text specific
  text?: string;
  fontSize?: number;
  color?: string;
  bgColor?: string;
  fontWeight?: "normal" | "bold";
  zIndex: number;
}