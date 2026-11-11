import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';

interface StepTransitionScreenProps {
  stepNumber: number;
  previousStepNumber: number;
  stepTitle: string;
  onContinue: () => void;
}

export const StepTransitionScreen: React.FC<StepTransitionScreenProps> = ({
  stepNumber,
  previousStepNumber,
  stepTitle,
  onContinue
}) => {
  // Total steps in the app is 5
  const totalSteps = 5;
  const dots = Array.from({ length: totalSteps }).map((_, i) => {
    // We'll place dots along an arc. Let's space them by 25 degrees.
    const angleDegrees = (i * 35);
    const angle = (angleDegrees * Math.PI) / 180;
    const r = 160;

    // We want the current step to be at the top center.
    // We will achieve this by rotating the parent container.
    // So here we just place them on a circle.
    // 0 degrees is right. -90 degrees is top.
    // Let's place dot 0 at -90 degrees (top).
    const x = Math.cos(angle - Math.PI/2) * r;
    const y = Math.sin(angle - Math.PI/2) * r;

    // A dot is "past" if its index is less than the current step - 1
    const isActive = i === stepNumber - 1;
    const isPast = i < stepNumber - 1;

    return { x, y, isActive, isPast, id: i, index: i };
  });

  // Calculate rotation needed to bring the current step's dot to the top (-90 deg).
  const previousRotationDegrees = -(previousStepNumber - 1) * 35;
  const rotationDegrees = -(stepNumber - 1) * 35;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.02 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="min-h-[85vh] w-full max-w-sm mx-auto flex flex-col relative overflow-hidden rounded-[40px] shadow-2xl"
      style={{
        background: 'linear-gradient(180deg, #bcbcbc 0%, #fc8fa6 35%, #ffad9e 60%, #ffffff 100%)'
      }}
    >
      {/* Decorative large circles indicating the "path" (moved to wheel container) */}


      <div className="relative z-10 flex flex-col flex-grow items-center justify-between p-8 text-center text-white w-full">

        {/* Top Header */}
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="mt-6"
        >
          <h2 className="text-xl font-medium tracking-wide mb-1" data-ui-copy="copy-cdefaeccd07c">This is your journey</h2>
          <p className="text-[11px] font-medium text-white/80 uppercase tracking-widest" data-ui-copy="copy-460c31a56352">Every step you take matters</p>
        </motion.div>

        {/* Middle Stage (Path & Day/Step Info) */}
        <div className="flex-grow flex flex-col justify-center items-center relative w-full mt-10">

          {/* Simulated arc of dots (wheel) */}
          <div className="relative w-full h-[120px] flex justify-center items-end mb-4">

            {/* Background alignment rings */}
            <div className="absolute bottom-[-160px] w-[320px] h-[320px] flex items-center justify-center pointer-events-none">
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 1, ease: 'easeOut' }}
                className="absolute w-[360px] h-[360px] rounded-full border-[40px] border-white/10"
              />
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 1, delay: 0.1, ease: 'easeOut' }}
                className="absolute w-[320px] h-[320px] rounded-full border-[1px] border-white/20"
              />
            </div>

            <motion.div
              className="absolute bottom-[-160px] w-[320px] h-[320px] rounded-full"
              initial={{ rotate: previousRotationDegrees }}
              animate={{ rotate: rotationDegrees }}
              transition={{ duration: 1.2, type: "spring", bounce: 0.25 }}
            >
              {dots.map((dot) => (
                <motion.div
                  key={dot.id}
                  initial={{
                    opacity: dot.index === previousStepNumber - 1 ? 1 : dot.index < previousStepNumber - 1 ? 0.3 : 0.6,
                    scale: dot.index === previousStepNumber - 1 ? 1 : 0.7
                  }}
                  animate={{
                    opacity: dot.isActive ? 1 : dot.isPast ? 0.3 : 0.6,
                    scale: dot.isActive ? 1 : 0.7
                  }}
                  transition={{ duration: 0.8 }}
                  className={`absolute w-3 h-3 rounded-full transition-colors flex items-center justify-center ${
                    dot.isActive
                      ? 'bg-white shadow-[0_0_20px_8px_rgba(255,255,255,0.8)] w-10 h-10 -ml-5 -mt-5'
                      : 'bg-white/40 backdrop-blur-sm shadow-[0_0_10px_2px_rgba(255,255,255,0.2)] w-8 h-8 -ml-4 -mt-4'
                  }`}
                  style={{
                    left: '50%',
                    top: '50%',
                    transform: `translate(${dot.x}px, ${dot.y}px)`
                  }}
                >
                  <motion.div
                    initial={{ rotate: -previousRotationDegrees }}
                    animate={{ rotate: -rotationDegrees }}
                    transition={{ duration: 1.2, type: "spring", bounce: 0.25 }}
                    className={dot.isActive ? 'text-[var(--ui-color-93125a5114,#ff9a9e)] text-xl font-light' : 'text-white text-sm opacity-60 font-light'}
                  >
                    +
                  </motion.div>
                </motion.div>
              ))}
            </motion.div>
          </div>

          <motion.div
            key={`step-text-${stepNumber}`}
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.6 }}
            className="mb-8"
          >
            <h1 className="text-6xl font-bold mb-3 tracking-tight"><span data-ui-copy="copy-56bcca29c84c">Day </span>{stepNumber}</h1>
            <p className="text-[10px] tracking-[0.2em] uppercase font-bold text-white/90" data-ui-copy="copy-2ac9c175182e">
              YOUR JOURNEY CONTINUES
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8 }}
            className="mb-12 text-center"
          >
            <p className="text-sm font-medium leading-relaxed max-w-[240px] mx-auto text-white/90"><span data-ui-copy="copy-c863254adf3c">You've completed the previous step. Your path to creating a timeless brand continues with </span><span className="font-bold">"{stepTitle}"</span>.
            </p>
          </motion.div>
        </div>

        {/* Bottom Section */}
        <div className="w-full flex flex-col items-center mt-auto">
          {/* Small image cluster (simulated) */}
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 1 }}
            className="flex space-x-1 justify-center mb-6"
          >
            <div className="w-8 h-8 rounded bg-white/30 overflow-hidden backdrop-blur-md shadow-sm">
               <div className="w-full h-full bg-slate-200 object-cover opacity-80" />
            </div>
            <div className="w-8 h-8 rounded bg-white/40 overflow-hidden backdrop-blur-md shadow-sm">
               <div className="w-full h-full bg-stone-200 object-cover opacity-80" />
            </div>
            <div className="w-8 h-8 rounded bg-white/50 overflow-hidden backdrop-blur-md shadow-sm">
               <div className="w-full h-full bg-gray-200 object-cover opacity-80" />
            </div>
          </motion.div>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.1 }}
            className="text-[9px] tracking-[0.1em] uppercase font-semibold text-slate-400 mb-6 border-b border-slate-200 pb-2 inline-block px-4"
          >
            ALL MOVEMENT COUNTS.
          </motion.p>

          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.2 }}
            className="text-[11px] text-[var(--ui-color-bd0813e3b5,#db2777)] font-medium mb-6"
          >
            Every choice lights up your journey
          </motion.p>

          <motion.button
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 1.3 }}
            onClick={onContinue}
            className="w-full max-w-[280px] bg-[var(--ui-color-95b1a96659,#1c1c1e)] text-white py-3.5 rounded-3xl text-sm font-medium tracking-wide hover:bg-black transition-all duration-300 shadow-xl shadow-[var(--ui-color-95b1a96659,#1c1c1e)]/20 active:scale-95 mb-4"
          >
            Start my journey
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
};
