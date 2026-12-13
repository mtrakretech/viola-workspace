import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Bot, 
  Lock,
  Mail, 
  Eye, 
  EyeOff, 
  ArrowRight, 
  Check, 
  ShieldCheck, 
  RefreshCw, 
  KeyRound,
  AlertCircle
} from 'lucide-react';

import { BackIcon } from '../common/BackIcon';
interface ViolaAIAuthWrapperProps {
  children: React.ReactNode;
}

type AuthStage = 'login' | 'otp';
type VerificationPhase = 'idle' | 'morph_cube' | 'burst_particles' | 'verified_screen';

export const ViolaAIAuthWrapper: React.FC<ViolaAIAuthWrapperProps> = ({ children }) => {
  // Authentication session state
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return sessionStorage.getItem('viola_workspace_login_verified') === 'true';
  });

  const [authStage, setAuthStage] = useState<AuthStage>('login');
  
  // Login credentials
  const [email, setEmail] = useState(import.meta.env.DEV ? 'demo@viola.local' : '');
  const [password, setPassword] = useState(import.meta.env.DEV ? 'demo1234' : '');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isSubmittingLogin, setIsSubmittingLogin] = useState(false);

  // OTP state (4-digit code matching the reference video)
  const [otp, setOtp] = useState<string[]>(['', '', '', '']);
  const [activeOtpIndex, setActiveOtpIndex] = useState<number>(0);
  const [resendCooldown, setResendCooldown] = useState(30);
  const [isResending, setIsResending] = useState(false);
  
  // High-fidelity animation phases matching video 00:00 -> 00:05
  const [phase, setPhase] = useState<VerificationPhase>('idle');

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Timer for resend cooldown
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (authStage === 'otp' && resendCooldown > 0) {
      timer = setInterval(() => {
        setResendCooldown((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [authStage, resendCooldown]);

  // Handle Login submission
  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    if (!email.trim() || !email.includes('@')) {
      setLoginError('Please enter a valid email address.');
      return;
    }

    if (!password.trim() || password.length < 4) {
      setLoginError('Password must be at least 4 characters.');
      return;
    }

    setIsSubmittingLogin(true);

    setTimeout(() => {
      setIsSubmittingLogin(false);
      setAuthStage('otp');
      setResendCooldown(30);
      setOtp(['', '', '', '']);
      setActiveOtpIndex(0);
      setPhase('idle');
      setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 150);
    }, 500);
  };

  // Handle OTP digit changes
  const handleOtpChange = (index: number, value: string) => {
    if (phase !== 'idle') return;

    const cleaned = value.replace(/\D/g, '');
    const newOtp = [...otp];

    if (!cleaned) {
      newOtp[index] = '';
      setOtp(newOtp);
      return;
    }

    const char = cleaned.slice(-1);
    newOtp[index] = char;
    setOtp(newOtp);

    // Auto-focus next input
    if (index < 3) {
      inputRefs.current[index + 1]?.focus();
      setActiveOtpIndex(index + 1);
    }

    // Check if 4 digits are complete for auto-verification
    const fullCode = newOtp.join('');
    if (fullCode.length === 4) {
      startVideoAnimationSequence();
    }
  };

  // Handle backspace / navigation in OTP
  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (phase !== 'idle') return;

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

  // Handle OTP paste
  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    if (phase !== 'idle') return;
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
      startVideoAnimationSequence();
    }
  };

  // 1:1 Video Choreography:
  // 00:01 - User enters 4th digit
  // 00:02 - Four boxes animate inward and morph into a 2x2 interconnected square cluster with connective lines
  // 00:03 - The cluster contracts into a single rounded green check cube while emerald geometric particles burst outward
  // 00:04 - Morph expands cleanly into the verified confirmation screen
  // 00:05 - Automatically routes into Viola AI
  const startVideoAnimationSequence = () => {
    // 1. Morph to 2x2 interconnected cube
    setPhase('morph_cube');

    // 2. Explode into particle burst + green check
    setTimeout(() => {
      setPhase('burst_particles');

      // 3. Reveal final success screen
      setTimeout(() => {
        setPhase('verified_screen');

        // 4. Navigate into Viola AI Home
        setTimeout(() => {
          sessionStorage.setItem('viola_workspace_login_verified', 'true');
          setIsAuthenticated(true);
        }, 1300);
      }, 700);
    }, 950);
  };

  // Resend OTP action
  const handleResend = () => {
    if (resendCooldown > 0 || isResending || phase !== 'idle') return;
    setIsResending(true);

    setTimeout(() => {
      setIsResending(false);
      setResendCooldown(30);
      setOtp(['', '', '', '']);
      setActiveOtpIndex(0);
      setPhase('idle');
      inputRefs.current[0]?.focus();
    }, 600);
  };

  // If user is verified, render the Viola AI interface
  if (isAuthenticated) {
    return <>{children}</>;
  }

  return (
    <div className="flex flex-col h-full bg-[var(--ui-color-0e8539ee14,#090909)] text-white font-sans antialiased relative overflow-hidden select-none">

      {/* Main Viewport */}
      <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6 overflow-y-auto z-10">
        <div className="w-full max-w-md mx-auto">
          <AnimatePresence mode="wait">
            
            {/* ========================================================================= */}
            {/* STAGE 1: LOGIN SCREEN                                                     */}
            {/* ========================================================================= */}
            {authStage === 'login' && (
              <motion.div
                key="login-screen"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                transition={{ duration: 0.3 }}
                className="bg-[var(--ui-color-f194555aaa,#131313)]/90 border border-white/[0.09] rounded-[28px] p-6 sm:p-8 shadow-xl backdrop-blur-xl relative"
              >
                {/* AI studio emblem */}
                <div className="flex flex-col items-center text-center mb-6">
                  <div className="w-12 h-12 rounded-2xl bg-white/[0.05] border border-white/10 flex items-center justify-center text-[var(--workspace-primary,#f4e8be)] mb-4">
                    <Bot size={22} />
                  </div>
                  <h2 className="text-2xl font-bold text-white font-display tracking-tight" data-ui-copy="copy-6ec1acd00bc3">
                    Sign in to Viola
                  </h2>
                  <p className="text-xs text-zinc-400 mt-1.5 max-w-xs leading-relaxed" data-ui-copy="copy-539a52111dd9">
                    Demo workspace sign-in. Credentials are not validated and this does not sign you into Viola AI.
                  </p>
                </div>

                {loginError && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-2.5 text-xs text-rose-300"
                  >
                    <AlertCircle size={15} className="shrink-0 text-rose-400" />
                    <span>{loginError}</span>
                  </motion.div>
                )}

                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  {/* Email field */}
                  <div className="space-y-1.5 text-left">
                    <label className="text-[11px] font-semibold tracking-wider text-zinc-300 uppercase font-mono" data-ui-copy="copy-4178a1ad5735">
                      Email Address
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-500">
                        <Mail size={16} />
                      </div>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="agency@viola.com"
                        required
                        className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/[0.035] border border-white/10 text-white text-sm placeholder-zinc-500 focus:outline-none focus:border-[var(--workspace-primary,#f4e8be)]/50 focus:ring-2 focus:ring-[var(--workspace-primary,#f4e8be)]/10 transition-all" data-ui-placeholder="copy-037ee5e0656a"
                      />
                    </div>
                  </div>

                  {/* Password field */}
                  <div className="space-y-1.5 text-left">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-semibold tracking-wider text-zinc-300 uppercase font-mono" data-ui-copy="copy-3a621886dfac">
                        Password
                      </label>
                      <span className="text-[11px] text-zinc-500" data-ui-copy="copy-c22451021466">Preview only</span>
                    </div>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-500">
                        <KeyRound size={16} />
                      </div>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        required
                        className="w-full pl-10 pr-11 py-3 rounded-xl bg-white/[0.035] border border-white/10 text-white text-sm placeholder-zinc-500 focus:outline-none focus:border-[var(--workspace-primary,#f4e8be)]/50 focus:ring-2 focus:ring-[var(--workspace-primary,#f4e8be)]/10 transition-all" data-ui-placeholder="copy-a22d35512549"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-400 hover:text-white transition-colors cursor-pointer"
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={isSubmittingLogin}
                    className="w-full py-3.5 px-4 mt-2 rounded-xl bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-c2a8eab30c,#f8edce)] active:scale-[0.99] text-[var(--ui-color-91ec057bd7,#17130b)] font-bold text-sm tracking-wide flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isSubmittingLogin ? (
                      <>
                        <RefreshCw size={16} className="animate-spin" />
                        <span data-ui-copy="copy-1bfc38bc2a4a">Authenticating...</span>
                      </>
                    ) : (
                      <>
                        <span data-ui-copy="copy-2faaf2687faf">Continue to Verification</span>
                        <ArrowRight size={16} />
                      </>
                    )}
                  </button>
                </form>

              </motion.div>
            )}

            {/* ========================================================================= */}
            {/* STAGE 2: OTP VERIFICATION (Exact match to Reference Video & Code)         */}
            {/* ========================================================================= */}
            {authStage === 'otp' && (
              <motion.div
                key="otp-screen"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.25 }}
                className="bg-[var(--ui-color-a2846314cb,#0e0e0e)] border border-white/10 rounded-3xl p-6 sm:p-10 shadow-2xl backdrop-blur-xl relative flex flex-col items-center text-center overflow-hidden min-h-[460px] justify-between"
              >
                {/* Notch indicator at top (matching the phone card in reference video) */}
                <div className="w-16 h-1 rounded-full bg-white/20 -mt-1" />

                <div className="w-full flex-1 flex flex-col items-center justify-center my-auto">
                  <AnimatePresence mode="wait">
                    {/* TOP TEXT: "Let's verify your code" or "Verified Successfully" */}
                    {phase !== 'verified_screen' ? (
                      <motion.div
                        key="header-verify"
                        initial={{ opacity: 1 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.2 }}
                        className="space-y-2 mb-8 mt-2"
                      >
                        <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight font-sans" data-ui-copy="copy-8dcc37daaa95">
                          Verify your email
                        </h2>
                        <p className="text-xs sm:text-sm text-zinc-400 max-w-xs mx-auto leading-relaxed"><span data-ui-copy="copy-5253b277dca6">Enter any 4-digit demo code to continue. No email is sent in this preview.
                          </span><br /><span data-ui-copy="copy-68a6a1394d95">It will verify automatically when complete.
                        </span></p>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="header-success"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3 }}
                        className="space-y-2 mb-8 mt-2"
                      >
                        <h2 className="text-2xl sm:text-3xl font-bold text-emerald-400 tracking-tight font-sans" data-ui-copy="copy-48e3f2799169">
                          Verified Successfully
                        </h2>
                        <p className="text-xs sm:text-sm text-zinc-400 max-w-xs mx-auto leading-relaxed" data-ui-copy="copy-b44891cf786e">
                          You can now continue to your workspace.
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* CENTER ANIMATION STAGE (Matches Video 00:00 -> 00:05) */}
                  <div className="relative flex items-center justify-center min-h-[170px] w-full my-1">
                    {/* PHASE 1: IDLE 4-IN-A-ROW INPUTS */}
                    {phase === 'idle' && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="grid grid-cols-4 gap-3 sm:gap-4"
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
                              className={`relative rounded-2xl transition-all duration-200 w-14 h-16 sm:w-16 sm:h-18 flex items-center justify-center cursor-pointer select-none overflow-hidden ${
                                isActive
                                  ? 'bg-white/[0.06] border-2 border-[var(--workspace-primary,#f4e8be)]/70'
                                  : 'bg-white/[0.03] border border-white/10 hover:border-white/20'
                              }`}
                            >
                              <input
                                ref={(el) => {
                                  inputRefs.current[idx] = el;
                                }}
                                type="text"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                maxLength={1}
                                value={digit}
                                autoFocus={idx === 0}
                                onFocus={() => setActiveOtpIndex(idx)}
                                onChange={(e) => handleOtpChange(idx, e.target.value)}
                                onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                                onPaste={handleOtpPaste}
                                className="w-full h-full text-center text-2xl sm:text-3xl font-bold text-white bg-transparent outline-none caret-transparent cursor-pointer"
                              />

                              {/* Quiet caret cue for the active verification digit. */}
                              {isActive && !digit && (
                                <motion.div
                                  animate={{ opacity: [1, 0.45, 1] }}
                                  transition={{ repeat: Infinity, duration: 1.2, ease: 'easeInOut' }}
                                  className="absolute w-0.5 h-7 bg-[var(--workspace-primary,#f4e8be)] rounded-full pointer-events-none"
                                />
                              )}
                            </div>
                          );
                        })}
                      </motion.div>
                    )}

                    {/* PHASE 2: 2x2 MORPH CUBE WITH CONNECTING LINES (Video 00:02 - 00:03) */}
                    {phase === 'morph_cube' && (
                      <motion.div
                        initial={{ scale: 0.95 }}
                        animate={{ scale: [1, 1.05, 0.9] }}
                        transition={{ duration: 0.9, ease: 'easeInOut' }}
                        className="relative w-44 h-44 flex items-center justify-center"
                      >
                        {/* Connecting lines between the 4 cubes (Video 00:03) */}
                        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 176 176">
                          <motion.line
                            x1="45" y1="45" x2="131" y2="45"
                            stroke="#ff3366" strokeWidth="2" strokeOpacity="0.5"
                            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.3 }}
                          />
                          <motion.line
                            x1="131" y1="45" x2="131" y2="131"
                            stroke="#ff3366" strokeWidth="2" strokeOpacity="0.5"
                            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.3, delay: 0.1 }}
                          />
                          <motion.line
                            x1="131" y1="131" x2="45" y2="131"
                            stroke="#ff3366" strokeWidth="2" strokeOpacity="0.5"
                            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.3, delay: 0.2 }}
                          />
                          <motion.line
                            x1="45" y1="131" x2="45" y2="45"
                            stroke="#ff3366" strokeWidth="2" strokeOpacity="0.5"
                            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.3, delay: 0.3 }}
                          />
                        </svg>

                        {/* 4 Connected Rounded Boxes */}
                        <div className="grid grid-cols-2 gap-8 relative z-10">
                          {otp.map((digit, idx) => (
                            <motion.div
                              key={idx}
                              initial={{
                                x: idx === 0 ? -40 : idx === 1 ? -15 : idx === 2 ? 15 : 40,
                                y: 0,
                                scale: 1
                              }}
                              animate={{
                                x: 0,
                                y: 0,
                                scale: [1, 1.08, 0.95],
                              }}
                              transition={{ duration: 0.4, ease: 'easeOut' }}
                              className="w-13 h-13 rounded-xl bg-white/[0.06] border border-[var(--workspace-primary,#f4e8be)]/40 flex items-center justify-center text-white text-xl font-bold"
                            >
                              {digit || '4'}
                            </motion.div>
                          ))}
                        </div>
                      </motion.div>
                    )}

                    {/* PHASE 3: PARTICLE BURST + GREEN CHECK CUBE (Video 00:04) */}
                    {phase === 'burst_particles' && (
                      <div className="relative w-44 h-44 flex items-center justify-center">
                        {/* Dynamic Geometric Particle Explosion */}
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
                                rotate: pt.rotate
                              }}
                              transition={{ duration: 0.45, delay: pt.delay, ease: 'easeOut' }}
                              className={`absolute ${pt.size} bg-emerald-400 rounded-xs shadow-[0_0_8px_rgba(52,211,153,0.8)]`}
                            />
                          ))}
                        </div>

                        {/* Central morphing square contracting from 4 into 1 with check */}
                        <motion.div
                          initial={{ scale: 0.4, rotate: 45, opacity: 0 }}
                          animate={{ scale: 1, rotate: 0, opacity: 1 }}
                          transition={{ type: 'spring', stiffness: 450, damping: 25 }}
                          className="w-18 h-18 rounded-2xl bg-[var(--ui-color-0ce0beda8a,#092617)] border-2 border-emerald-400 flex items-center justify-center text-emerald-400 shadow-[0_0_35px_rgba(16,185,129,0.5)] z-20"
                        >
                          <motion.div
                            initial={{ pathLength: 0, scale: 0.5 }}
                            animate={{ pathLength: 1, scale: 1 }}
                            transition={{ duration: 0.3, delay: 0.1 }}
                          >
                            <Check size={32} strokeWidth={3.5} />
                          </motion.div>
                        </motion.div>
                      </div>
                    )}

                    {/* PHASE 4: VERIFIED SCREEN (Video 00:05) */}
                    {phase === 'verified_screen' && (
                      <motion.div
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.3 }}
                        className="flex flex-col items-center justify-center"
                      >
                        {/* Verified badge with checkmark */}
                        <div className="w-18 h-18 rounded-2xl bg-[var(--ui-color-37ac48e703,#0a2c1b)] border-2 border-emerald-400 flex items-center justify-center text-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.4)] mb-4">
                          <Check size={32} strokeWidth={3.5} />
                        </div>

                        <motion.div
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.15 }}
                          className="flex items-center gap-2 text-sm text-emerald-400 font-semibold"
                        >
                          <Lock size={15} className="text-emerald-400" />
                          <span data-ui-copy="copy-d62a3ec3cbe1">Demo verification complete</span>
                        </motion.div>
                      </motion.div>
                    )}
                  </div>
                </div>

                {/* BOTTOM FOOTER: Resend or Back (Matches Video 00:00 - 00:01) */}
                {phase === 'idle' ? (
                  <div className="w-full pt-4 space-y-3">
                    <p className="text-xs text-zinc-400"><span data-ui-copy="copy-93802c496c52">Didn't receive the code?</span>{' '}
                      <button
                        type="button"
                        onClick={handleResend}
                        disabled={resendCooldown > 0 || isResending}
                        className="text-white font-bold hover:underline cursor-pointer disabled:opacity-40 disabled:no-underline"
                      >
                        {isResending ? (
                          'Resending...'
                        ) : resendCooldown > 0 ? (
                          `Resend`
                        ) : (
                          'Resend'
                        )}
                      </button>
                    </p>

                    <button
                      type="button"
                      onClick={() => {
                        setAuthStage('login');
                        setPhase('idle');
                      }}
                      className="text-[11px] text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer"
                     data-ui-copy="copy-5ad83772147b">
                      <BackIcon size={12} className="mr-1 inline-block align-[-2px]" />Back to email login
                    </button>
                  </div>
                ) : (
                  <div className="w-full pt-4 text-center">
                    <span className="text-xs text-zinc-500 font-mono" data-ui-copy="copy-dfc048217575">Opening Viola AI Studio...</span>
                  </div>
                )}
              </motion.div>
            )}

          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
