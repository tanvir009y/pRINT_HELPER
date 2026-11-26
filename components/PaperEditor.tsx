"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Printer,
  Upload,
  FilePlus2,
  Trash2,
  Crop,
  RotateCw,
  Copy,
  Layers,
  ZoomIn,
  ZoomOut,
  Grid,
  Type,
  Square,
  ArrowUp,
  ArrowDown,
  Maximize2,
  Hand,
  MousePointer,
  FileText,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Undo2,
  Redo2,
  PenTool,
  FlipHorizontal,
  FlipVertical,
  AlignCenterHorizontal,
  AlignCenterVertical,
  Lock,
  Unlock,
  Download,
  Maximize,
  LayoutGrid,
  Bold,
  Camera,
  CreditCard,
  Sliders,
} from "lucide-react";
import {
  PAPER_SIZES,
  MM_TO_PX,
  getPaperDimensionsPx,
} from "@/lib/paperSizes";
import {
  CanvasItem,
  CropBox,
  PaperSizeId,
} from "@/lib/types";
import {
  readImageFile,
  renderPdfFileToImages,
} from "@/lib/pdfLoader";
import CropModal from "./CropModal";
import SignatureModal from "./SignatureModal";

type DragMode =
  | { type: "none" }
  | {
      type: "move";
      itemId: string;
      startX: number;
      startY: number;
      origX: number;
      origY: number;
    }
  | {
      type: "resize";
      itemId: string;
      handle: "nw" | "ne" | "sw" | "se";
      startX: number;
      startY: number;
      origX: number;
      origY: number;
      origW: number;
      origH: number;
    }
  | {
      type: "pan";
      startX: number;
      startY: number;
      origPanX: number;
      origPanY: number;
    };

type PrintQualityPreset = "normal" | "high-deep" | "extra-deep";
type StudioMode = "paper" | "photo" | "pvc";

export type PhotoSizePresetId =
  | "passport"
  | "stamp"
  | "wallet"
  | "4r"
  | "5r"
  | "6r"
  | "custom";

export type PvcCardPresetId =
  | "cr80-nid"
  | "driving-license"
  | "business-card"
  | "student-id"
  | "custom-pvc";

interface SizePreset {
  id: string;
  name: string;
  widthMm: number;
  heightMm: number;
}

const PHOTO_SIZE_PRESETS: Record<PhotoSizePresetId, SizePreset> = {
  passport: { id: "passport", name: "Passport (38×48 mm)", widthMm: 38, heightMm: 48 },
  stamp: { id: "stamp", name: "Stamp (20×25 mm)", widthMm: 20, heightMm: 25 },
  wallet: { id: "wallet", name: "Wallet (54×86 mm)", widthMm: 54, heightMm: 86 },
  "4r": { id: "4r", name: "4R Photo (102×152 mm)", widthMm: 102, heightMm: 152 },
  "5r": { id: "5r", name: "5R Photo (127×178 mm)", widthMm: 127, heightMm: 178 },
  "6r": { id: "6r", name: "6R Photo (152×203 mm)", widthMm: 152, heightMm: 203 },
  custom: { id: "custom", name: "Custom Size (mm)", widthMm: 50, heightMm: 65 },
};

// Standard CR80 = 85.6 × 54 mm (NID, Driving License, Business/Visiting Card, ID Card)
const PVC_CARD_PRESETS: Record<PvcCardPresetId, SizePreset> = {
  "cr80-nid": { id: "cr80-nid", name: "NID / Smart Card (85.6×54 mm)", widthMm: 85.6, heightMm: 54 },
  "driving-license": { id: "driving-license", name: "Driving License (85.6×54 mm)", widthMm: 85.6, heightMm: 54 },
  "business-card": { id: "business-card", name: "Business / Visiting Card (85.6×54 mm)", widthMm: 85.6, heightMm: 54 },
  "student-id": { id: "student-id", name: "Employee / Student ID (85.6×54 mm)", widthMm: 85.6, heightMm: 54 },
  "custom-pvc": { id: "custom-pvc", name: "Custom PVC Size (mm)", widthMm: 85.6, heightMm: 54 },
};

interface PhotoStudioState {
  photoSizeId: PhotoSizePresetId;
  customWidthMm: number;
  customHeightMm: number;
  copies: number;
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  grayscale: boolean;
  sepia: boolean;
}

interface PvcStudioState {
  pvcPresetId: PvcCardPresetId;
  customWidthMm: number;
  customHeightMm: number;
  roundedCorners: boolean;
  showCardBorder: boolean;
  cardsPerSheet: number;
  brightness: number;
  contrast: number;
  saturation: number;
}

