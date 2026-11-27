import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { InputState } from '../game/physicsEngine';

interface VirtualControlsProps {
  onInputUpdate: (updater: (prev: InputState) => InputState) => void;
  showSteeringArrows?: boolean;
  pedalSize?: number; // 0.75..1.35
  pedalOpacity?: number; // 0.25..0.9
  pedalBottomOffset?: number; // px from bottom
}

const EMPTY_POINTER_STATE = {
  forward: false,
  backward: false,
  left: false,
  right: false,
};

export const VirtualControls: React.FC<VirtualControlsProps> = ({
  onInputUpdate,
  showSteeringArrows = true,
  pedalSize = 1.0,
  pedalOpacity = 0.72,
  pedalBottomOffset = 22,
}) => {
  const [pressed, setPressed] = useState(EMPTY_POINTER_STATE);
  const activePointersRef = useRef<Map<number, keyof typeof EMPTY_POINTER_STATE>>(new Map());
  const onInputUpdateRef = useRef(onInputUpdate);
  onInputUpdateRef.current = onInputUpdate;

  const syncFromActivePointers = useCallback(() => {
    const next = { ...EMPTY_POINTER_STATE };
    activePointersRef.current.forEach((actionKey) => {
      next[actionKey] = true;
    });
    setPressed(next);
    onInputUpdateRef.current((prev) => ({
      ...prev,
      forward: next.forward,
      backward: next.backward,
      left: next.left,
      right: next.right,
    }));
  }, []);

  const clearAllPointers = useCallback(() => {
    if (activePointersRef.current.size === 0) return;
    activePointersRef.current.clear();
    syncFromActivePointers();
  }, [syncFromActivePointers]);

  useEffect(() => {
    const handleGlobalPointerEnd = (e: PointerEvent) => {
      if (activePointersRef.current.has(e.pointerId)) {
        activePointersRef.current.delete(e.pointerId);
        syncFromActivePointers();
      }
    };
    window.addEventListener('pointerup', handleGlobalPointerEnd);
    window.addEventListener('pointercancel', handleGlobalPointerEnd);
    window.addEventListener('blur', clearAllPointers);
    return () => {
      window.removeEventListener('pointerup', handleGlobalPointerEnd);
      window.removeEventListener('pointercancel', handleGlobalPointerEnd);
      window.removeEventListener('blur', clearAllPointers);
      activePointersRef.current.clear();
      onInputUpdateRef.current((prev) => ({
        ...prev,
        ...EMPTY_POINTER_STATE,
      }));
    };
  }, [syncFromActivePointers, clearAllPointers]);

  const bindPointer = (key: keyof typeof EMPTY_POINTER_STATE) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic clicks
      }
      activePointersRef.current.set(e.pointerId, key);
      syncFromActivePointers();
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      if (activePointersRef.current.has(e.pointerId)) {
        activePointersRef.current.delete(e.pointerId);
        syncFromActivePointers();
      }
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (activePointersRef.current.has(e.pointerId)) {
        activePointersRef.current.delete(e.pointerId);
        syncFromActivePointers();
      }
    },
    onLostPointerCapture: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (activePointersRef.current.has(e.pointerId)) {
        activePointersRef.current.delete(e.pointerId);
        syncFromActivePointers();
      }
    },
    onContextMenu: (e: React.MouseEvent<HTMLButtonElement>) => e.preventDefault(),
  });

  const pedalOpacityClamped = Math.max(0.25, Math.min(0.92, pedalOpacity));
  const scaleClamped = Math.max(0.75, Math.min(1.35, pedalSize));

  return (
    <div
      data-testid="virtual-controls-overlay"
      className="fixed inset-x-0 px-4 md:px-6 mobile-land:px-[max(12px,env(safe-area-inset-left))] mobile-land:!bottom-[max(10px,env(safe-area-inset-bottom))] flex justify-between items-end pointer-events-none z-30 select-none"
      style={{ bottom: `${pedalBottomOffset}px`, touchAction: 'none' }}
    >
      {/* Left: Translucent 3D Steering Arrow Buttons (Left / Right) — stationary across countdown -> racing */}
      {showSteeringArrows ? (
        <div
          className="flex items-end gap-2.5 mobile-land:gap-2 pointer-events-auto mb-[154px] lg:mb-0 lg:ml-[362px] mobile-land:!mb-0 mobile-land:!ml-0"
          style={{
            opacity: pedalOpacityClamped,
            transform: `scale(${scaleClamped})`,
            transformOrigin: 'bottom left',
            touchAction: 'none',
          }}
        >
          <button
            type="button"
            data-testid="steer-left"
            aria-label="Virar à esquerda"
            {...bindPointer('left')}
            className="relative w-16 h-16 md:w-[68px] md:h-[68px] mobile-land:w-[58px] mobile-land:h-[58px] rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-transform duration-75 cursor-pointer"
            style={{
              touchAction: 'none',
              borderColor: pressed.left ? 'rgba(34,211,238,0.98)' : 'rgba(148,163,184,0.48)',
              background: pressed.left
                ? 'linear-gradient(160deg, rgba(34,211,238,0.46) 0%, rgba(14,116,144,0.58) 60%, rgba(15,23,42,0.7) 100%)'
                : 'linear-gradient(160deg, rgba(255,255,255,0.16) 0%, rgba(56,189,248,0.14) 45%, rgba(15,23,42,0.36) 100%)',
              boxShadow: pressed.left
                ? 'inset 0 3px 12px rgba(34,211,238,0.55), 0 2px 6px rgba(0,0,0,0.55)'
                : 'inset 0 1px 0 rgba(255,255,255,0.45), inset 0 -4px 10px rgba(0,0,0,0.45), 0 10px 20px rgba(0,0,0,0.4)',
              transform: pressed.left
                ? 'perspective(460px) rotateY(-12deg) translateY(3px) scale(0.95)'
                : 'perspective(460px) rotateY(0deg) translateY(0px)',
            }}
          >
            <ArrowLeft className="w-7 h-7 mobile-land:w-6 mobile-land:h-6 text-cyan-100 drop-shadow" />
            <span className="text-[8px] font-black tracking-wider uppercase text-cyan-100/90">
              ESQ
            </span>
          </button>

          <button
            type="button"
            data-testid="steer-right"
            aria-label="Virar à direita"
            {...bindPointer('right')}
            className="relative w-16 h-16 md:w-[68px] md:h-[68px] mobile-land:w-[58px] mobile-land:h-[58px] rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-transform duration-75 cursor-pointer"
            style={{
              touchAction: 'none',
              borderColor: pressed.right ? 'rgba(34,211,238,0.98)' : 'rgba(148,163,184,0.48)',
              background: pressed.right
                ? 'linear-gradient(160deg, rgba(34,211,238,0.46) 0%, rgba(14,116,144,0.58) 60%, rgba(15,23,42,0.7) 100%)'
                : 'linear-gradient(160deg, rgba(255,255,255,0.16) 0%, rgba(56,189,248,0.14) 45%, rgba(15,23,42,0.36) 100%)',
              boxShadow: pressed.right
                ? 'inset 0 3px 12px rgba(34,211,238,0.55), 0 2px 6px rgba(0,0,0,0.55)'
                : 'inset 0 1px 0 rgba(255,255,255,0.45), inset 0 -4px 10px rgba(0,0,0,0.45), 0 10px 20px rgba(0,0,0,0.4)',
              transform: pressed.right
                ? 'perspective(460px) rotateY(12deg) translateY(3px) scale(0.95)'
                : 'perspective(460px) rotateY(0deg) translateY(0px)',
            }}
          >
            <ArrowRight className="w-7 h-7 mobile-land:w-6 mobile-land:h-6 text-cyan-100 drop-shadow" />
            <span className="text-[8px] font-black tracking-wider uppercase text-cyan-100/90">
              DIR
            </span>
          </button>
        </div>
      ) : (
        <div />
      )}

      {/* Right: Translucent 3D Acrylic/Glass Automotive Pedals (Brake + Gas) — stationary across countdown -> racing */}
      <div
        className="flex items-end gap-3 mobile-land:gap-2 pointer-events-auto mb-[154px] lg:mb-0 lg:mr-[378px] mobile-land:!mb-0 mobile-land:!mr-0"
        style={{
          opacity: pedalOpacityClamped,
          transform: `scale(${scaleClamped})`,
          transformOrigin: 'bottom right',
          touchAction: 'none',
        }}
      >
        {/* 3D Transparent Brake Pedal */}
        <button
          type="button"
          data-testid="brake-pedal"
          aria-label="Freio"
          {...bindPointer('backward')}
          className="relative w-16 h-20 md:w-[70px] md:h-[88px] mobile-land:w-[54px] mobile-land:h-[68px] rounded-xl border flex flex-col items-center justify-between py-2 px-1.5 mobile-land:py-1.5 transition-transform duration-75 cursor-pointer"
          style={{
            touchAction: 'none',
            borderColor: pressed.backward ? 'rgba(248,113,113,0.95)' : 'rgba(248,113,113,0.45)',
            background: pressed.backward
              ? 'linear-gradient(160deg, rgba(239,68,68,0.42) 0%, rgba(127,29,29,0.52) 60%, rgba(15,23,42,0.65) 100%)'
              : 'linear-gradient(160deg, rgba(255,255,255,0.16) 0%, rgba(239,68,68,0.14) 45%, rgba(15,23,42,0.34) 100%)',
            boxShadow: pressed.backward
              ? 'inset 0 4px 12px rgba(239,68,68,0.55), 0 2px 6px rgba(0,0,0,0.55)'
              : 'inset 0 1px 0 rgba(255,255,255,0.45), inset 0 -4px 10px rgba(0,0,0,0.45), 0 10px 20px rgba(0,0,0,0.4)',
            transform: pressed.backward
              ? 'perspective(460px) rotateX(18deg) translateY(5px) scale(0.96)'
              : 'perspective(460px) rotateX(8deg) translateY(0px)',
          }}
        >
          <span className="w-10 h-0.5 rounded-full bg-white/45" />
          <div className="flex flex-col gap-1.5 mobile-land:gap-1 w-full px-1.5 my-auto">
            <span className="h-1 w-full rounded-full bg-red-200/35 border border-white/15" />
            <span className="h-1 w-full rounded-full bg-red-200/35 border border-white/15" />
            <span className="h-1 w-full rounded-full bg-red-200/35 border border-white/15" />
          </div>
          <span className="text-[9px] mobile-land:text-[8px] font-black tracking-wider uppercase text-red-100 drop-shadow">
            FREIO
          </span>
        </button>

        {/* 3D Transparent Accelerator (Gas) Pedal */}
        <button
          type="button"
          data-testid="gas-pedal"
          aria-label="Acelerador"
          {...bindPointer('forward')}
          className="relative w-16 h-24 md:w-[72px] md:h-[108px] mobile-land:w-[58px] mobile-land:h-[82px] rounded-xl border flex flex-col items-center justify-between py-2.5 px-1.5 mobile-land:py-1.5 transition-transform duration-75 cursor-pointer"
          style={{
            touchAction: 'none',
            borderColor: pressed.forward ? 'rgba(52,211,153,0.98)' : 'rgba(52,211,153,0.48)',
            background: pressed.forward
              ? 'linear-gradient(160deg, rgba(16,185,129,0.46) 0%, rgba(6,78,59,0.56) 60%, rgba(15,23,42,0.65) 100%)'
              : 'linear-gradient(160deg, rgba(255,255,255,0.18) 0%, rgba(16,185,129,0.15) 45%, rgba(15,23,42,0.34) 100%)',
            boxShadow: pressed.forward
              ? 'inset 0 4px 14px rgba(16,185,129,0.6), 0 2px 8px rgba(16,185,129,0.28)'
              : 'inset 0 1px 0 rgba(255,255,255,0.5), inset 0 -4px 12px rgba(0,0,0,0.45), 0 12px 24px rgba(0,0,0,0.45)',
            transform: pressed.forward
              ? 'perspective(460px) rotateX(18deg) translateY(6px) scale(0.96)'
              : 'perspective(460px) rotateX(8deg) translateY(0px)',
          }}
        >
          <span className="w-10 h-0.5 rounded-full bg-white/50" />
          <div className="flex flex-col gap-2 mobile-land:gap-1 w-full px-1.5 my-auto">
            <span className="h-1 w-full rounded-full bg-emerald-200/40 border border-white/20" />
            <span className="h-1 w-full rounded-full bg-emerald-200/40 border border-white/20" />
            <span className="h-1 w-full rounded-full bg-emerald-200/40 border border-white/20" />
            <span className="h-1 w-full rounded-full bg-emerald-200/40 border border-white/20" />
          </div>
          <span className="text-[9px] mobile-land:text-[8px] font-black tracking-wider uppercase text-emerald-100 drop-shadow">
            ACELERAR
          </span>
        </button>
      </div>
    </div>
  );
};
