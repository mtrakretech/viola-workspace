import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight, Check } from 'lucide-react';

export interface SatisfyingDownloadButtonProps {
  fileName?: string;
  fileUrl?: string;
  fileSize?: string;
  onDownload?: () => void | Promise<void>;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  autoResetDelay?: number;
}

type DownloadStage = 'idle' | 'downloading' | 'done';

export const SatisfyingDownloadButton: React.FC<SatisfyingDownloadButtonProps> = ({
  fileName = 'file',
  fileUrl,
  fileSize,
  onDownload,
  size = 'md',
  className = '',
  autoResetDelay = 1400,
}) => {
  const [stage, setStage] = useState<DownloadStage>('idle');
  const [progress, setProgress] = useState(0);
  const animFrameRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const resetTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Trigger actual file download
  const triggerActualDownload = async () => {
    try {
      if (onDownload) {
        await onDownload();
      } else {
        const targetUrl = fileUrl || `data:text/plain;charset=utf-8,${encodeURIComponent(`Viola Studio Attachment: ${fileName}\nSize: ${fileSize || 'Standard'}\nDownloaded successfully.`)}`;
        
        // If it's an external HTTP/HTTPS URL, try fetching as blob so browser triggers true file save dialog with fileName
        if (targetUrl.startsWith('http://') || targetUrl.startsWith('https://')) {
          try {
            const response = await fetch(targetUrl, { mode: 'cors' });
            if (response.ok) {
              const blob = await response.blob();
              const blobUrl = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = blobUrl;
              link.download = fileName;
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
              return;
            }
          } catch (e) {
            // Fallback to direct anchor if cors fetch fails
          }
        }

        const link = document.createElement('a');
        link.href = targetUrl;
        link.download = fileName;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (err) {
      console.error('Download error:', err);
    }
  };

  const clearTimers = () => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();

    if (stage !== 'idle') return;

    clearTimers();
    setStage('downloading');
    setProgress(0);
    startTimeRef.current = performance.now();

    // Trigger download right away for instant responsiveness
    triggerActualDownload();

    const duration = 420; // Fast, snappy, satisfying 420ms progress animation

    const updateProgress = (now: number) => {
      if (!startTimeRef.current) return;
      const elapsed = now - startTimeRef.current;
      const rawProgress = Math.min(elapsed / duration, 1);
      
      // Smooth progression
      const easeProgress = Math.pow(rawProgress, 0.82) * 100;
      setProgress(Math.round(easeProgress));

      if (rawProgress < 1) {
        animFrameRef.current = requestAnimationFrame(updateProgress);
      } else {
        setProgress(100);
        setStage('done');

        // Auto reset after delay
        if (autoResetDelay > 0) {
          resetTimerRef.current = setTimeout(() => {
            setStage('idle');
            setProgress(0);
          }, autoResetDelay);
        }
      }
    };

    animFrameRef.current = requestAnimationFrame(updateProgress);
  };

  // Dimensions based on size
  const heightPx = size === 'sm' ? 36 : size === 'lg' ? 52 : 44;
  const widthPx = size === 'sm' ? 170 : size === 'lg' ? 240 : 205;
  const knobSize = heightPx - 8;
  const padding = 4;

  return (
    <div className={`relative inline-flex items-center select-none ${className}`}>
      <motion.button
        type="button"
        onClick={handleClick}
        disabled={stage === 'downloading'}
        whileHover={stage === 'idle' ? { scale: 1.02 } : {}}
        whileTap={stage === 'idle' ? { scale: 0.98 } : {}}
        style={{
          width: widthPx,
          height: heightPx,
          borderRadius: 9999,
        }}
        className="relative overflow-hidden flex items-center justify-between bg-[var(--ui-color-8418fd39ce,#191B22)] text-white font-sans font-medium cursor-pointer shadow-[0_8px_24px_rgba(0,0,0,0.4)] transition-shadow hover:shadow-[0_10px_28px_rgba(0,0,0,0.6)]"
      >
        {/* PROGRESS FILL (Vibrant Sky Blue #00A3FF, animates from left to right) */}
        {stage === 'downloading' && (
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ ease: 'linear', duration: 0.05 }}
            className="absolute left-0 top-0 bottom-0 bg-[var(--ui-color-cb816b7fc7,#00A3FF)] rounded-full"
            style={{
              boxShadow: '0 0 16px rgba(0, 163, 255, 0.6)',
            }}
          />
        )}

        {/* 1. IDLE STATE: Blue circle on LEFT with ArrowRight, text "Download" in center/right */}
        {stage === 'idle' && (
          <div className="relative z-10 w-full h-full flex items-center justify-between px-1">
            {/* Blue circle knob on the left */}
            <div
              style={{ width: knobSize, height: knobSize }}
              className="rounded-full bg-[var(--ui-color-cb816b7fc7,#00A3FF)] flex items-center justify-center text-white shadow-md transition-transform"
            >
              <ArrowRight
                size={size === 'sm' ? 16 : size === 'lg' ? 22 : 18}
                className="stroke-[2.5]"
              />
            </div>

            {/* Label in the center/right */}
            <div className="flex-1 text-center pr-3">
              <span className="text-white font-bold text-sm tracking-wide" data-ui-copy="copy-fdec5295a891">
                Download
              </span>
            </div>
          </div>
        )}

        {/* 2. DOWNLOADING STATE: Blue progress bar expanding, live percentage inside, ArrowRight on the RIGHT */}
        {stage === 'downloading' && (
          <div className="relative z-10 w-full h-full flex items-center justify-between px-3">
            {/* Live Percentage counter inside the blue bar */}
            <div className="pl-4 flex items-center">
              <motion.span
                key={progress}
                initial={{ opacity: 0.8, y: 1 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-white font-extrabold text-base tracking-wider drop-shadow-sm font-mono"
              >
                {progress}%
              </motion.span>
            </div>

            {/* White arrow pointing right on the right side */}
            <div
              style={{ width: knobSize, height: knobSize }}
              className="flex items-center justify-center text-white"
            >
              <motion.div
                animate={{ x: [0, 3, 0] }}
                transition={{ repeat: Infinity, duration: 0.8, ease: 'easeInOut' }}
              >
                <ArrowRight
                  size={size === 'sm' ? 17 : size === 'lg' ? 24 : 20}
                  className="stroke-[2.8]"
                />
              </motion.div>
            </div>
          </div>
        )}

        {/* 3. DONE STATE: Dark pill background, "Done" in center, Green circle with Checkmark on the RIGHT */}
        {stage === 'done' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="relative z-10 w-full h-full flex items-center justify-between px-1"
          >
            {/* "Done" text */}
            <div className="flex-1 text-center pl-4">
              <motion.span
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                className="text-white font-bold text-base tracking-wide"
              >
                Done
              </motion.span>
            </div>

            {/* Vibrant Green Circle on the right with animated Checkmark */}
            <motion.div
              initial={{ scale: 0.5, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 22 }}
              style={{ width: knobSize, height: knobSize }}
              className="rounded-full bg-[var(--ui-color-6a89699f38,#00C853)] flex items-center justify-center text-white shadow-[0_2px_12px_rgba(0,200,83,0.5)]"
            >
              <Check
                size={size === 'sm' ? 17 : size === 'lg' ? 24 : 20}
                className="stroke-[3]"
              />
            </motion.div>
          </motion.div>
        )}
      </motion.button>
    </div>
  );
};

export default SatisfyingDownloadButton;
