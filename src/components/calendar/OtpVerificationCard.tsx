import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Check, Lock } from 'lucide-react';

import { BackIcon } from '../common/BackIcon';
type VerificationPhase = 'idle' | 'morph_cube' | 'burst_particles' | 'verified_screen';

interface OtpVerificationCardProps {
  onVerified?: () => void;
  verifyCode: (code: string) => Promise<void>;
  resend: () => Promise<void>;
  onBack?: () => void;
}

export const OtpVerificationCard: React.FC<OtpVerificationCardProps> = ({
  onVerified, verifyCode, resend,
  onBack,
}) => {
  const [otp, setOtp] = useState<string[]>(['', '', '', '']);
  const [activeOtpIndex, setActiveOtpIndex] = useState<number>(0);
  const [resendCooldown, setResendCooldown] = useState(30);
  const [isResending, setIsResending] = useState(false);
  const [error, setError] = useState('');
  const running = useRef(false);
  const mounted = useRef(true);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const reduceMotion = useReducedMotion();
  const [checking, setChecking] = useState(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; timers.current.forEach(clearTimeout); }; }, []);
  const later = (callback: () => void, delay: number) => { timers.current.push(setTimeout(() => { if (mounted.current) callback(); }, delay)); };
  const [phase, setPhase] = useState<VerificationPhase>('idle');

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Handle OTP digit input
  const handleOtpChange = (index: number, value: string) => {
    if (phase !== 'idle' || running.current) return;
    if (error) setError('');

    const cleaned = value.replace(/\D/g, '');
    const newOtp = [...otp];

    if (cleaned.length > 1) {
      const digits = cleaned.slice(0, 4).split('');
      const filled = ['', '', '', ''];
      digits.forEach((digit, i) => { filled[i] = digit; });
      setOtp(filled);
      const next = Math.min(digits.length, 3);
      inputRefs.current[next]?.focus(); setActiveOtpIndex(next);
      if (digits.length === 4) startAnimationSequence(digits.join(''));
      return;
    }

    if (!cleaned) {
      newOtp[index] = '';
      setOtp(newOtp);
      return;
    }

    const char = cleaned.slice(-1);
    newOtp[index] = char;
    setOtp(newOtp);

    // Auto-focus next box
    if (index < 3) {
      inputRefs.current[index + 1]?.focus();
      setActiveOtpIndex(index + 1);
    }

    // Trigger 4-stage animation sequence once all 4 digits are filled
    const fullCode = newOtp.join('');
    if (fullCode.length === 4) {
      startAnimationSequence(fullCode);
    }
  };

  // Handle keyboard navigation & backspace
  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (phase !== 'idle' || running.current) return;

    if (e.key === 'Backspace') {
      if (!otp[index] && index > 0) {
        inputRefs.current[index - 1]?.focus();
        setActiveOtpIndex(index - 1);
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
      setActiveOtpIndex(index - 1);
    } else if (e.key === 'ArrowRight' && index < 3) {
      inputRefs.current[index + 1]?.focus();
      setActiveOtpIndex(index + 1);
    }
  };

  // Handle clipboard paste
  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    if (phase !== 'idle' || running.current) return;
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4);
    if (!pasted) return;

    const newOtp = ['', '', '', ''];
    for (let i = 0; i < pasted.length; i++) {
      newOtp[i] = pasted[i];
    }
    setOtp(newOtp);

    const targetFocus = Math.min(pasted.length, 3);
    inputRefs.current[targetFocus]?.focus();
    setActiveOtpIndex(targetFocus);

    if (pasted.length === 4) {
      startAnimationSequence(pasted);
    }
  };

  // 4-Stage Choreography:
  // 1. morph_cube: 4 boxes fold into a 2x2 cluster connected with glowing lines
  // 2. burst_particles: Cluster contracts into a green check badge with emerald particle burst
  // 3. verified_screen: Displays "Verified Successfully" & "Verified and Secure"
  // 4. Fires onVerified callback
  const startAnimationSequence = async (code: string) => {
    if (running.current) return;
    running.current = true; setChecking(true); setError('');
    try { await verifyCode(code); } catch (e) { if (!mounted.current) return; setChecking(false); setError(e instanceof Error ? e.message : 'Invalid code.'); running.current = false; setOtp(['','','','']); inputRefs.current[0]?.focus(); return; }
    if (!mounted.current) return;
    setChecking(false);
    if (reduceMotion) { onVerified?.(); return; }
    setPhase('morph_cube');

    later(() => {
      setPhase('burst_particles');

      later(() => {
        setPhase('verified_screen');

        later(() => {
          onVerified?.();
        }, 1400);
      }, 1000);
    }, 1900);
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || isResending || running.current) return;
    setIsResending(true); setError('');
    try { await resend(); setResendCooldown(60); setOtp(['','','','']); inputRefs.current[0]?.focus(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to resend.'); }
    finally { setIsResending(false); }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.25 }}
      className={`otp-verification-card${error ? ' has-error' : ''} w-full mx-auto bg-[#0e0e0e] border border-white/10 rounded-3xl p-6 sm:p-10 shadow-2xl backdrop-blur-xl relative flex flex-col items-center text-center overflow-hidden min-h-[460px] justify-between text-white select-none`}
    >
      {/* Top Notch Pill */}
      <div className="w-16 h-1 rounded-full bg-white/20 -mt-1" />

      <div className="w-full flex-1 flex flex-col items-center justify-center my-auto">
        <AnimatePresence mode="wait">
          {phase !== 'verified_screen' ? (
            <motion.div
              key="header-verify"
              initial={{ opacity: 1 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-2 mb-8 mt-2"
            >
              <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight font-sans">
                Verify your email
              </h2>
              <p className="text-xs sm:text-sm text-zinc-400 max-w-xs mx-auto leading-relaxed">
                We've emailed you a 4-digit code.
                <br />
                It'll auto-verify once entered.
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="header-success"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="space-y-2 mb-8 mt-2"
            >
              <h2 className="text-2xl sm:text-3xl font-bold text-emerald-400 tracking-tight font-sans">
                Verified Successfully
              </h2>
              <p className="text-xs sm:text-sm text-zinc-400 max-w-xs mx-auto leading-relaxed">
                Your email has been verified.
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* CENTER ANIMATION STAGE */}
        <div className="relative flex items-center justify-center min-h-[170px] w-full my-1">
          <AnimatePresence mode="wait" initial={false}>
          {/* PHASE 1: IDLE 4-DIGIT INPUTS */}
          {phase === 'idle' && (
            <motion.div
              key="otp-inputs"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="grid grid-cols-4 gap-2 sm:gap-3"
            >
              {otp.map((digit, idx) => {
                const isActive = activeOtpIndex === idx;
                return (
                  <div
                    key={idx}
                    onClick={() => {
                      inputRefs.current[idx]?.focus();
                      setActiveOtpIndex(idx);
                    }}
                    className={`otp-digit relative rounded-xl transition-all duration-200 w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center cursor-pointer select-none overflow-hidden ${
                      isActive
                        ? 'bg-[var(--workspace-primary,#f4e8be0a)] border-2 border-[var(--workspace-primary,#f4e8be)] shadow-[0_0_18px_rgba(244,232,190,0.2)]'
                        : 'bg-white/[0.03] border border-white/10 hover:border-white/20'
                    }`}
                  >
                    <input
                      ref={(el) => {
                        inputRefs.current[idx] = el;
                      }}
                      disabled={checking} aria-label={"Code digit " + (idx + 1)} autoComplete={idx === 0 ? "one-time-code" : "off"} type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={idx === 0 ? 4 : 1}
                      value={digit}
                      autoFocus={idx === 0}
                      onFocus={() => setActiveOtpIndex(idx)}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      onPaste={handleOtpPaste}
                      className="otp-digit-input w-full h-full text-center text-2xl sm:text-3xl font-bold text-white bg-transparent outline-none cursor-text"
                    />
                    {!digit && <span className="otp-typing-indicator" aria-hidden="true" />}
                  </div>
                );
              })}
            </motion.div>
          )}

          {/* PHASE 2: 2x2 MORPH CUBE WITH CONNECTING SVG LINES */}
          {phase === 'morph_cube' && (
            <motion.div
              key="otp-morph"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.32, ease: 'easeInOut' }}
              className="relative w-44 h-44 flex items-center justify-center"
            >
              <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 176 176">
                <motion.line
                  x1="54" y1="54" x2="122" y2="54"
                  stroke="var(--workspace-primary,#f4e8be)" strokeWidth="2" strokeOpacity="0.7"
                  initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: 0.5, ease: 'easeInOut' }}
                />
                <motion.line
                  x1="122" y1="54" x2="122" y2="122"
                  stroke="var(--workspace-primary,#f4e8be)" strokeWidth="2" strokeOpacity="0.7"
                  initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: 0.63, ease: 'easeInOut' }}
                />
                <motion.line
                  x1="122" y1="122" x2="54" y2="122"
                  stroke="var(--workspace-primary,#f4e8be)" strokeWidth="2" strokeOpacity="0.7"
                  initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: 0.76, ease: 'easeInOut' }}
                />
                <motion.line
                  x1="54" y1="122" x2="54" y2="54"
                  stroke="var(--workspace-primary,#f4e8be)" strokeWidth="2" strokeOpacity="0.7"
                  initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: 0.89, ease: 'easeInOut' }}
                />
              </svg>

              <div className="grid grid-cols-2 gap-4 relative z-10">
                {otp.map((digit, idx) => (
                  <motion.div
                    key={idx}
                    initial={{
                      x: idx === 0 ? -40 : idx === 1 ? -15 : idx === 2 ? 15 : 40,
                      y: 0,
                      scale: 1,
                    }}
                    animate={{
                      x: 0,
                      y: 0,
                      scale: 1,
                    }}
                    transition={{ duration: 0.55, ease: 'easeOut' }}
                    className="otp-morph-tile"
                  >
                    {digit}
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}

          {/* PHASE 3: PARTICLE BURST + GREEN CHECK CUBE */}
          {phase === 'burst_particles' && (
            <motion.div key="otp-burst" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.28 }} className="relative w-44 h-44 flex items-center justify-center">
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                {[
                  { x: -58, y: -48, size: 'w-3 h-3', rotate: 45, delay: 0 },
                  { x: 55, y: -52, size: 'w-3 h-3', rotate: 20, delay: 0.02 },
                  { x: -65, y: 15, size: 'w-2.5 h-2.5', rotate: 50, delay: 0.04 },
                  { x: 68, y: 25, size: 'w-3.5 h-3.5', rotate: 15, delay: 0.03 },
                  { x: -35, y: 65, size: 'w-3 h-3', rotate: 30, delay: 0.05 },
                  { x: 42, y: 62, size: 'w-2.5 h-2.5', rotate: 60, delay: 0.04 },
                  { x: 0, y: -72, size: 'w-3.5 h-3.5', rotate: 45, delay: 0.01 },
                  { x: 0, y: 74, size: 'w-3 h-3', rotate: 25, delay: 0.06 },
                  { x: -75, y: -15, size: 'w-2 h-2', rotate: 40, delay: 0.02 },
                  { x: 72, y: -20, size: 'w-2.5 h-2.5', rotate: 35, delay: 0.05 },
                  { x: -38, y: -65, size: 'w-2 h-2', rotate: 10, delay: 0.03 },
                  { x: 45, y: -68, size: 'w-2.5 h-2.5', rotate: 55, delay: 0.04 },
                  { x: -60, y: 50, size: 'w-3 h-3', rotate: 30, delay: 0.06 },
                  { x: 58, y: -30, size: 'w-2 h-2', rotate: 15, delay: 0.02 },
                ].map((pt, i) => (
                  <motion.div
                    key={i}
                    initial={{ x: 0, y: 0, scale: 0.2, opacity: 0 }}
                    animate={{
                      x: pt.x,
                      y: pt.y,
                      scale: [0.2, 1.3, 0.9],
                      opacity: [0, 1, 0.85],
                      rotate: pt.rotate,
                    }}
                    transition={{ duration: 0.45, delay: pt.delay, ease: 'easeOut' }}
                    className={`absolute ${pt.size} bg-emerald-400 rounded-xs shadow-[0_0_8px_rgba(52,211,153,0.8)]`}
                  />
                ))}
              </div>

              <motion.div
                initial={{ scale: 0.4, rotate: 45, opacity: 0 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 450, damping: 25 }}
                className="w-18 h-18 rounded-2xl bg-[#092617] border-2 border-emerald-400 flex items-center justify-center text-emerald-400 shadow-[0_0_35px_rgba(16,185,129,0.5)] z-20"
              >
                <motion.div
                  initial={{ pathLength: 0, scale: 0.5 }}
                  animate={{ pathLength: 1, scale: 1 }}
                  transition={{ duration: 0.48, delay: 0.14 }}
                >
                  <Check size={32} strokeWidth={3.5} />
                </motion.div>
              </motion.div>
            </motion.div>
          )}

          {/* PHASE 4: VERIFIED SUCCESS SCREEN */}
          {phase === 'verified_screen' && (
            <motion.div
              key="otp-success"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col items-center justify-center"
            >
              <div className="w-18 h-18 rounded-2xl bg-[#0a2c1b] border-2 border-emerald-400 flex items-center justify-center text-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.4)] mb-4">
                <Check size={32} strokeWidth={3.5} />
              </div>

              <motion.div
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
                className="flex items-center gap-2 text-sm text-emerald-400 font-semibold"
              >
                <Lock size={15} className="text-emerald-400" />
                <span>Verified and Secure</span>
              </motion.div>
            </motion.div>
          )}
          </AnimatePresence>
        </div>
      </div>

      {checking && <p role="status" className="text-sm text-zinc-400">Verifying code…</p>}{error && <p role="alert" className="text-sm text-rose-300">{error}</p>}{/* FOOTER */}
      {phase === 'idle' ? (
        <div className="w-full pt-4 space-y-3">
          <p className="text-xs text-zinc-400">
            Didn't receive the code?{' '}
            <button
              type="button"
              onClick={handleResend}
              disabled={resendCooldown > 0 || isResending || checking}
              className="text-white font-bold hover:underline cursor-pointer disabled:opacity-40 disabled:no-underline"
            >
              {isResending ? 'Resending…' : resendCooldown > 0 ? 'Resend in ' + resendCooldown + 's' : 'Resend'}
            </button>
          </p>

          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="text-[11px] text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer"
            >
              <BackIcon size={12} className="mr-1 inline-block align-[-2px]" />Back to login
            </button>
          )}
        </div>
      ) : (
        <div className="w-full pt-4 text-center">
          <span className="text-xs text-zinc-500 font-mono">Redirecting...</span>
        </div>
      )}
    </motion.div>
  );
};