export default function PaperEditor() {
  // Mode: 'paper' (PDF/Docs), 'photo' (Photo Edit & Copy Print), or 'pvc' (NID / Driving License / Business PVC Card)
  const [studioMode, setStudioMode] = useState<StudioMode>("paper");

  // Paper settings — defaults to A4 Portrait
  const [paperSize, setPaperSize] = useState<PaperSizeId>("A4");
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");
  const [pageCount, setPageCount] = useState<number>(1);
  const [activePage, setActivePage] = useState<number>(0);

  // High Quality & Deep Watermark/Color Print Settings (0% - 200%, white stays pure white)
  const [printPreset, setPrintPreset] = useState<PrintQualityPreset>("high-deep");
  const [deepness, setDeepness] = useState<number>(75);

  // Photo Edit & Print Studio State
  const [photoState, setPhotoState] = useState<PhotoStudioState>({
    photoSizeId: "passport",
    customWidthMm: 50,
    customHeightMm: 65,
    copies: 4,
    brightness: 104,
    contrast: 108,
    saturation: 112,
    warmth: 0,
    grayscale: false,
    sepia: false,
  });

  // PVC Card (NID / Driving License / Business Card) Studio State
  const [pvcState, setPvcState] = useState<PvcStudioState>({
    pvcPresetId: "cr80-nid",
    customWidthMm: 85.6,
    customHeightMm: 54,
    roundedCorners: true,
    showCardBorder: true,
    cardsPerSheet: 2,
    brightness: 103,
    contrast: 118,
    saturation: 115,
  });

  // Collapsible / Hideable Side Panels
  const [showLeftPanel, setShowLeftPanel] = useState<boolean>(false);
  const [showRightPanel, setShowRightPanel] = useState<boolean>(false);

  // Canvas items + Undo/Redo History
  const [items, setItems] = useState<CanvasItem[]>([]);
  const [history, setHistory] = useState<CanvasItem[][]>([[]]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [croppingItem, setCroppingItem] = useState<CanvasItem | null>(null);
  const [showSignatureModal, setShowSignatureModal] = useState<boolean>(false);

  // Paper Zoom & Pan controls
  const [zoom, setZoom] = useState<number>(0.85);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [spacePressed, setSpacePressed] = useState<boolean>(false);
  const [panToolActive, setPanToolActive] = useState<boolean>(false);
  const [showGrid, setShowGrid] = useState<boolean>(false);

  // Drag & Drop overlay state
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [isLoadingFile, setIsLoadingFile] = useState<boolean>(false);

  // Interaction state
  const [dragMode, setDragMode] = useState<DragMode>({ type: "none" });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const pvcInputRef = useRef<HTMLInputElement>(null);
  const workspaceRef = useRef<HTMLElement>(null);

  const paperDims = getPaperDimensionsPx(paperSize, orientation);
  const selectedItem = items.find((i) => i.id === selectedId) || null;

  const activePhotoDimsMm =
    photoState.photoSizeId === "custom"
      ? {
          widthMm: Math.max(5, photoState.customWidthMm),
          heightMm: Math.max(5, photoState.customHeightMm),
        }
      : {
          widthMm: PHOTO_SIZE_PRESETS[photoState.photoSizeId].widthMm,
          heightMm: PHOTO_SIZE_PRESETS[photoState.photoSizeId].heightMm,
        };

  const activePvcDimsMm =
    pvcState.pvcPresetId === "custom-pvc"
      ? {
          widthMm: Math.max(10, pvcState.customWidthMm),
          heightMm: Math.max(10, pvcState.customHeightMm),
        }
      : {
          widthMm: PVC_CARD_PRESETS[pvcState.pvcPresetId].widthMm,
          heightMm: PVC_CARD_PRESETS[pvcState.pvcPresetId].heightMm,
        };

  const applyPreset = (preset: PrintQualityPreset) => {
    setPrintPreset(preset);
    if (preset === "normal") setDeepness(0);
    else if (preset === "high-deep") setDeepness(75);
    else if (preset === "extra-deep") setDeepness(150);
  };

  // Keeps pure white sheet clean while deepening colors & watermarks
  const getItemFilter = useCallback(
    (item: CanvasItem) => {
      const dFactor = deepness / 100;
      const brightnessVal = Math.max(
        72,
        Math.min(130, item.brightness - Math.round(dFactor * 14))
      );
      const contrastVal = Math.min(
        220,
        item.contrast + Math.round(dFactor * 42)
      );
      const saturationVal = item.grayscale
        ? 0
        : Number((1 + dFactor * 0.95).toFixed(2));

      return `brightness(${brightnessVal}%) contrast(${contrastVal}%) saturate(${saturationVal}) ${
        item.grayscale ? "grayscale(100%)" : ""
      }`;
    },
    [deepness]
  );

  // Photo studio CSS filter string
  const getPhotoStudioFilter = useCallback(() => {
    const sat = photoState.grayscale ? 0 : photoState.saturation;
    const sep = photoState.sepia ? 65 : 0;
    const hue = photoState.warmth;
    return `brightness(${photoState.brightness}%) contrast(${photoState.contrast}%) saturate(${sat}%) sepia(${sep}%) hue-rotate(${hue}deg) ${
      photoState.grayscale ? "grayscale(100%)" : ""
    }`;
  }, [photoState]);

  // PVC Card filter string
  const getPvcStudioFilter = useCallback(() => {
    return `brightness(${pvcState.brightness}%) contrast(${pvcState.contrast}%) saturate(${pvcState.saturation}%)`;
  }, [pvcState]);

  // Place photo copies onto active paper sheet in exact photo dimensions
  const placePhotoCopiesOnSheet = useCallback(
    async (fileOrDataUrl?: File | string, copyOverride?: number) => {
      let dataUrl = typeof fileOrDataUrl === "string" ? fileOrDataUrl : "";
      if (fileOrDataUrl && typeof fileOrDataUrl !== "string") {
        const loaded = await readImageFile(fileOrDataUrl);
        dataUrl = loaded.dataUrl;
      }
      if (!dataUrl && selectedItem?.src) {
        dataUrl = selectedItem.src;
      }
      if (!dataUrl) return;

      const count = Math.max(1, Math.min(24, copyOverride ?? photoState.copies));
      const cardW = Math.round(activePhotoDimsMm.widthMm * MM_TO_PX);
      const cardH = Math.round(activePhotoDimsMm.heightMm * MM_TO_PX);

      const margin = 24;
      const gap = 14;
      const usableW = Math.max(cardW, paperDims.widthPx - margin * 2);
      const cols = Math.max(1, Math.floor((usableW + gap) / (cardW + gap)));

      let maxZ = items.reduce((max, i) => Math.max(max, i.zIndex), 1);
      const created: CanvasItem[] = [];

      for (let c = 0; c < count; c++) {
        const col = c % cols;
        const row = Math.floor(c / cols);
        const x = margin + col * (cardW + gap);
        const y = margin + row * (cardH + gap);

        maxZ += 1;
        created.push({
          id: `${Date.now()}-${c}-${Math.random().toString(36).slice(2, 7)}`,
          pageIndex: activePage,
          type: "image",
          name: `${PHOTO_SIZE_PRESETS[photoState.photoSizeId].name} #${c + 1}`,
          src: dataUrl,
          x,
          y: Math.min(y, Math.max(margin, paperDims.heightPx - cardH - margin)),
          width: cardW,
          height: cardH,
          rotation: 0,
          opacity: 1,
          brightness: photoState.brightness,
          contrast: photoState.contrast,
          grayscale: photoState.grayscale,
          crop: { top: 0, right: 0, bottom: 0, left: 0 },
          zIndex: maxZ,
        });
      }

      if (created.length > 0) {
        setItems((prev) => {
          const withoutOldCopies =
            typeof fileOrDataUrl === "string"
              ? prev.filter((it) => it.pageIndex !== activePage)
              : prev;
          const next = [...withoutOldCopies, ...created];
          setHistory((h) => [...h.slice(0, historyIndex + 1), next].slice(-30));
          setHistoryIndex((idx) => Math.min(idx + 1, 29));
          return next;
        });
        setSelectedId(created[0].id);
      }
    },
    [
      activePage,
      activePhotoDimsMm.heightMm,
      activePhotoDimsMm.widthMm,
      historyIndex,
      items,
      paperDims.heightPx,
      paperDims.widthPx,
      photoState,
      selectedItem,
    ]
  );

  // Place PVC Cards (NID / Driving License / Business Card) onto active paper sheet in CR80 / custom size
  const placePvcCardsOnSheet = useCallback(
    async (filesOrDataUrls?: FileList | File[] | string[], countOverride?: number) => {
      const sources: string[] = [];

      if (filesOrDataUrls) {
        if (Array.isArray(filesOrDataUrls) && typeof filesOrDataUrls[0] === "string") {
          sources.push(...(filesOrDataUrls as string[]));
        } else {
          const fileArr = Array.from(filesOrDataUrls as FileList | File[]);
          for (const f of fileArr) {
            if (f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")) {
              const rendered = await renderPdfFileToImages(f, 3.0);
              rendered.forEach((p) => sources.push(p.dataUrl));
            } else if (f.type.startsWith("image/")) {
              const img = await readImageFile(f);
              sources.push(img.dataUrl);
            }
          }
        }
      }

      if (sources.length === 0 && selectedItem?.src) {
        sources.push(selectedItem.src);
      }
      if (sources.length === 0) return;

      const totalCards = Math.max(1, Math.min(10, countOverride ?? pvcState.cardsPerSheet));
      const cardW = Math.round(activePvcDimsMm.widthMm * MM_TO_PX);
      const cardH = Math.round(activePvcDimsMm.heightMm * MM_TO_PX);

      const margin = 32;
      const gap = 22;
      const centerX = Math.round((paperDims.widthPx - cardW) / 2);

      let maxZ = items.reduce((max, i) => Math.max(max, i.zIndex), 1);
      const created: CanvasItem[] = [];

      for (let i = 0; i < totalCards; i++) {
        const src = sources[i % sources.length];
        const y = margin + i * (cardH + gap);
        maxZ += 1;
        created.push({
          id: `${Date.now()}-pvc-${i}-${Math.random().toString(36).slice(2, 7)}`,
          pageIndex: activePage,
          type: "image",
          name: `${PVC_CARD_PRESETS[pvcState.pvcPresetId].name} (${i === 0 ? "Front" : i === 1 ? "Back" : `#${i + 1}`})`,
          src,
          x: centerX,
          y: Math.min(y, Math.max(margin, paperDims.heightPx - cardH - margin)),
          width: cardW,
          height: cardH,
          rotation: 0,
          roundedCorners: pvcState.roundedCorners,
          cardBorder: pvcState.showCardBorder,
          opacity: 1,
          brightness: pvcState.brightness,
          contrast: pvcState.contrast,
          grayscale: false,
          crop: { top: 0, right: 0, bottom: 0, left: 0 },
          zIndex: maxZ,
        });
      }

      if (created.length > 0) {
        setItems((prev) => {
          const base =
            Array.isArray(filesOrDataUrls) && typeof filesOrDataUrls[0] === "string"
              ? prev.filter((it) => it.pageIndex !== activePage)
              : prev;
          const next = [...base, ...created];
          setHistory((h) => [...h.slice(0, historyIndex + 1), next].slice(-30));
          setHistoryIndex((idx) => Math.min(idx + 1, 29));
          return next;
        });
        setSelectedId(created[0].id);
      }
    },
    [
      activePage,
      activePvcDimsMm.heightMm,
      activePvcDimsMm.widthMm,
      historyIndex,
      items,
      paperDims.heightPx,
      paperDims.widthPx,
      pvcState,
      selectedItem,
    ]
  );

  const commitItems = useCallback(
    (updater: CanvasItem[] | ((prev: CanvasItem[]) => CanvasItem[])) => {
      setItems((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        setHistory((h) => {
          const sliced = h.slice(0, historyIndex + 1);
          return [...sliced, next].slice(-30);
        });
        setHistoryIndex((idx) => Math.min(idx + 1, 29));
        return next;
      });
    },
    [historyIndex]
  );

  const deleteSheetAt = (idx: number) => {
    if (pageCount <= 1) return;
    commitItems((prev) =>
      prev
        .filter((it) => it.pageIndex !== idx)
        .map((it) =>
          it.pageIndex > idx ? { ...it, pageIndex: it.pageIndex - 1 } : it
        )
    );
    setPageCount((c) => c - 1);
    setActivePage((curr) => (curr >= idx ? Math.max(0, curr - 1) : curr));
    setSelectedId(null);
  };

  const undo = useCallback(() => {
    if (historyIndex > 0) {
      const nextIdx = historyIndex - 1;
      setHistoryIndex(nextIdx);
      setItems(history[nextIdx]);
      setSelectedId(null);
    }
  }, [history, historyIndex]);

  const redo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const nextIdx = historyIndex + 1;
      setHistoryIndex(nextIdx);
      setItems(history[nextIdx]);
      setSelectedId(null);
    }
  }, [history, historyIndex]);

  const fitZoomToScreen = useCallback(() => {
    if (!workspaceRef.current) return;
    const availH = workspaceRef.current.clientHeight - 70;
    const availW = workspaceRef.current.clientWidth - 80;
    const scaleH = availH / paperDims.heightPx;
    const scaleW = availW / paperDims.widthPx;
    const best = Math.min(scaleH, scaleW, 1.2);
    setZoom(Math.max(0.25, Number(best.toFixed(2))));
    setPan({ x: 0, y: 0 });
  }, [paperDims.heightPx, paperDims.widthPx]);

  useEffect(() => {
    fitZoomToScreen();
  }, [paperSize, orientation, fitZoomToScreen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA" ||
        document.activeElement?.tagName === "SELECT"
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
        return;
      }

      if (e.key === "Tab") {
        e.preventDefault();
        const anyOpen = showLeftPanel || showRightPanel;
        setShowLeftPanel(!anyOpen);
        setShowRightPanel(!anyOpen);
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        setSpacePressed(true);
      }

      if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        const target = items.find((i) => i.id === selectedId);
        if (target?.locked) return;
        e.preventDefault();
        commitItems((prev) => prev.filter((item) => item.id !== selectedId));
        setSelectedId(null);
      }

      if (selectedId && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        const target = items.find((i) => i.id === selectedId);
        if (target?.locked) return;
        e.preventDefault();
        const step = e.shiftKey ? 10 : 2;
        setItems((prev) =>
          prev.map((item) => {
            if (item.id !== selectedId) return item;
            return {
              ...item,
              x:
                e.key === "ArrowLeft"
                  ? item.x - step
                  : e.key === "ArrowRight"
                  ? item.x + step
                  : item.x,
              y:
                e.key === "ArrowUp"
                  ? item.y - step
                  : e.key === "ArrowDown"
                  ? item.y + step
                  : item.y,
            };
          })
        );
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        setSpacePressed(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [selectedId, items, showLeftPanel, showRightPanel, undo, redo, commitItems]);

  const processFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      setIsLoadingFile(true);
      try {
        if (studioMode === "pvc") {
          await placePvcCardsOnSheet(files);
          return;
        }

        const newItems: CanvasItem[] = [];
        let maxZ = items.reduce((max, i) => Math.max(max, i.zIndex), 1);
        let offsetStep = 0;

        for (const file of files) {
          if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
            const pdfPages = await renderPdfFileToImages(file, 3.0);
            pdfPages.forEach((p, idx) => {
              const maxW = paperDims.widthPx * 0.94;
              const maxH = paperDims.heightPx * 0.94;
              const ratio = Math.min(maxW / p.width, maxH / p.height, 1);
              const w = Math.round(p.width * ratio);
              const h = Math.round(p.height * ratio);

              const targetPage = activePage + idx;
              if (targetPage >= pageCount) {
                setPageCount(targetPage + 1);
              }

              maxZ += 1;
              newItems.push({
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                pageIndex: targetPage,
                type: "pdf-page",
                name: `${file.name} (P${p.pageNumber})`,
                src: p.dataUrl,
                x: Math.round((paperDims.widthPx - w) / 2),
                y: Math.round((paperDims.heightPx - h) / 2),
                width: w,
                height: h,
                rotation: 0,
                opacity: 1,
                brightness: 100,
                contrast: 100,
                grayscale: false,
                crop: { top: 0, right: 0, bottom: 0, left: 0 },
                zIndex: maxZ,
              });
            });
          } else if (file.type.startsWith("image/")) {
            if (studioMode === "photo") {
              await placePhotoCopiesOnSheet(file);
            } else {
              const imgData = await readImageFile(file);
              const maxW = paperDims.widthPx * 0.55;
              const maxH = paperDims.heightPx * 0.55;
              const ratio = Math.min(maxW / imgData.width, maxH / imgData.height, 1);
              const w = Math.round(imgData.width * ratio);
              const h = Math.round(imgData.height * ratio);

              maxZ += 1;
              offsetStep += 24;
              newItems.push({
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                pageIndex: activePage,
                type: "image",
                name: file.name,
                src: imgData.dataUrl,
                x: Math.min(40 + offsetStep, Math.max(20, paperDims.widthPx - w - 20)),
                y: Math.min(40 + offsetStep, Math.max(20, paperDims.heightPx - h - 20)),
                width: w,
                height: h,
                rotation: 0,
                opacity: 1,
                brightness: 100,
                contrast: 100,
                grayscale: false,
                crop: { top: 0, right: 0, bottom: 0, left: 0 },
                zIndex: maxZ,
              });
            }
          }
        }

        if (newItems.length > 0) {
          commitItems((prev) => [...prev, ...newItems]);
          setSelectedId(newItems[newItems.length - 1].id);
        }
      } catch (err) {
        console.error("Failed to load file:", err);
        alert("Could not open file. Please make sure it is a valid PDF or image.");
      } finally {
        setIsLoadingFile(false);
      }
    },
    [
      activePage,
      items,
      pageCount,
      paperDims.heightPx,
      paperDims.widthPx,
      studioMode,
      placePhotoCopiesOnSheet,
      placePvcCardsOnSheet,
      commitItems,
    ]
  );

  const addAnnotation = (kind: "text" | "whiteout") => {
    const maxZ = items.reduce((max, i) => Math.max(max, i.zIndex), 1) + 1;
    const newItem: CanvasItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      pageIndex: activePage,
      type: kind,
      name: kind === "text" ? "Text Label" : "Whiteout Eraser",
      x: 80,
      y: 80,
      width: kind === "text" ? 240 : 160,
      height: kind === "text" ? 48 : 36,
      rotation: 0,
      opacity: 1,
      brightness: 100,
      contrast: 100,
      grayscale: false,
      crop: { top: 0, right: 0, bottom: 0, left: 0 },
      text: kind === "text" ? "Edit this text" : undefined,
      fontSize: 18,
      color: "#0f172a",
      bgColor: kind === "whiteout" ? "#ffffff" : "transparent",
      fontWeight: "normal",
      zIndex: maxZ,
    };
    commitItems((prev) => [...prev, newItem]);
    setSelectedId(newItem.id);
    setShowRightPanel(true);
  };

  const autoArrangeGridOnPage = () => {
    const pageItems = items.filter((i) => i.pageIndex === activePage && !i.locked);
    if (pageItems.length === 0) return;

    const cols = pageItems.length === 1 ? 1 : 2;
    const rows = Math.ceil(pageItems.length / cols);
    const margin = 28;
    const gap = 20;
    const cellW = Math.floor((paperDims.widthPx - margin * 2 - gap * (cols - 1)) / cols);
    const cellH = Math.floor((paperDims.heightPx - margin * 2 - gap * (rows - 1)) / rows);

    const arrangedMap = new Map<string, Partial<CanvasItem>>();
    pageItems.forEach((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const ratio = Math.min(cellW / item.width, cellH / item.height, 1.5);
      const newW = Math.round(item.width * ratio);
      const newH = Math.round(item.height * ratio);
      const cellX = margin + col * (cellW + gap);
      const cellY = margin + row * (cellH + gap);

      arrangedMap.set(item.id, {
        width: newW,
        height: newH,
        x: Math.round(cellX + (cellW - newW) / 2),
        y: Math.round(cellY + (cellH - newH) / 2),
      });
    });

    commitItems((prev) =>
      prev.map((it) => (arrangedMap.has(it.id) ? { ...it, ...arrangedMap.get(it.id)! } : it))
    );
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (dragMode.type === "none") return;

    if (dragMode.type === "pan") {
      setPan({
        x: dragMode.origPanX + (e.clientX - dragMode.startX),
        y: dragMode.origPanY + (e.clientY - dragMode.startY),
      });
      return;
    }

    const dx = (e.clientX - dragMode.startX) / zoom;
    const dy = (e.clientY - dragMode.startY) / zoom;

    if (dragMode.type === "move") {
      let nextX = dragMode.origX + dx;
      let nextY = dragMode.origY + dy;

      if (!e.altKey) {
        const snap = 10;
        const movingItem = items.find((i) => i.id === dragMode.itemId);
        const itemW = movingItem?.width || 0;
        const itemH = movingItem?.height || 0;

        if (Math.abs(nextX) < snap) nextX = 0;
        if (Math.abs(nextY) < snap) nextY = 0;
        if (Math.abs(nextX + itemW - paperDims.widthPx) < snap) nextX = paperDims.widthPx - itemW;
        if (Math.abs(nextY + itemH - paperDims.heightPx) < snap) nextY = paperDims.heightPx - itemH;
        const centerX = (paperDims.widthPx - itemW) / 2;
        const centerY = (paperDims.heightPx - itemH) / 2;
        if (Math.abs(nextX - centerX) < snap) nextX = centerX;
        if (Math.abs(nextY - centerY) < snap) nextY = centerY;
      }

      setItems((prev) =>
        prev.map((item) =>
          item.id === dragMode.itemId ? { ...item, x: Math.round(nextX), y: Math.round(nextY) } : item
        )
      );
    } else if (dragMode.type === "resize") {
      const { handle, origX, origY, origW, origH } = dragMode;
      let newX = origX;
      let newY = origY;
      let newW = origW;
      let newH = origH;

      const aspectRatio = origW / origH;
      const keepAspect = !e.shiftKey;

      if (handle === "se") {
        newW = Math.max(24, origW + dx);
        newH = keepAspect ? newW / aspectRatio : Math.max(24, origH + dy);
      } else if (handle === "sw") {
        newW = Math.max(24, origW - dx);
        newH = keepAspect ? newW / aspectRatio : Math.max(24, origH + dy);
        newX = origX + (origW - newW);
      } else if (handle === "ne") {
        newW = Math.max(24, origW + dx);
        newH = keepAspect ? newW / aspectRatio : Math.max(24, origH - dy);
        newY = origY + (origH - newH);
      } else if (handle === "nw") {
        newW = Math.max(24, origW - dx);
        newH = keepAspect ? newW / aspectRatio : Math.max(24, origH - dy);
        newX = origX + (origW - newW);
        newY = origY + (origH - newH);
      }

      setItems((prev) =>
        prev.map((item) =>
          item.id === dragMode.itemId
            ? {
                ...item,
                x: Math.round(newX),
                y: Math.round(newY),
                width: Math.round(newW),
                height: Math.round(newH),
              }
            : item
        )
      );
    }
  };

  const handleMouseUp = () => {
    if (dragMode.type === "move" || dragMode.type === "resize") {
      commitItems((prev) => [...prev]);
    }
    if (dragMode.type !== "none") {
      setDragMode({ type: "none" });
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      setZoom((z) => Math.min(2.5, Math.max(0.25, Number((z + delta).toFixed(2)))));
    }
  };

  const updateSelected = (patch: Partial<CanvasItem>, recordHistory = true) => {
    if (!selectedId) return;
    if (recordHistory) {
      commitItems((prev) =>
        prev.map((item) => (item.id === selectedId ? { ...item, ...patch } : item))
      );
    } else {
      setItems((prev) =>
        prev.map((item) => (item.id === selectedId ? { ...item, ...patch } : item))
      );
    }
  };

  const duplicateSelected = () => {
    if (!selectedItem) return;
    const maxZ = items.reduce((max, i) => Math.max(max, i.zIndex), 1) + 1;
    const copy: CanvasItem = {
      ...selectedItem,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      x: selectedItem.x + 25,
      y: selectedItem.y + 25,
      locked: false,
      zIndex: maxZ,
    };
    commitItems((prev) => [...prev, copy]);
    setSelectedId(copy.id);
  };

  const fitSelectedToPaper = () => {
    if (!selectedItem) return;
    updateSelected({
      x: 0,
      y: 0,
      width: paperDims.widthPx,
      height: paperDims.heightPx,
      rotation: 0,
    });
  };

  const exportSheetAsPng = async () => {
    const canvas = document.createElement("canvas");
    const scale = 3;
    canvas.width = paperDims.widthPx * scale;
    canvas.height = paperDims.heightPx * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const pageItems = items
      .filter((it) => it.pageIndex === activePage)
      .sort((a, b) => a.zIndex - b.zIndex);

    for (const item of pageItems) {
      ctx.save();
      ctx.globalAlpha = item.opacity;
      const cx = (item.x + item.width / 2) * scale;
      const cy = (item.y + item.height / 2) * scale;
      ctx.translate(cx, cy);
      ctx.rotate((item.rotation * Math.PI) / 180);
      ctx.scale(item.flipH ? -1 : 1, item.flipV ? -1 : 1);

      const drawX = (-item.width / 2) * scale;
      const drawY = (-item.height / 2) * scale;
      const drawW = item.width * scale;
      const drawH = item.height * scale;

      if ((item.type === "image" || item.type === "pdf-page" || item.type === "signature") && item.src) {
        const img = new Image();
        img.src = item.src;
        await new Promise((res) => {
          img.onload = res;
          img.onerror = res;
        });

        ctx.filter =
          studioMode === "photo" && item.type === "image"
            ? getPhotoStudioFilter()
            : studioMode === "pvc" && item.type === "image"
            ? getPvcStudioFilter()
            : getItemFilter(item);

        const sx = (item.crop.left / 100) * img.naturalWidth;
        const sy = (item.crop.top / 100) * img.naturalHeight;
        const sw = ((100 - item.crop.left - item.crop.right) / 100) * img.naturalWidth;
        const sh = ((100 - item.crop.top - item.crop.bottom) / 100) * img.naturalHeight;

        const dx = drawX + (item.crop.left / 100) * drawW;
        const dy = drawY + (item.crop.top / 100) * drawH;
        const dw = ((100 - item.crop.left - item.crop.right) / 100) * drawW;
        const dh = ((100 - item.crop.top - item.crop.bottom) / 100) * drawH;

        ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
      } else if (item.type === "whiteout") {
        ctx.fillStyle = item.bgColor || "#ffffff";
        ctx.fillRect(drawX, drawY, drawW, drawH);
      } else if (item.type === "text" && item.text) {
        ctx.fillStyle = item.color || "#0f172a";
        ctx.font = `${item.fontWeight || "normal"} ${(item.fontSize || 18) * scale}px sans-serif`;
        ctx.fillText(item.text, drawX + 6 * scale, drawY + (item.fontSize || 18) * scale);
      }

      ctx.restore();
    }

    const link = document.createElement("a");
    link.download = `PaperCanvas-Page-${activePage + 1}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const handlePrint = () => {
    setSelectedId(null);
    setTimeout(() => {
      window.print();
    }, 80);
  };

  const isPanningMode = spacePressed || panToolActive;

  return (
    <div
      className="flex flex-col h-screen w-screen overflow-hidden bg-slate-200"
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFile(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) {
          setIsDraggingFile(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFile(false);
        if (e.dataTransfer.files?.length) {
          processFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Dynamic Print Page Size — 100% Pure White Paper */}
      <style>{`
        @media print {
          @page {
            size: ${paperDims.widthMm}mm ${paperDims.heightMm}mm;
            margin: 0;
          }
          .paper-sheet {
            width: ${paperDims.widthMm}mm !important;
            height: ${paperDims.heightMm}mm !important;
            background-color: #ffffff !important;
          }
        }
      `}</style>

      {/* WRAPPING TOP TOOLBAR */}
      <header className="no-print w-full shrink-0 bg-slate-900 text-white px-2.5 py-2 flex flex-wrap items-center justify-between gap-1.5 shadow-md z-30 border-b border-slate-700">
        {/* Pages + Studio Mode Switcher + Add File */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setShowLeftPanel((v) => !v)}
            className={`h-8 px-2 rounded-lg border text-xs flex items-center gap-1 transition cursor-pointer ${
              showLeftPanel
                ? "bg-emerald-600/20 border-emerald-500 text-emerald-300"
                : "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700"
            }`}
            title="Show/Hide Pages Panel (Tab)"
          >
            {showLeftPanel ? <PanelLeftClose className="w-3.5 h-3.5" /> : <PanelLeftOpen className="w-3.5 h-3.5" />}
            <span className="font-medium">Pages</span>
          </button>

          {/* 3 Modes: Paper/PDF, Photo Edit & Print, PVC Card Print */}
          <div className="flex rounded-lg overflow-hidden border border-slate-600 bg-slate-800">
            <button
              onClick={() => setStudioMode("paper")}
              className={`h-8 px-2.5 text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                studioMode === "paper"
                  ? "bg-emerald-600 text-white"
                  : "text-slate-300 hover:bg-slate-700"
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Paper / PDF</span>
            </button>
            <button
              onClick={() => {
                setStudioMode("photo");
                setShowRightPanel(true);
              }}
              className={`h-8 px-2.5 text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                studioMode === "photo"
                  ? "bg-amber-500 text-slate-950"
                  : "text-amber-300 hover:bg-slate-700"
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Photo Print</span>
            </button>
            <button
              onClick={() => {
                setStudioMode("pvc");
                setShowRightPanel(true);
              }}
              className={`h-8 px-2.5 text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                studioMode === "pvc"
                  ? "bg-cyan-500 text-slate-950"
                  : "text-cyan-300 hover:bg-slate-700"
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>PVC Card</span>
            </button>
          </div>

          <button
            onClick={() =>
              studioMode === "photo"
                ? photoInputRef.current?.click()
                : studioMode === "pvc"
                ? pvcInputRef.current?.click()
                : fileInputRef.current?.click()
            }
            className="h-8 px-2.5 flex items-center gap-1 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg shadow transition cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>
              {studioMode === "photo"
                ? "Add Photo"
                : studioMode === "pvc"
                ? "Add Card (Front/Back)"
                : "Add File"}
            </span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,image/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) {
                processFiles(e.target.files);
                e.target.value = "";
              }
            }}
          />
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                placePhotoCopiesOnSheet(f);
                e.target.value = "";
              }
            }}
          />
          <input
            ref={pvcInputRef}
            type="file"
            multiple
            accept=".pdf,image/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                placePvcCardsOnSheet(e.target.files);
                e.target.value = "";
              }
            }}
          />
        </div>

        {/* Paper Size & Orientation */}
        <div className="flex flex-wrap items-center gap-1 bg-slate-800 px-2 py-1 rounded-lg border border-slate-700">
          <select
            value={paperSize}
            onChange={(e) => setPaperSize(e.target.value as PaperSizeId)}
            className="h-7 bg-slate-900 text-white text-xs font-semibold px-1.5 rounded border border-slate-600 focus:outline-none focus:border-emerald-500"
          >
            {Object.values(PAPER_SIZES).map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>

          <button
            onClick={() => setOrientation("portrait")}
            className={`h-7 px-2 rounded text-[11px] font-medium cursor-pointer ${
              orientation === "portrait"
                ? "bg-emerald-600 text-white"
                : "bg-slate-900 text-slate-300 hover:bg-slate-700"
            }`}
          >
            Portrait
          </button>
          <button
            onClick={() => setOrientation("landscape")}
            className={`h-7 px-2 rounded text-[11px] font-medium cursor-pointer ${
              orientation === "landscape"
                ? "bg-emerald-600 text-white"
                : "bg-slate-900 text-slate-300 hover:bg-slate-700"
            }`}
          >
            Landscape
          </button>
        </div>

        {/* High Quality & Deep Watermark/Color Selection (Up to 200%, white stays pure white) */}
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-800 px-2 py-1 rounded-lg border border-slate-700">
          <select
            value={printPreset}
            onChange={(e) => applyPreset(e.target.value as PrintQualityPreset)}
            className="h-7 bg-slate-900 text-amber-300 text-xs font-semibold px-1.5 rounded border border-slate-600 focus:outline-none"
            title="Select Print Quality & Watermark/Color Depth"
          >
            <option value="normal">Normal Print</option>
            <option value="high-deep">High Quality & Deep</option>
            <option value="extra-deep">Extra Deep Ink</option>
          </select>

          <span className="text-[11px] text-slate-300 font-medium whitespace-nowrap">
            Deep {deepness}%
          </span>
          <input
            type="range"
            min={0}
            max={200}
            step={5}
            value={deepness}
            onChange={(e) => setDeepness(Number(e.target.value))}
            className="w-20 accent-amber-400 cursor-pointer"
            title="Boost watermarks & colors up to 200% while keeping pure white clean"
          />
        </div>

        {/* Paper Zoom Controls */}
        <div className="flex items-center gap-1 bg-slate-800 px-1.5 py-1 rounded-lg border border-slate-700">
          <button
            onClick={() => setZoom((z) => Math.max(0.25, Number((z - 0.1).toFixed(2))))}
            className="w-7 h-7 flex items-center justify-center rounded hover:bg-slate-700 hover:text-emerald-400 cursor-pointer"
            title="Zoom Out Paper"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>

          <select
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="h-7 bg-slate-900 text-white text-[11px] font-mono px-1 rounded border border-slate-600 focus:outline-none"
            title="Select Paper Zoom"
          >
            <option value={0.5}>50%</option>
            <option value={0.75}>75%</option>
            <option value={0.85}>85%</option>
            <option value={1}>100%</option>
            <option value={1.25}>125%</option>
            <option value={1.5}>150%</option>
          </select>

          <button
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.1).toFixed(2))))}
            className="w-7 h-7 flex items-center justify-center rounded hover:bg-slate-700 hover:text-emerald-400 cursor-pointer"
            title="Zoom In Paper"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={fitZoomToScreen}
            className="h-7 px-2 flex items-center justify-center rounded bg-slate-900 hover:bg-slate-700 text-[11px] font-medium text-slate-200 border border-slate-600 cursor-pointer"
            title="Fit Paper to Screen"
          >
            Fit
          </button>
        </div>

        {/* Tools + PNG + Print + Edit Panel Toggle */}
        <div className="flex flex-wrap items-center gap-1">
          <button
            onClick={undo}
            disabled={historyIndex <= 0}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={redo}
            disabled={historyIndex >= history.length - 1}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
            title="Redo (Ctrl+Y)"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => setPanToolActive(false)}
            className={`w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer ${
              !isPanningMode ? "bg-slate-700 text-emerald-400" : "text-slate-300 hover:bg-slate-800"
            }`}
            title="Select & Move Items"
          >
            <MousePointer className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => setPanToolActive((p) => !p)}
            className={`w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer ${
              isPanningMode ? "bg-emerald-600 text-white" : "text-slate-300 hover:bg-slate-800"
            }`}
            title="Move Paper View (Hold Space + Drag)"
          >
            <Hand className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => addAnnotation("text")}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
            title="Add Text"
          >
            <Type className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => addAnnotation("whiteout")}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
            title="Add Whiteout Eraser Box"
          >
            <Square className="w-3.5 h-3.5 fill-white text-white" />
          </button>

          <button
            onClick={() => setShowSignatureModal(true)}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
            title="Draw Signature"
          >
            <PenTool className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={autoArrangeGridOnPage}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
            title="Auto-Arrange Items into Grid"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => setShowGrid((g) => !g)}
            className={`w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer ${
              showGrid ? "bg-slate-700 text-emerald-400" : "text-slate-300 hover:bg-slate-800"
            }`}
            title="Toggle Grid"
          >
            <Grid className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={exportSheetAsPng}
            className="h-8 px-2 flex items-center gap-1 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-medium rounded-lg cursor-pointer"
            title="Download Current Sheet as PNG"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PNG</span>
          </button>

          <button
            onClick={handlePrint}
            className="h-8 px-3 flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-lg shadow cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print ({pageCount})</span>
          </button>

          <button
            onClick={() => setShowRightPanel((v) => !v)}
            className={`h-8 px-2 rounded-lg border text-xs flex items-center gap-1 transition cursor-pointer ${
              showRightPanel
                ? "bg-blue-600/20 border-blue-500 text-blue-300"
                : "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700"
            }`}
            title="Show/Hide Edit Panel (Tab)"
          >
            <span className="font-medium">Edit</span>
            {showRightPanel ? <PanelRightClose className="w-3.5 h-3.5" /> : <PanelRightOpen className="w-3.5 h-3.5" />}
          </button>
        </div>
      </header>

      {/* FLOATING QUICK ACTION BAR WHEN AN ITEM IS SELECTED */}
      {selectedItem && !isPanningMode && (
        <div className="no-print fixed bottom-4 left-1/2 -translate-x-1/2 z-40 bg-slate-900/95 backdrop-blur text-white px-3 py-2 rounded-2xl shadow-2xl border border-slate-700 flex items-center gap-1.5">
          <span className="text-xs font-medium text-slate-300 max-w-[120px] truncate px-1.5">
            {selectedItem.name}
          </span>
          <div className="h-4 w-px bg-slate-700" />

          {(selectedItem.type === "image" || selectedItem.type === "pdf-page") && (
            <button
              onClick={() => setCroppingItem(selectedItem)}
              className="flex items-center gap-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-xs font-semibold cursor-pointer"
              title="Crop Edges"
            >
              <Crop className="w-3.5 h-3.5" />
              Crop
            </button>
          )}

          {selectedItem.type === "text" && (
            <>
              <button
                onClick={() =>
                  updateSelected({
                    fontWeight: selectedItem.fontWeight === "bold" ? "normal" : "bold",
                  })
                }
                className={`p-1.5 rounded-lg cursor-pointer ${
                  selectedItem.fontWeight === "bold"
                    ? "bg-blue-600 text-white"
                    : "hover:bg-slate-800 text-slate-200"
                }`}
                title="Bold Text"
              >
                <Bold className="w-4 h-4" />
              </button>
              <input
                type="color"
                value={selectedItem.color || "#0f172a"}
                onChange={(e) => updateSelected({ color: e.target.value })}
                className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                title="Text Color"
              />
            </>
          )}

          <button
            onClick={() =>
              updateSelected({ rotation: (selectedItem.rotation + 90) % 360 })
            }
            className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-200 cursor-pointer"
            title="Rotate 90°"
          >
            <RotateCw className="w-4 h-4" />
          </button>

          <button
            onClick={() => updateSelected({ flipH: !selectedItem.flipH })}
            className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-200 cursor-pointer"
            title="Flip Horizontal"
          >
            <FlipHorizontal className="w-4 h-4" />
          </button>

          <button
            onClick={() =>
              updateSelected({
                x: Math.round((paperDims.widthPx - selectedItem.width) / 2),
              })
            }
            className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-200 cursor-pointer"
            title="Center Horizontally on Paper"
          >
            <AlignCenterHorizontal className="w-4 h-4" />
          </button>

          <button
            onClick={() =>
              updateSelected({
                y: Math.round((paperDims.heightPx - selectedItem.height) / 2),
              })
            }
            className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-200 cursor-pointer"
            title="Center Vertically on Paper"
          >
            <AlignCenterVertical className="w-4 h-4" />
          </button>

          <button
            onClick={fitSelectedToPaper}
            className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-200 cursor-pointer"
            title="Fit to Full Paper"
          >
            <Maximize2 className="w-4 h-4" />
          </button>

          <button
            onClick={duplicateSelected}
            className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-200 cursor-pointer"
            title="Duplicate"
          >
            <Copy className="w-4 h-4" />
          </button>

          <button
            onClick={() => updateSelected({ locked: !selectedItem.locked })}
            className={`p-1.5 rounded-lg cursor-pointer ${
              selectedItem.locked ? "bg-amber-600 text-white" : "hover:bg-slate-800 text-slate-200"
            }`}
            title={selectedItem.locked ? "Unlock Position" : "Lock Position"}
          >
            {selectedItem.locked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
          </button>

          <button
            onClick={() => setShowRightPanel((v) => !v)}
            className="px-2 py-1 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs text-blue-300 font-medium cursor-pointer"
          >
            More...
          </button>

          <div className="h-4 w-px bg-slate-700" />

          <button
            onClick={() => {
              commitItems((prev) => prev.filter((i) => i.id !== selectedItem.id));
              setSelectedId(null);
            }}
            className="p-1.5 hover:bg-red-600/80 rounded-lg text-red-400 hover:text-white cursor-pointer"
            title="Delete Item"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* MAIN WORKSPACE */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* LEFT SIDEBAR: PAGES & LAYERS */}
        {showLeftPanel && (
          <aside className="no-print w-56 bg-white border-r border-slate-300 flex flex-col z-20 shrink-0 shadow-lg">
            <div className="p-3 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Paper Sheets ({pageCount})
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => {
                    setPageCount((c) => c + 1);
                    setActivePage(pageCount);
                  }}
                  className="flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 px-2 py-1 rounded cursor-pointer"
                  title="Add another blank sheet"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  + Page
                </button>
                <button
                  onClick={() => setShowLeftPanel(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                  title="Hide Panel"
                >
                  <PanelLeftClose className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-2 space-y-1.5 max-h-48 overflow-y-auto border-b border-slate-200">
              {Array.from({ length: pageCount }).map((_, idx) => {
                const countOnPage = items.filter((i) => i.pageIndex === idx).length;
                return (
                  <div
                    key={idx}
                    onClick={() => setActivePage(idx)}
                    className={`flex items-center justify-between px-2.5 py-2 rounded-lg text-xs cursor-pointer transition ${
                      activePage === idx
                        ? "bg-emerald-50 border border-emerald-500 text-emerald-900 font-semibold"
                        : "hover:bg-slate-100 text-slate-700 border border-transparent"
                    }`}
                  >
                    <span>
                      Page {idx + 1} ({PAPER_SIZES[paperSize].name})
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded-full">
                        {countOnPage}
                      </span>
                      {pageCount > 1 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteSheetAt(idx);
                          }}
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                          title="Delete Page"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-3 border-b border-slate-200 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-slate-500" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Page {activePage + 1} Items
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {items
                .filter((i) => i.pageIndex === activePage)
                .sort((a, b) => b.zIndex - a.zIndex)
                .map((item) => (
                  <div
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded text-xs cursor-pointer ${
                      selectedId === item.id
                        ? "bg-blue-50 text-blue-800 border border-blue-400 font-medium"
                        : "hover:bg-slate-100 text-slate-700"
                    }`}
                  >
                    <span className="truncate max-w-[140px]">{item.name}</span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        commitItems((prev) => prev.filter((x) => x.id !== item.id));
                        if (selectedId === item.id) setSelectedId(null);
                      }}
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

              {items.filter((i) => i.pageIndex === activePage).length === 0 && (
                <p className="text-xs text-slate-400 text-center py-6 px-2">
                  Drag & drop PDFs or images anywhere onto the paper.
                </p>
              )}
            </div>
          </aside>
        )}

        {/* CENTER INTERACTIVE PAPER WORKSPACE */}
        <main
          ref={workspaceRef}
          onWheel={handleWheel}
          onMouseDown={(e) => {
            if (isPanningMode || e.button === 1) {
              e.preventDefault();
              setDragMode({
                type: "pan",
                startX: e.clientX,
                startY: e.clientY,
                origPanX: pan.x,
                origPanY: pan.y,
              });
            } else if (e.target === e.currentTarget) {
              setSelectedId(null);
            }
          }}
          className={`flex-1 overflow-auto bg-slate-200/90 relative flex flex-col items-center py-6 ${
            isPanningMode ? "cursor-grab active:cursor-grabbing" : ""
          }`}
        >
          <div
            className="print-area-wrapper flex flex-col items-center gap-8 transition-transform duration-75"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: "top center",
            }}
          >
            {Array.from({ length: pageCount }).map((_, pIdx) => {
              const pageItems = items
                .filter((it) => it.pageIndex === pIdx)
                .sort((a, b) => a.zIndex - b.zIndex);

              return (
                <div key={pIdx} className="flex flex-col items-center">
                  {/* Sheet Header Bar with + Add Sheet & Delete Sheet */}
                  <div className="no-print mb-1.5 flex items-center gap-3 text-xs text-slate-600 font-medium">
                    <span>
                      Sheet {pIdx + 1} of {pageCount} — {PAPER_SIZES[paperSize].label} ({orientation}) • Zoom {Math.round(zoom * 100)}%
                    </span>
                    <button
                      onClick={() => {
                        setPageCount((c) => c + 1);
                        setActivePage(pageCount);
                      }}
                      className="text-emerald-700 hover:text-emerald-900 font-semibold cursor-pointer"
                    >
                      + Add Sheet
                    </button>
                    {pageCount > 1 && (
                      <button
                        onClick={() => deleteSheetAt(pIdx)}
                        className="flex items-center gap-1 text-red-600 hover:text-red-800 font-semibold cursor-pointer"
                        title="Delete This Sheet"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete Sheet
                      </button>
                    )}
                  </div>

                  {/* ACTUAL PAPER SHEET — Pure #ffffff background */}
                  <div
                    onMouseDown={(e) => {
                      setActivePage(pIdx);
                      if (!isPanningMode && e.target === e.currentTarget) {
                        setSelectedId(null);
                      }
                    }}
                    style={{
                      width: `${paperDims.widthPx}px`,
                      height: `${paperDims.heightPx}px`,
                      backgroundColor: "#ffffff",
                    }}
                    className={`paper-sheet bg-white relative overflow-hidden shadow-2xl transition-shadow ${
                      activePage === pIdx
                        ? "ring-2 ring-emerald-500/70"
                        : "ring-1 ring-slate-300"
                    }`}
                  >
                    {showGrid && (
                      <div
                        className="grid-overlay absolute inset-0 pointer-events-none opacity-25"
                        style={{
                          backgroundImage:
                            "linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)",
                          backgroundSize: "24px 24px",
                        }}
                      />
                    )}

                    {pageItems.length === 0 && (
                      <div
                        onClick={() =>
                          studioMode === "photo"
                            ? photoInputRef.current?.click()
                            : studioMode === "pvc"
                            ? pvcInputRef.current?.click()
                            : fileInputRef.current?.click()
                        }
                        className="no-print absolute inset-8 border-2 border-dashed border-slate-300 rounded-2xl flex flex-col items-center justify-center text-slate-400 hover:border-emerald-400 hover:text-emerald-600 transition cursor-pointer"
                      >
                        {studioMode === "photo" ? (
                          <Camera className="w-10 h-10 mb-2 opacity-70" />
                        ) : studioMode === "pvc" ? (
                          <CreditCard className="w-10 h-10 mb-2 opacity-70" />
                        ) : (
                          <Upload className="w-10 h-10 mb-2 opacity-70" />
                        )}
                        <p className="text-base font-semibold">
                          {studioMode === "photo"
                            ? "Drag & Drop Photo for Passport / Stamp / 4R Print"
                            : studioMode === "pvc"
                            ? "Drag & Drop NID / Driving License / Business Card Front & Back"
                            : "Drag & Drop PDF or Images Here"}
                        </p>
                        <p className="text-xs mt-1">
                          Or click to browse • Press Tab anytime to toggle side panels
                        </p>
                      </div>
                    )}

                    {pageItems.map((item) => {
                      const isSelected = item.id === selectedId;
                      const clipInset = `inset(${item.crop.top}% ${item.crop.right}% ${item.crop.bottom}% ${item.crop.left}%)`;

                      return (
                        <div
                          key={item.id}
                          onDoubleClick={() => {
                            if (item.type === "text") {
                              setShowRightPanel(true);
                            } else if (item.type === "image" || item.type === "pdf-page") {
                              setCroppingItem(item);
                            }
                          }}
                          onMouseDown={(e) => {
                            if (isPanningMode) return;
                            e.stopPropagation();
                            setActivePage(pIdx);
                            setSelectedId(item.id);
                            if (item.locked) return;
                            setDragMode({
                              type: "move",
                              itemId: item.id,
                              startX: e.clientX,
                              startY: e.clientY,
                              origX: item.x,
                              origY: item.y,
                            });
                          }}
                          style={{
                            position: "absolute",
                            left: `${item.x}px`,
                            top: `${item.y}px`,
                            width: `${item.width}px`,
                            height: `${item.height}px`,
                            transform: `rotate(${item.rotation}deg) scaleX(${
                              item.flipH ? -1 : 1
                            }) scaleY(${item.flipV ? -1 : 1})`,
                            borderRadius: item.roundedCorners ? "12px" : "0px",
                            border: item.cardBorder ? "1.5px solid #cbd5e1" : "none",
                            overflow: item.roundedCorners ? "hidden" : "visible",
                            opacity: item.opacity,
                            zIndex: item.zIndex,
                            cursor: isPanningMode
                              ? "grab"
                              : item.locked
                              ? "not-allowed"
                              : "move",
                          }}
                          className="group"
                        >
                          {(item.type === "image" ||
                            item.type === "pdf-page" ||
                            item.type === "signature") &&
                            item.src && (
                              <img
                                src={item.src}
                                alt={item.name}
                                draggable={false}
                                style={{
                                  width: "100%",
                                  height: "100%",
                                  objectFit: "fill",
                                  clipPath: clipInset,
                                  backgroundColor: "#ffffff",
                                  mixBlendMode: "normal",
                                  filter:
                                    studioMode === "photo" && item.type === "image"
                                      ? getPhotoStudioFilter()
                                      : studioMode === "pvc" && item.type === "image"
                                      ? getPvcStudioFilter()
                                      : getItemFilter(item),
                                }}
                                className="block select-none pointer-events-none"
                              />
                            )}

                          {item.type === "text" && (
                            <div
                              style={{
                                width: "100%",
                                height: "100%",
                                fontSize: `${item.fontSize || 18}px`,
                                color: item.color || "#0f172a",
                                backgroundColor: item.bgColor || "transparent",
                                fontWeight: item.fontWeight === "bold" ? 700 : 400,
                              }}
                              className="p-1.5 flex items-center leading-snug whitespace-pre-wrap break-words"
                            >
                              {item.text}
                            </div>
                          )}

                          {item.type === "whiteout" && (
                            <div
                              style={{
                                width: "100%",
                                height: "100%",
                                backgroundColor: item.bgColor || "#ffffff",
                              }}
                            />
                          )}

                          {isSelected && !isPanningMode && (
                            <div
                              className={`selection-outline absolute inset-0 border-2 ${
                                item.locked ? "border-amber-500" : "border-blue-500"
                              } pointer-events-none`}
                            >
                              {!item.locked &&
                                (["nw", "ne", "sw", "se"] as const).map((handle) => {
                                  const posClass =
                                    handle === "nw"
                                      ? "-top-1.5 -left-1.5 cursor-nwse-resize"
                                      : handle === "ne"
                                      ? "-top-1.5 -right-1.5 cursor-nesw-resize"
                                      : handle === "sw"
                                      ? "-bottom-1.5 -left-1.5 cursor-nesw-resize"
                                      : "-bottom-1.5 -right-1.5 cursor-nwse-resize";

                                  return (
                                    <div
                                      key={handle}
                                      onMouseDown={(e) => {
                                        e.stopPropagation();
                                        setDragMode({
                                          type: "resize",
                                          itemId: item.id,
                                          handle,
                                          startX: e.clientX,
                                          startY: e.clientY,
                                          origX: item.x,
                                          origY: item.y,
                                          origW: item.width,
                                          origH: item.height,
                                        });
                                      }}
                                      className={`resize-handle pointer-events-auto absolute w-3 h-3 bg-white border-2 border-blue-600 rounded-sm shadow ${posClass}`}
                                    />
                                  );
                                })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </main>

        {/* RIGHT INSPECTOR PANEL: PHOTO STUDIO OR PVC CARD STUDIO OR ITEM PROPERTIES */}
        {showRightPanel && (
          <aside className="no-print w-72 bg-white border-l border-slate-300 p-4 overflow-y-auto z-20 shrink-0 shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                {studioMode === "photo" ? (
                  <>
                    <Sliders className="w-3.5 h-3.5 text-amber-600" />
                    Photo Edit & Copy Print
                  </>
                ) : studioMode === "pvc" ? (
                  <>
                    <CreditCard className="w-3.5 h-3.5 text-cyan-600" />
                    PVC Card Studio
                  </>
                ) : (
                  "Properties & Adjustments"
                )}
              </span>
              <button
                onClick={() => setShowRightPanel(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                title="Hide Panel"
              >
                <PanelRightClose className="w-4 h-4" />
              </button>
            </div>

            {/* PHOTO EDIT & PRINT SECTION */}
            {studioMode === "photo" && (
              <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3 mb-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-950">Photo Size & Copies</span>
                  <button
                    onClick={() => photoInputRef.current?.click()}
                    className="text-[11px] bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold px-2 py-0.5 rounded cursor-pointer"
                  >
                    + Photo
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Standard Photo Size
                  </label>
                  <select
                    value={photoState.photoSizeId}
                    onChange={(e) =>
                      setPhotoState((p) => ({
                        ...p,
                        photoSizeId: e.target.value as PhotoSizePresetId,
                      }))
                    }
                    className="w-full text-xs font-semibold px-2 py-1.5 rounded border border-slate-300 bg-white"
                  >
                    {Object.values(PHOTO_SIZE_PRESETS).map((ps) => (
                      <option key={ps.id} value={ps.id}>
                        {ps.name}
                      </option>
                    ))}
                  </select>
                </div>

                {photoState.photoSizeId === "custom" && (
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label>
                      <span className="text-slate-600">Width (mm)</span>
                      <input
                        type="number"
                        value={photoState.customWidthMm}
                        onChange={(e) =>
                          setPhotoState((p) => ({
                            ...p,
                            customWidthMm: Math.max(5, Number(e.target.value)),
                          }))
                        }
                        className="mt-0.5 w-full px-2 py-1 border border-slate-300 rounded bg-white"
                      />
                    </label>
                    <label>
                      <span className="text-slate-600">Height (mm)</span>
                      <input
                        type="number"
                        value={photoState.customHeightMm}
                        onChange={(e) =>
                          setPhotoState((p) => ({
                            ...p,
                            customHeightMm: Math.max(5, Number(e.target.value)),
                          }))
                        }
                        className="mt-0.5 w-full px-2 py-1 border border-slate-300 rounded bg-white"
                      />
                    </label>
                  </div>
                )}

                <div>
                  <div className="flex justify-between text-xs text-slate-700 font-medium mb-1">
                    <span>Number of Copies</span>
                    <span>{photoState.copies}x</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {[1, 2, 4, 6, 8, 12].map((n) => (
                      <button
                        key={n}
                        onClick={() => {
                          setPhotoState((p) => ({ ...p, copies: n }));
                          if (selectedItem?.src) {
                            placePhotoCopiesOnSheet(selectedItem.src, n);
                          }
                        }}
                        className={`px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                          photoState.copies === n
                            ? "bg-amber-500 text-slate-950 border-amber-600"
                            : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                        }`}
                      >
                        {n}x
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => placePhotoCopiesOnSheet()}
                  className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold shadow cursor-pointer"
                >
                  Generate {photoState.copies} Copies on Sheet
                </button>

                {/* Photo Enhancement Sliders */}
                <div className="border-t border-amber-200 pt-2.5 space-y-2 text-xs">
                  <span className="text-[11px] font-bold text-amber-950 uppercase block">
                    Photo Color & Light
                  </span>

                  <div>
                    <div className="flex justify-between text-slate-600">
                      <span>Brightness</span>
                      <span>{photoState.brightness}%</span>
                    </div>
                    <input
                      type="range"
                      min={60}
                      max={150}
                      value={photoState.brightness}
                      onChange={(e) =>
                        setPhotoState((p) => ({ ...p, brightness: Number(e.target.value) }))
                      }
                      className="w-full accent-amber-600"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-slate-600">
                      <span>Contrast</span>
                      <span>{photoState.contrast}%</span>
                    </div>
                    <input
                      type="range"
                      min={60}
                      max={170}
                      value={photoState.contrast}
                      onChange={(e) =>
                        setPhotoState((p) => ({ ...p, contrast: Number(e.target.value) }))
                      }
                      className="w-full accent-amber-600"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-slate-600">
                      <span>Color / Saturation</span>
                      <span>{photoState.saturation}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={200}
                      value={photoState.saturation}
                      onChange={(e) =>
                        setPhotoState((p) => ({ ...p, saturation: Number(e.target.value) }))
                      }
                      className="w-full accent-amber-600"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-slate-600">
                      <span>Warmth / Tone</span>
                      <span>{photoState.warmth}°</span>
                    </div>
                    <input
                      type="range"
                      min={-30}
                      max={30}
                      value={photoState.warmth}
                      onChange={(e) =>
                        setPhotoState((p) => ({ ...p, warmth: Number(e.target.value) }))
                      }
                      className="w-full accent-amber-600"
                    />
                  </div>

                  <div className="flex items-center gap-3 pt-1">
                    <label className="flex items-center gap-1.5 text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={photoState.grayscale}
                        onChange={(e) =>
                          setPhotoState((p) => ({ ...p, grayscale: e.target.checked }))
                        }
                        className="rounded accent-amber-600"
                      />
                      B&W
                    </label>
                    <label className="flex items-center gap-1.5 text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={photoState.sepia}
                        onChange={(e) =>
                          setPhotoState((p) => ({ ...p, sepia: e.target.checked }))
                        }
                        className="rounded accent-amber-600"
                      />
                      Studio Warm
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* PVC CARD (NID / DRIVING LICENSE / BUSINESS CARD) SECTION */}
            {studioMode === "pvc" && (
              <div className="bg-cyan-50/70 border border-cyan-200 rounded-xl p-3 mb-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-cyan-950">PVC Card Format</span>
                  <button
                    onClick={() => pvcInputRef.current?.click()}
                    className="text-[11px] bg-cyan-500 hover:bg-cyan-600 text-slate-950 font-semibold px-2 py-0.5 rounded cursor-pointer"
                  >
                    + Front/Back
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Card Type (CR80 Standard)
                  </label>
                  <select
                    value={pvcState.pvcPresetId}
                    onChange={(e) =>
                      setPvcState((p) => ({
                        ...p,
                        pvcPresetId: e.target.value as PvcCardPresetId,
                      }))
                    }
                    className="w-full text-xs font-semibold px-2 py-1.5 rounded border border-slate-300 bg-white"
                  >
                    {Object.values(PVC_CARD_PRESETS).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {pvcState.pvcPresetId === "custom-pvc" && (
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label>
                      <span className="text-slate-600">Width (mm)</span>
                      <input
                        type="number"
                        step="0.1"
                        value={pvcState.customWidthMm}
                        onChange={(e) =>
                          setPvcState((p) => ({
                            ...p,
                            customWidthMm: Math.max(10, Number(e.target.value)),
                          }))
                        }
                        className="mt-0.5 w-full px-2 py-1 border border-slate-300 rounded bg-white"
                      />
                    </label>
                    <label>
                      <span className="text-slate-600">Height (mm)</span>
                      <input
                        type="number"
                        step="0.1"
                        value={pvcState.customHeightMm}
                        onChange={(e) =>
                          setPvcState((p) => ({
                            ...p,
                            customHeightMm: Math.max(10, Number(e.target.value)),
                          }))
                        }
                        className="mt-0.5 w-full px-2 py-1 border border-slate-300 rounded bg-white"
                      />
                    </label>
                  </div>
                )}

                <div>
                  <div className="flex justify-between text-xs text-slate-700 font-medium mb-1">
                    <span>Cards on Sheet</span>
                    <span>{pvcState.cardsPerSheet}</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {[1, 2, 4, 6].map((n) => (
                      <button
                        key={n}
                        onClick={() => {
                          setPvcState((p) => ({ ...p, cardsPerSheet: n }));
                          if (selectedItem?.src) {
                            placePvcCardsOnSheet([selectedItem.src], n);
                          }
                        }}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                          pvcState.cardsPerSheet === n
                            ? "bg-cyan-500 text-slate-950 border-cyan-600"
                            : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                        }`}
                      >
                        {n}x
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <label className="flex items-center gap-1.5 text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pvcState.roundedCorners}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setPvcState((p) => ({ ...p, roundedCorners: checked }));
                        if (selectedId) updateSelected({ roundedCorners: checked });
                      }}
                      className="rounded accent-cyan-600"
                    />
                    Round Corners
                  </label>
                  <label className="flex items-center gap-1.5 text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pvcState.showCardBorder}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setPvcState((p) => ({ ...p, showCardBorder: checked }));
                        if (selectedId) updateSelected({ cardBorder: checked });
                      }}
                      className="rounded accent-cyan-600"
                    />
                    Cut Guide Border
                  </label>
                </div>

                <button
                  onClick={() => placePvcCardsOnSheet()}
                  className="w-full py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-bold shadow cursor-pointer"
                >
                  Place {pvcState.cardsPerSheet} PVC Card(s) on Sheet
                </button>

                <div className="border-t border-cyan-200 pt-2.5 space-y-2 text-xs">
                  <span className="text-[11px] font-bold text-cyan-950 uppercase block">
                    Card Sharpness & Color
                  </span>
                  <div>
                    <div className="flex justify-between text-slate-600">
                      <span>Contrast</span>
                      <span>{pvcState.contrast}%</span>
                    </div>
                    <input
                      type="range"
                      min={80}
                      max={175}
                      value={pvcState.contrast}
                      onChange={(e) =>
                        setPvcState((p) => ({ ...p, contrast: Number(e.target.value) }))
                      }
                      className="w-full accent-cyan-600"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-slate-600">
                      <span>Saturation</span>
                      <span>{pvcState.saturation}%</span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={180}
                      value={pvcState.saturation}
                      onChange={(e) =>
                        setPvcState((p) => ({ ...p, saturation: Number(e.target.value) }))
                      }
                      className="w-full accent-cyan-600"
                    />
                  </div>
                </div>
              </div>
            )}

            {selectedItem ? (
              <div className="space-y-4">
                <div>
                  <p className="text-xs font-semibold text-slate-800 truncate">
                    {selectedItem.name}
                  </p>
                </div>

                {/* Text Formatting Section (Color, Size, Bold) */}
                {selectedItem.type === "text" && (
                  <div className="bg-blue-50/70 border border-blue-200 rounded-lg p-2.5 space-y-2.5">
                    <span className="text-[11px] font-bold text-blue-900 uppercase block">
                      Text Style (Color, Size & Bold)
                    </span>
                    <textarea
                      rows={3}
                      value={selectedItem.text || ""}
                      onChange={(e) => updateSelected({ text: e.target.value }, false)}
                      className="w-full text-xs p-2 border border-slate-300 rounded bg-white"
                    />
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <label>
                        <span className="text-slate-600">Font Size (px)</span>
                        <input
                          type="number"
                          min={8}
                          max={140}
                          value={selectedItem.fontSize || 18}
                          onChange={(e) =>
                            updateSelected({
                              fontSize: Math.max(8, Number(e.target.value)),
                            })
                          }
                          className="mt-0.5 w-full px-2 py-1 border border-slate-300 rounded bg-white"
                        />
                      </label>
                      <label>
                        <span className="text-slate-600">Text Color</span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <input
                            type="color"
                            value={selectedItem.color || "#0f172a"}
                            onChange={(e) => updateSelected({ color: e.target.value })}
                            className="w-8 h-7 p-0.5 border border-slate-300 rounded bg-white cursor-pointer"
                          />
                          <span className="text-[10px] font-mono text-slate-600 uppercase">
                            {selectedItem.color || "#0f172a"}
                          </span>
                        </div>
                      </label>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <button
                        onClick={() =>
                          updateSelected({
                            fontWeight: selectedItem.fontWeight === "bold" ? "normal" : "bold",
                          })
                        }
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold border transition cursor-pointer ${
                          selectedItem.fontWeight === "bold"
                            ? "bg-blue-600 text-white border-blue-700"
                            : "bg-white text-slate-800 border-slate-300 hover:bg-slate-100"
                        }`}
                      >
                        <Bold className="w-3.5 h-3.5" />
                        {selectedItem.fontWeight === "bold" ? "Bold ON" : "Make Bold"}
                      </button>

                      <div className="flex items-center gap-1">
                        {["#0f172a", "#dc2626", "#047857", "#1d4ed8"].map((preset) => (
                          <button
                            key={preset}
                            onClick={() => updateSelected({ color: preset })}
                            style={{ backgroundColor: preset }}
                            className="w-4 h-4 rounded-full border border-white shadow cursor-pointer"
                            title="Quick Color"
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Quick Actions */}
                <div className="grid grid-cols-2 gap-1.5">
                  {(selectedItem.type === "image" || selectedItem.type === "pdf-page") && (
                    <button
                      onClick={() => setCroppingItem(selectedItem)}
                      className="flex items-center justify-center gap-1.5 px-2 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      <Crop className="w-3.5 h-3.5" />
                      Crop
                    </button>
                  )}

                  <button
                    onClick={() =>
                      updateSelected({ rotation: (selectedItem.rotation + 90) % 360 })
                    }
                    className="flex items-center justify-center gap-1.5 px-2 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    Rotate 90°
                  </button>

                  <button
                    onClick={() => updateSelected({ flipH: !selectedItem.flipH })}
                    className="flex items-center justify-center gap-1.5 px-2 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    <FlipHorizontal className="w-3.5 h-3.5" />
                    Flip H
                  </button>

                  <button
                    onClick={() => updateSelected({ flipV: !selectedItem.flipV })}
                    className="flex items-center justify-center gap-1.5 px-2 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    <FlipVertical className="w-3.5 h-3.5" />
                    Flip V
                  </button>

                  <button
                    onClick={fitSelectedToPaper}
                    className="flex items-center justify-center gap-1.5 px-2 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    Fit Paper
                  </button>

                  <button
                    onClick={duplicateSelected}
                    className="flex items-center justify-center gap-1.5 px-2 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Duplicate
                  </button>
                </div>

                {/* Layer Order */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => updateSelected({ zIndex: selectedItem.zIndex + 1 })}
                    className="flex-1 flex items-center justify-center gap-1 py-1.5 bg-slate-100 hover:bg-slate-200 rounded text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                    Forward
                  </button>
                  <button
                    onClick={() =>
                      updateSelected({ zIndex: Math.max(1, selectedItem.zIndex - 1) })
                    }
                    className="flex-1 flex items-center justify-center gap-1 py-1.5 bg-slate-100 hover:bg-slate-200 rounded text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                    Backward
                  </button>
                </div>

                {/* Position & Size */}
                <div className="border-t border-slate-200 pt-3 space-y-2">
                  <span className="text-[11px] font-bold text-slate-500 uppercase">
                    Position & Size (px)
                  </span>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label className="block">
                      <span className="text-slate-500">X</span>
                      <input
                        type="number"
                        value={selectedItem.x}
                        onChange={(e) => updateSelected({ x: Number(e.target.value) })}
                        className="mt-0.5 w-full px-2 py-1 border border-slate-300 rounded"
                      />
                    </label>
                    <label className="block">
                      <span className="text-slate-500">Y</span>
                      <input
                        type="number"
                        value={selectedItem.y}
                        onChange={(e) => updateSelected({ y: Number(e.target.value) })}
                        className="mt-0.5 w-full px-2 py-1 border border-slate-300 rounded"
                      />
                    </label>
                    <label className="block">
                      <span className="text-slate-500">Width</span>
                      <input
                        type="number"
                        value={selectedItem.width}
                        onChange={(e) =>
                          updateSelected({ width: Math.max(10, Number(e.target.value)) })
                        }
                        className="mt-0.5 w-full px-2 py-1 border border-slate-300 rounded"
                      />
                    </label>
                    <label className="block">
                      <span className="text-slate-500">Height</span>
                      <input
                        type="number"
                        value={selectedItem.height}
                        onChange={(e) =>
                          updateSelected({ height: Math.max(10, Number(e.target.value)) })
                        }
                        className="mt-0.5 w-full px-2 py-1 border border-slate-300 rounded"
                      />
                    </label>
                  </div>

                  <div>
                    <label className="flex justify-between text-xs text-slate-600 mt-1">
                      <span>Rotation</span>
                      <span>{selectedItem.rotation}°</span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={360}
                      value={selectedItem.rotation}
                      onChange={(e) =>
                        updateSelected({ rotation: Number(e.target.value) }, false)
                      }
                      className="w-full accent-blue-600"
                    />
                  </div>
                </div>

                {/* Image & PDF Scan Enhancement */}
                {(selectedItem.type === "image" || selectedItem.type === "pdf-page") && (
                  <div className="border-t border-slate-200 pt-3 space-y-2">
                    <span className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      Scan & Print Cleanup
                    </span>

                    <div>
                      <label className="flex justify-between text-xs text-slate-600">
                        <span>Brightness</span>
                        <span>{selectedItem.brightness}%</span>
                      </label>
                      <input
                        type="range"
                        min={50}
                        max={160}
                        value={selectedItem.brightness}
                        onChange={(e) =>
                          updateSelected({ brightness: Number(e.target.value) }, false)
                        }
                        className="w-full accent-emerald-600"
                      />
                    </div>

                    <div>
                      <label className="flex justify-between text-xs text-slate-600">
                        <span>Contrast</span>
                        <span>{selectedItem.contrast}%</span>
                      </label>
                      <input
                        type="range"
                        min={50}
                        max={180}
                        value={selectedItem.contrast}
                        onChange={(e) =>
                          updateSelected({ contrast: Number(e.target.value) }, false)
                        }
                        className="w-full accent-emerald-600"
                      />
                    </div>

                    <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={selectedItem.grayscale}
                        onChange={(e) => updateSelected({ grayscale: e.target.checked })}
                        className="rounded accent-emerald-600"
                      />
                      Black & White Print Mode
                    </label>
                  </div>
                )}

                {/* Delete Item */}
                <div className="border-t border-slate-200 pt-3">
                  <button
                    onClick={() => {
                      commitItems((prev) => prev.filter((i) => i.id !== selectedItem.id));
                      setSelectedId(null);
                    }}
                    className="w-full flex items-center justify-center gap-1.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Item
                  </button>
                </div>
              </div>
            ) : (
              studioMode === "paper" && (
                <p className="text-xs text-slate-400 leading-relaxed">
                  Click any PDF page, image, signature, or text box on the paper to adjust its crop, rotation, contrast, or exact coordinates.
                </p>
              )
            )}
          </aside>
        )}
      </div>

      {/* FULLSCREEN DROP OVERLAY */}
      {isDraggingFile && (
        <div className="fixed inset-0 z-50 bg-emerald-900/75 backdrop-blur-xs flex items-center justify-center pointer-events-none no-print">
          <div className="bg-white px-10 py-8 rounded-2xl shadow-2xl text-center border-4 border-dashed border-emerald-500">
            <Upload className="w-12 h-12 text-emerald-600 mx-auto mb-3 animate-bounce" />
            <h3 className="text-xl font-bold text-slate-900">
              Drop PDF or Images to Place on Paper
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              Current Sheet: {PAPER_SIZES[paperSize].label}
            </p>
          </div>
        </div>
      )}

      {/* LOADING INDICATOR */}
      {isLoadingFile && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg text-xs font-medium flex items-center gap-2.5 no-print">
          <div className="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
          Rendering PDF / Image onto paper...
        </div>
      )}

      {/* CROP MODAL */}
      {croppingItem && (
        <CropModal
          item={croppingItem}
          onSave={(newCrop: CropBox) => {
            commitItems((prev) =>
              prev.map((it) =>
                it.id === croppingItem.id ? { ...it, crop: newCrop } : it
              )
            );
            setCroppingItem(null);
          }}
          onClose={() => setCroppingItem(null)}
        />
      )}

      {/* SIGNATURE DRAW MODAL */}
      {showSignatureModal && (
        <SignatureModal
          onSave={(dataUrl, width, height) => {
            const maxZ = items.reduce((max, i) => Math.max(max, i.zIndex), 1) + 1;
            const newSig: CanvasItem = {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              pageIndex: activePage,
              type: "signature",
              name: "Signature",
              src: dataUrl,
              x: Math.round((paperDims.widthPx - width) / 2),
              y: Math.round(paperDims.heightPx - height - 60),
              width,
              height,
              rotation: 0,
              opacity: 1,
              brightness: 100,
              contrast: 100,
              grayscale: false,
              crop: { top: 0, right: 0, bottom: 0, left: 0 },
              zIndex: maxZ,
            };
            commitItems((prev) => [...prev, newSig]);
            setSelectedId(newSig.id);
            setShowSignatureModal(false);
          }}
          onClose={() => setShowSignatureModal(false)}
        />
      )}
    </div>
  );
}