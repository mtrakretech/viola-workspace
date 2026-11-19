import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';

export interface SatisfyingDeleteButtonProps {
  onDelete: () => void | Promise<void>;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
}

type AnimationStage = 'idle' | 'swallowing' | 'morphing' | 'success' | 'done';

export const SatisfyingDeleteButton: React.FC<SatisfyingDeleteButtonProps> = ({
  onDelete,
  label = 'Delete',
  size = 'md',
  className = '',
  disabled = false,
  onBusyChange,
}) => {
  const [stage, setStage] = useState<AnimationStage>('idle');
  const isAnimating = stage !== 'idle';
  const timeoutRefs = useRef<NodeJS.Timeout[]>([]);

  const letters = Array.from(label);

  const clearTimeouts = () => {
    timeoutRefs.current.forEach((t) => clearTimeout(t));
    timeoutRefs.current = [];
  };

  useEffect(() => {
    return () => {
      clearTimeouts();
    };
  }, []);

  const locked = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (locked.current || disabled) return;
    locked.current = true;
    onBusyChange?.(true);
    setStage('swallowing');
    timeoutRefs.current.push(setTimeout(async () => {
      setStage('morphing');
      let succeeded = false;
      try {
        await onDelete();
        succeeded = true;
      } catch {
        // The confirmation owns the request error.
      } finally {
        if (mounted.current) {
          if (succeeded) setStage('success');
          const reset = () => {
            locked.current = false;
            setStage('idle');
            onBusyChange?.(false);
          };
          if (succeeded) timeoutRefs.current.push(setTimeout(reset, 300));
          else reset();
        }
      }
    }, 550));
  };

  // Dimensions based on size
  const heightClasses = size === 'sm' ? 'h-9 text-xs' : size === 'lg' ? 'h-13 text-base' : 'h-11 text-sm';
  const buttonHeightPx = size === 'sm' ? 36 : size === 'lg' ? 52 : 44;
  const initialWidth = size === 'sm' ? 120 : size === 'lg' ? 165 : 142;

  return (
    <div className={`relative inline-flex items-center justify-center select-none ${className}`}>
      <motion.button
        type="button"
        aria-label={label}
        onClick={handleClick}
        disabled={disabled || isAnimating}
        animate={{
          width: stage === 'morphing' || stage === 'success' || stage === 'done' 
            ? buttonHeightPx 
            : initialWidth,
          borderRadius: 9999,
          scale: stage === 'success' ? [1, 1.08, 1] : 1,
        }}
        transition={{
          width: { duration: 0.45, ease: [0.34, 1.56, 0.64, 1] },
          scale: { duration: 0.35, ease: 'easeOut' },
        }}
        style={{ height: buttonHeightPx }}
        className={`relative overflow-visible flex items-center justify-center bg-[var(--ui-color-38078b1381,#8a8a8a)] hover:bg-[var(--ui-color-400350fc87,#777777)] active:bg-[var(--ui-color-7df1ce18a7,#686868)] text-white font-bold cursor-pointer transition-colors shadow-[0_4px_22px_rgba(112,38,237,0.45)] hover:shadow-[0_6px_28px_rgba(112,38,237,0.65)] ${heightClasses} ${
          disabled ? 'opacity-50 cursor-not-allowed' : ''
        }`}
      >
        {/* Glowing atmospheric halo in violet behind the button */}
        <div className="absolute -inset-1 rounded-full bg-[var(--ui-color-38078b1381,#8a8a8a)]/30 blur-md pointer-events-none -z-10" />

        {/* Circular Progress Ring (Active in 'morphing' stage) */}
        {(stage === 'morphing' || stage === 'success') && (
          <svg
            className="absolute inset-0 pointer-events-none"
            style={{
              width: buttonHeightPx + 8,
              height: buttonHeightPx + 8,
              top: -4,
              left: -4,
            }}
            viewBox="0 0 52 52"
          >
            {/* Background subtle ring */}
            <circle
              cx="26"
              cy="26"
              r="23"
              fill="none"
              stroke="rgba(255, 255, 255, 0.15)"
              strokeWidth="2.5"
            />
            {/* Tracing neon progress stroke */}
            <motion.circle
              cx="26"
              cy="26"
              r="23"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={144.5}
              initial={{ strokeDashoffset: 144.5, rotate: -90 }}
              animate={{
                strokeDashoffset: stage === 'success' ? 0 : [144.5, 0],
                rotate: stage === 'success' ? 270 : [-90, 270],
                opacity: stage === 'success' ? [1, 0] : 1,
              }}
              transition={{
                strokeDashoffset: { duration: 1.1, ease: 'easeInOut' },
                rotate: { duration: 1.1, ease: 'easeInOut' },
                opacity: { duration: 0.3, delay: 0.1 },
              }}
              style={{ transformOrigin: '26px 26px' }}
            />
          </svg>
        )}

        {/* Main Content inside the button */}
        <div className="flex items-center justify-center gap-2 relative z-10">
          {/* TRASH CAN OR CHECKMARK */}
          <AnimatePresence mode="wait">
            {stage === 'success' || stage === 'done' ? (
              <motion.div
                key="check"
                initial={{ scale: 0, rotate: -45, opacity: 0 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
                transition={{
                  type: 'spring',
                  stiffness: 450,
                  damping: 22,
                }}
                className="flex items-center justify-center text-white"
              >
                <svg
                  width={size === 'sm' ? 16 : size === 'lg' ? 22 : 18}
                  height={size === 'sm' ? 16 : size === 'lg' ? 22 : 18}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <motion.path
                    d="M20 6L9 17l-5-5"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.28, ease: 'easeOut' }}
                  />
                </svg>
              </motion.div>
            ) : (
              <motion.div
                key="trash"
                className="relative flex items-center justify-center"
                animate={{
                  scale: stage === 'morphing' ? 1.05 : 1,
                }}
                exit={{ scale: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                {/* Custom 2-part Trash Can with animated lid */}
                <svg
                  width={size === 'sm' ? 16 : size === 'lg' ? 21 : 18}
                  height={size === 'sm' ? 18 : size === 'lg' ? 23 : 20}
                  viewBox="0 0 20 22"
                  fill="none"
                  className="overflow-visible"
                >
                  {/* LID (Tilts and opens up during 'swallowing') */}
                  <motion.g
                    initial={false}
                    animate={
                      stage === 'swallowing'
                        ? {
                            rotate: -38,
                            x: -2,
                            y: -4,
                          }
                        : {
                            rotate: 0,
                            x: 0,
                            y: 0,
                          }
                    }
                    transition={{
                      type: 'spring',
                      stiffness: 400,
                      damping: 25,
                      mass: 0.8,
                    }}
                    style={{ transformOrigin: '3px 6px' }}
                  >
                    {/* Top handle */}
                    <path
                      d="M7 4a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 13 4v1.5H7V4z"
                      stroke="#FFFFFF"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                    {/* Horizontal bar */}
                    <line
                      x1="2"
                      y1="5.5"
                      x2="18"
                      y2="5.5"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </motion.g>

                  {/* BIN BODY (Can body + vertical ribbed slats) */}
                  <path
                    d="M4.5 6.5L5.8 19a2 2 0 0 0 2 1.8h4.4a2 2 0 0 0 2-1.8l1.3-12.5"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {/* Slats */}
                  <line
                    x1="8.5"
                    y1="9.5"
                    x2="8.8"
                    y2="16.5"
                    stroke="#FFFFFF"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                  <line
                    x1="11.5"
                    y1="9.5"
                    x2="11.2"
                    y2="16.5"
                    stroke="#FFFFFF"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>
              </motion.div>
            )}
          </AnimatePresence>

          {/* LETTERS OF "DELETE" BEING SUCKED INTO THE OPEN TRASH CAN */}
          {stage !== 'morphing' && stage !== 'success' && stage !== 'done' && (
            <motion.div
              className="flex items-center overflow-visible"
              exit={{ opacity: 0, width: 0 }}
              transition={{ duration: 0.2 }}
            >
              {letters.map((char, index) => {
                const letterDelay = index * 0.055;
                const distanceToCan = 24 + index * 8;

                return (
                  <motion.span
                    key={`${char}-${index}`}
                    className="inline-block whitespace-pre font-semibold tracking-wide"
                    initial={{ x: 0, y: 0, scale: 1, opacity: 1, rotate: 0 }}
                    animate={
                      stage === 'swallowing'
                        ? {
                            // Jumps up, flies left towards trash opening, shrinks and disappears inside
                            x: [0, -distanceToCan * 0.4, -distanceToCan],
                            y: [0, -8, 2],
                            scale: [1, 1.1, 0.1],
                            opacity: [1, 1, 0],
                            rotate: [0, -15, 20],
                          }
                        : {
                            x: 0,
                            y: 0,
                            scale: 1,
                            opacity: 1,
                            rotate: 0,
                          }
                    }
                    transition={
                      stage === 'swallowing'
                        ? {
                            duration: 0.42,
                            delay: letterDelay,
                            ease: [0.25, 0.1, 0.25, 1],
                          }
                        : { duration: 0.1 }
                    }
                  >
                    {char}
                  </motion.span>
                );
              })}
            </motion.div>
          )}
        </div>
      </motion.button>
    </div>
  );
};

export default SatisfyingDeleteButton;
