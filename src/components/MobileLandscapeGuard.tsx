import React, { useEffect, useState } from 'react';
import { Maximize2, RotateCw, Smartphone } from 'lucide-react';
import {
  getViewportInfo,
  tryLockLandscapeOrientation,
  ViewportInfo,
} from '../utils/mobileViewport';

export const MobileLandscapeGuard: React.FC = () => {
  const [viewport, setViewport] = useState<ViewportInfo>(() => getViewportInfo());
  const [attemptedFullscreen, setAttemptedFullscreen] = useState(false);

  useEffect(() => {
    const refresh = () => {
      setViewport(getViewportInfo());
    };

    refresh();

    if (viewport.isMobileDevice) {
      void tryLockLandscapeOrientation(false);
    }

    const onOrientationChange = () => {
      refresh();
      setTimeout(refresh, 120);
      setTimeout(refresh, 320);
    };

    window.addEventListener('resize', refresh);
    window.addEventListener('orientationchange', onOrientationChange);
    window.screen?.orientation?.addEventListener?.('change', onOrientationChange);
    window.visualViewport?.addEventListener('resize', refresh);

    return () => {
      window.removeEventListener('resize', refresh);
      window.removeEventListener('orientationchange', onOrientationChange);
      window.screen?.orientation?.removeEventListener?.('change', onOrientationChange);
      window.visualViewport?.removeEventListener('resize', refresh);
    };
  }, [viewport.isMobileDevice]);

  // Attempt landscape lock automatically on first mobile touch gesture when already horizontal
  useEffect(() => {
    if (!viewport.isMobileDevice) return;
    const handleFirstTouch = () => {
      void tryLockLandscapeOrientation(false);
    };
    window.addEventListener('pointerdown', handleFirstTouch, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstTouch);
    };
  }, [viewport.isMobileDevice]);

  // Never show orientation blocker on desktops or notebooks
  if (!viewport.isMobileDevice || !viewport.isPortrait) {
    return null;
  }

  const handleActivateHorizontalFullscreen = async () => {
    setAttemptedFullscreen(true);
    await tryLockLandscapeOrientation(true);
    setTimeout(() => {
      setViewport(getViewportInfo());
    }, 180);
  };

  return (
    <div
      className="fixed inset-0 z-[9999] bg-[#04070f] flex flex-col items-center justify-center p-6 text-center select-none pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Modo horizontal obrigatório"
    >
      <div className="max-w-xs w-full bg-[#0b101b] border border-cyan-400/35 rounded-2xl p-6 shadow-2xl flex flex-col items-center gap-4">
        <div className="relative w-16 h-16 rounded-2xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center">
          <Smartphone className="w-8 h-8 text-cyan-300 rotate-90 transition-transform" />
          <RotateCw className="w-4 h-4 text-amber-300 absolute -top-1.5 -right-1.5 bg-[#0b101b] rounded-full p-0.5" />
        </div>

        <div>
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-amber-400">
            GP LEGACY
          </div>
          <h2 className="font-display text-lg font-black text-white uppercase mt-1">
            Modo Horizontal Obrigatório
          </h2>
          <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
            Gire o seu celular para a posição horizontal (paisagem) para jogar com a tela completa e os controles ajustados.
          </p>
        </div>

        <button
          type="button"
          onClick={handleActivateHorizontalFullscreen}
          className="w-full min-h-[44px] px-4 py-2.5 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 text-slate-950 font-display font-black text-xs uppercase rounded-xl flex items-center justify-center gap-2 shadow-lg"
        >
          <Maximize2 className="w-4 h-4" />
          Ativar Tela Cheia Horizontal
        </button>

        {attemptedFullscreen && (
          <p className="text-[11px] text-amber-300/90 leading-snug">
            Se o aparelho não girar automaticamente, desbloqueie a rotação de tela do celular e vire-o de lado.
          </p>
        )}
      </div>
    </div>
  );
};
