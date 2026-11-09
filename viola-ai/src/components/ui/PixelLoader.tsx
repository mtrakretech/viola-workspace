'use client';

import { useState, useEffect } from 'react';

interface PixelLoaderProps {
  label?: string;
  showTimer?: boolean;
}

export function PixelLoader({ label = 'REASONING', showTimer = true }: PixelLoaderProps) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const start = Date.now();
    const interval = setInterval(() => {
      setElapsed((Date.now() - start) / 1000);
    }, 100);

    return () => clearInterval(interval);
  }, []);

  return (
    <div role="status" className="flex w-fit items-center gap-2 px-2 py-1 bg-[var(--ui-color-dfb660dae9,#0b0a12)] border border-white/15 font-mono">
      {/* 3x3 Pixel Grid Loader */}
      <span aria-hidden="true" className="grid shrink-0 grid-cols-3 gap-[2px]">
        <span className="w-1 h-1 bg-viola-400" style={{ animation: 'pixel-on 650ms ease-in-out 90ms infinite' }} />
        <span className="w-1 h-1 bg-viola-400" style={{ animation: 'pixel-on 650ms ease-in-out 180ms infinite' }} />
        <span className="w-1 h-1 bg-viola-400" style={{ animation: 'pixel-on 650ms ease-in-out 270ms infinite' }} />
        <span className="w-1 h-1 bg-viola-400" style={{ animation: 'pixel-on 650ms ease-in-out 0ms infinite' }} />
        <span className="w-1 h-1 bg-viola-300" style={{ animation: 'pixel-on 650ms ease-in-out 90ms infinite' }} />
        <span className="w-1 h-1 bg-viola-400" style={{ animation: 'pixel-on 650ms ease-in-out 180ms infinite' }} />
        <span className="w-1 h-1 bg-viola-400" style={{ animation: 'pixel-on 650ms ease-in-out 90ms infinite' }} />
        <span className="w-1 h-1 bg-viola-400" style={{ animation: 'pixel-on 650ms ease-in-out 180ms infinite' }} />
        <span className="w-1 h-1 bg-viola-400" style={{ animation: 'pixel-on 650ms ease-in-out 270ms infinite' }} />
      </span>

      {/* Shimmer Text */}
      <span className="animate-shimmer-text text-[11px] font-bold tracking-wider">
        {label}
      </span>

      {/* Elapsed Time Counter */}
      {showTimer && (
        <span className="text-[10px] text-muted-foreground tabular-nums">
          [{elapsed.toFixed(1)}s]
        </span>
      )}
    </div>
  );
}
