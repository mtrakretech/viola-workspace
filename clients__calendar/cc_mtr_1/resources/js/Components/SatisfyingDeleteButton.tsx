import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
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
  const [restingWidth, setRestingWidth] = useState(size === 'sm' ? 120 : size === 'lg' ? 165 : 142);
  const isAnimating = stage !== 'idle';
  const timeoutRefs = useRef<ReturnType<typeof setTimeout>[]>([]);
  const wrapRef = useRef<HTMLDivElement>(null);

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

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const measure = () => {
      const width = wrap.clientWidth;
      if (width > 0) setRestingWidth(width);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, []);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();

    if (isAnimating || disabled) return;

    clearTimeouts();
    // Phase 1: Swallowing (letters drop into the trash can)
    onBusyChange?.(true);
    setStage('swallowing');

    // Phase 2: Lid closes and button morphs to circle with circular spinner
    const t1 = setTimeout(() => {
      setStage('morphing');
    }, 550);

    // Phase 3: Circle completes and checkmark pops in
    const t2 = setTimeout(() => {
      setStage('success');
    }, 1100);

    // Phase 4: Trigger actual delete callback
    const t3 = setTimeout(async () => {
      setStage('done');
      try {
        await onDelete();
      } catch (err) {
        console.error('Delete action failed:', err);
      }
      // Reset after completion
      const t4 = setTimeout(() => {
        setStage('idle');
        onBusyChange?.(false);
      }, 300);
      timeoutRefs.current.push(t4);
    }, 1450);

    timeoutRefs.current.push(t1, t2, t3);
  };

  // Dimensions based on size
  const buttonHeightPx = size === 'sm' ? 36 : size === 'lg' ? 52 : 44;
  const initialWidth = restingWidth;

  return (
    <div ref={wrapRef} className={`calendar-delete-wrap ${className}`} style={{ width: '100%', minWidth: 0, height: buttonHeightPx, display: 'flex', justifyContent: 'center' }}>
      <motion.button
        type="button"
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
        style={{ height: buttonHeightPx, boxSizing: 'border-box', padding: '0 10px', background: 'linear-gradient(135deg, #502330, #351920)', border: '1px solid #ae4b5c', color: '#ffd9df' }}
        className="calendar-delete-animated"
      >
        {/* Glowing atmospheric halo in violet behind the button */}
        

        {/* Circular Progress Ring (Active in 'morphing' stage) */}
        {(stage === 'morphing' || stage === 'success') && (
          <svg
            className="calendar-delete-ring"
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
        <div className="calendar-delete-content">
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
                className="calendar-delete-icon"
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
                className="calendar-delete-icon"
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
                  className="calendar-delete-svg"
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
              className="calendar-delete-letters"
              exit={{ opacity: 0, width: 0 }}
              transition={{ duration: 0.2 }}
            >
              {letters.map((char, index) => {
                const letterDelay = index * 0.055;
                const distanceToCan = 24 + index * 8;

                return (
                  <motion.span
                    key={`${char}-${index}`}
                    className="calendar-delete-letter"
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
