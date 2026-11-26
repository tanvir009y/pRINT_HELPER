"use client";

import React, { useState } from "react";
import { Check, X, RotateCcw } from "lucide-react";
import { CanvasItem, CropBox } from "@/lib/types";

interface CropModalProps {
  item: CanvasItem;
  onSave: (newCrop: CropBox) => void;
  onClose: () => void;
}

export default function CropModal({ item, onSave, onClose }: CropModalProps) {
  const [crop, setCrop] = useState<CropBox>({ ...item.crop });

  const handleChange = (side: keyof CropBox, value: number) => {
    const clamped = Math.max(0, Math.min(85, value));
    setCrop((prev) => {
      const next = { ...prev, [side]: clamped };
      if (next.top + next.bottom > 90) {
        if (side === "top") next.bottom = 90 - clamped;
        else next.top = 90 - clamped;
      }
      if (next.left + next.right > 90) {
        if (side === "left") next.right = 90 - clamped;
        else next.left = 90 - clamped;
      }
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 no-print">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col">
        <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
          <h3 className="font-semibold text-base">Crop Item — {item.name}</h3>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-700 text-slate-300 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 bg-slate-100 flex flex-col items-center justify-center">
          <div className="relative max-h-[360px] max-w-full overflow-hidden border border-slate-300 bg-white shadow">
            {item.src && (
              <img
                src={item.src}
                alt="Crop preview"
                className="max-h-[360px] w-auto block select-none"
              />
            )}
            <div
              className="absolute top-0 left-0 right-0 bg-black/60 pointer-events-none"
              style={{ height: `${crop.top}%` }}
            />
            <div
              className="absolute bottom-0 left-0 right-0 bg-black/60 pointer-events-none"
              style={{ height: `${crop.bottom}%` }}
            />
            <div
              className="absolute left-0 bg-black/60 pointer-events-none"
              style={{
                top: `${crop.top}%`,
                bottom: `${crop.bottom}%`,
                width: `${crop.left}%`,
              }}
            />
            <div
              className="absolute right-0 bg-black/60 pointer-events-none"
              style={{
                top: `${crop.top}%`,
                bottom: `${crop.bottom}%`,
                width: `${crop.right}%`,
              }}
            />
            <div
              className="absolute border-2 border-emerald-400 pointer-events-none"
              style={{
                top: `${crop.top}%`,
                bottom: `${crop.bottom}%`,
                left: `${crop.left}%`,
                right: `${crop.right}%`,
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-4 w-full mt-5 bg-white p-4 rounded-lg border border-slate-200">
            <div>
              <label className="flex justify-between text-xs font-medium text-slate-600 mb-1">
                <span>Crop Top</span>
                <span>{crop.top}%</span>
              </label>
              <input
                type="range"
                min={0}
                max={80}
                value={crop.top}
                onChange={(e) => handleChange("top", Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>

            <div>
              <label className="flex justify-between text-xs font-medium text-slate-600 mb-1">
                <span>Crop Bottom</span>
                <span>{crop.bottom}%</span>
              </label>
              <input
                type="range"
                min={0}
                max={80}
                value={crop.bottom}
                onChange={(e) => handleChange("bottom", Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>

            <div>
              <label className="flex justify-between text-xs font-medium text-slate-600 mb-1">
                <span>Crop Left</span>
                <span>{crop.left}%</span>
              </label>
              <input
                type="range"
                min={0}
                max={80}
                value={crop.left}
                onChange={(e) => handleChange("left", Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>

            <div>
              <label className="flex justify-between text-xs font-medium text-slate-600 mb-1">
                <span>Crop Right</span>
                <span>{crop.right}%</span>
              </label>
              <input
                type="range"
                min={0}
                max={80}
                value={crop.right}
                onChange={(e) => handleChange("right", Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-white border-t border-slate-200 flex items-center justify-between">
          <button
            onClick={() => setCrop({ top: 0, right: 0, bottom: 0, left: 0 })}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100"
          >
            <RotateCcw className="w-4 h-4" />
            Reset Crop
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              onClick={() => onSave(crop)}
              className="flex items-center gap-1.5 px-4 py-1.5 text-sm font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-sm"
            >
              <Check className="w-4 h-4" />
              Apply Crop
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
