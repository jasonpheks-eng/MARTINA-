import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eraser,
  FlipHorizontal2,
  RotateCcw,
  Sliders,
  Sparkles,
} from 'lucide-react';
import type { ImageStyleConfig, ThemeColors } from '../studioFormat';

interface ImageStyleControlsProps {
  style?: ImageStyleConfig;
  onChange: (next: ImageStyleConfig) => void;
  themeColors: ThemeColors;
  onOpenBgRemover: () => void;
  defaultOpen?: boolean;
  compact?: boolean;
}

export function ImageStyleControls({
  style,
  onChange,
  themeColors,
  onOpenBgRemover,
  defaultOpen = false,
  compact = false,
}: ImageStyleControlsProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const current = style || {};

  const update = (patch: Partial<ImageStyleConfig>) => {
    onChange({ ...current, ...patch });
  };

  const resetAll = () => {
    onChange({
      scale: 100,
      offsetX: 0,
      offsetY: 0,
      flipX: false,
      flipY: false,
      blendMode: 'normal',
      bgColor: 'transparent',
      matchTheme: false,
      fit: 'cover',
      rounded: 'none',
      opacity: 100,
    });
  };

  const themeSwatches = [
    { id: 'transparent', label: 'None', color: 'transparent' },
    { id: 'theme-wine', label: 'Studio', color: themeColors.wine },
    { id: 'theme-card', label: 'Card', color: themeColors.cardBg },
    { id: 'theme-blush', label: 'Accent', color: themeColors.blush },
  ];

  return (
    <div className="rounded-xl bg-black/25 border border-white/10 overflow-hidden">
      <div className="p-2 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenBgRemover}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#ebd2d8]/15 hover:bg-[#ebd2d8]/25 text-[11px] font-bold text-[#ebd2d8] cursor-pointer transition-colors min-h-[36px]"
          >
            <Eraser size={13} />
            <span>Remove BG</span>
          </button>

          <button
            type="button"
            onClick={() => update({ flipX: !current.flipX })}
            className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-[11px] font-bold cursor-pointer transition-colors min-h-[36px] ${
              current.flipX
                ? 'bg-[#ebd2d8] text-[#3d111e]'
                : 'bg-white/8 text-white/80 hover:bg-white/15'
            }`}
          >
            <FlipHorizontal2 size={13} />
            <span>Flip</span>
          </button>

          <button
            type="button"
            onClick={() =>
              update({
                matchTheme: !current.matchTheme,
                bgColor:
                  !current.matchTheme && (!current.bgColor || current.bgColor === 'transparent')
                    ? 'theme-wine'
                    : current.bgColor,
              })
            }
            className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-[11px] font-bold cursor-pointer transition-colors min-h-[36px] ${
              current.matchTheme
                ? 'bg-[#ebd2d8] text-[#3d111e]'
                : 'bg-white/8 text-white/80 hover:bg-white/15'
            }`}
          >
            <Sparkles size={13} />
            <span>Blend</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] font-semibold text-white/85 cursor-pointer min-h-[36px]"
        >
          <Sliders size={12} />
          <span>{compact ? 'Adjust' : 'Adjust Image'}</span>
          {isOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>
      </div>

      {isOpen && (
        <div className="p-3 border-t border-white/10 bg-black/25 space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-white/75">
                <span>Zoom</span>
                <span className="font-mono text-[#ebd2d8]">{current.scale ?? 100}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={160}
                value={current.scale ?? 100}
                onChange={(e) => update({ scale: Number(e.target.value) })}
                className="w-full h-7 accent-[#ebd2d8] cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-white/75">
                <span>Move Left / Right</span>
                <span className="font-mono text-[#ebd2d8]">{current.offsetX ?? 0}px</span>
              </div>
              <input
                type="range"
                min={-80}
                max={80}
                value={current.offsetX ?? 0}
                onChange={(e) => update({ offsetX: Number(e.target.value) })}
                className="w-full h-7 accent-[#ebd2d8] cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-white/75">
                <span>Move Up / Down</span>
                <span className="font-mono text-[#ebd2d8]">{current.offsetY ?? 0}px</span>
              </div>
              <input
                type="range"
                min={-80}
                max={80}
                value={current.offsetY ?? 0}
                onChange={(e) => update({ offsetY: Number(e.target.value) })}
                className="w-full h-7 accent-[#ebd2d8] cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-white/70 mb-1">
                Frame Fit
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['cover', 'contain'] as const).map((fitMode) => (
                  <button
                    key={fitMode}
                    type="button"
                    onClick={() => update({ fit: fitMode })}
                    className={`py-2 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                      (current.fit || 'cover') === fitMode
                        ? 'bg-[#ebd2d8] text-[#3d111e]'
                        : 'bg-white/8 text-white/75'
                    }`}
                  >
                    {fitMode === 'cover' ? 'Fill Frame' : 'Show Whole'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-white/70 mb-1">
                Background Blend
              </label>
              <select
                value={current.blendMode || 'normal'}
                onChange={(e) =>
                  update({ blendMode: e.target.value as ImageStyleConfig['blendMode'] })
                }
                className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-base sm:text-xs text-white"
              >
                <option value="normal">Normal</option>
                <option value="screen">Hide Black BG</option>
                <option value="multiply">Hide White BG</option>
                <option value="lighten">Soften Dark BG</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-white/65 mr-1">Backdrop:</span>
              {themeSwatches.map((swatch) => {
                const active = (current.bgColor || 'transparent') === swatch.id;
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    onClick={() => update({ bgColor: swatch.id })}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      active
                        ? 'bg-white/20 text-white ring-1 ring-[#ebd2d8]'
                        : 'bg-black/40 text-white/70'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                      style={{
                        backgroundColor: swatch.color === 'transparent' ? '#222' : swatch.color,
                      }}
                    />
                    <span>{swatch.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-white/65 hover:text-white cursor-pointer py-1 px-2"
            >
              <RotateCcw size={12} /> Reset
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
