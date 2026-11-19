/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Sparkles, Palette, Award, Eye, Layers } from 'lucide-react';
import { LogoQuestionnaire } from '../types';
import { motion, AnimatePresence } from 'motion/react';

interface BrandboardSandboxProps {
  formData: LogoQuestionnaire;
}

export const BrandboardSandbox: React.FC<BrandboardSandboxProps> = ({ formData }) => {
  // Helper to guess colors from the text
  const getColorsList = (colorText: string) => {
    if (!colorText) return ['#1e1b15', '#d5c38c', '#fdfaf0']; // default branding palette
    const text = colorText.toLowerCase();
    const list: string[] = [];

    if (text.includes('gold')) list.push('#d5c38c');
    if (text.includes('emerald') || text.includes('green')) list.push('#065f46');
    if (text.includes('blue') || text.includes('navy')) list.push('#545454');
    if (text.includes('red') || text.includes('crimson')) list.push('#991b1b');
    if (text.includes('rose') || text.includes('pink')) list.push('#db2777');
    if (text.includes('black') || text.includes('dark')) list.push('#1c1c1c');
    if (text.includes('white') || text.includes('light') || text.includes('cream')) list.push('#fafafa');
    if (text.includes('purple') || text.includes('violet')) list.push('#646464');
    if (text.includes('orange') || text.includes('bronze')) list.push('#c2410c');

    // Fill up to 3 if short
    while (list.length < 3) {
      if (list.length === 0) list.push('#1e1b15');
      else if (list.length === 1) list.push('#d5c38c');
      else list.push('#fdfaf0');
    }
    return list.slice(0, 4);
  };

  const parsedColors = getColorsList(formData.preferredColors);

  // Generate an elegant SVG motif based on preferred style/traits
  const renderLogoMotif = () => {
    const isGeometric = formData.personalityTraits.includes('Modern') || formData.logoStyle?.includes('Geometric') || formData.logoStyle?.includes('Minimalist');
    const isVintage = formData.personalityTraits.includes('Classic') || formData.logoStyle?.includes('Vintage') || formData.logoStyle?.includes('Luxury');
    const primaryColor = parsedColors[0] || '#1e1b15';
    const accentColor = parsedColors[1] || '#d5c38c';

    if (isGeometric) {
      return (
        <svg className="w-16 h-16 mx-auto mb-4 drop-shadow-sm" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
          <motion.polygon
            points="50,15 85,75 15,75"
            stroke={primaryColor}
            strokeWidth="2.5"
            strokeLinejoin="round"
            initial={{ rotate: 0 }}
            animate={{ rotate: 360 }}
            transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
          />
          <motion.circle
            cx="50" cy="55" r="20"
            stroke={accentColor}
            strokeWidth="1.5"
            strokeDasharray="4 3"
            initial={{ rotate: 360 }}
            animate={{ rotate: 0 }}
            transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
          />
          <line x1="50" y1="15" x2="50" y2="75" stroke={primaryColor} strokeWidth="1" strokeDasharray="2 2" />
        </svg>
      );
    }

    if (isVintage) {
      return (
        <svg className="w-16 h-16 mx-auto mb-4 drop-shadow-md" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
          <motion.rect
            x="20" y="20" width="60" height="60" rx="4"
            stroke={primaryColor}
            strokeWidth="3"
            initial={{ scale: 0.95 }}
            animate={{ scale: 1.02 }}
            transition={{ duration: 4, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }}
          />
          <rect x="25" y="25" width="50" height="50" rx="2" stroke={accentColor} strokeWidth="1" />
          <path d="M50,25 L50,75 M25,50 L75,50" stroke={primaryColor} strokeWidth="0.75" strokeDasharray="3 3" />
          <circle cx="50" cy="50" r="10" fill={primaryColor} className="opacity-15" />
          <circle cx="50" cy="50" r="4" fill={accentColor} />
        </svg>
      );
    }

    // Default Organic / Elegant floral-like motif
    return (
      <svg className="w-16 h-16 mx-auto mb-4 drop-shadow-sm" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <motion.path
          d="M50,20 C35,35 35,65 50,80 C65,65 65,35 50,20 Z"
          stroke={primaryColor}
          strokeWidth="2.5"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.5, ease: 'easeInOut' }}
        />
        <motion.path
          d="M20,50 C35,35 65,35 80,50 C65,65 35,65 20,50 Z"
          stroke={accentColor}
          strokeWidth="1.5"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.5, delay: 0.2, ease: 'easeInOut' }}
        />
        <circle cx="50" cy="50" r="3" fill={primaryColor} />
      </svg>
    );
  };

  const hasBrandName = formData.brandNameEnglish || formData.brandNameKurdish || formData.brandNameArabic;

  return (
    <div className="brief-brandboard-preview bg-white/75 border border-slate-200/50 backdrop-blur-md rounded-[32px] p-6 shadow-xl shadow-stone-900/5 overflow-hidden relative">
      {/* Absolute faint paper textures */}
      <div className="absolute inset-0 bg-noise opacity-[0.015] pointer-events-none" />

      {/* Header Info */}
      <div className="flex items-center justify-between mb-6 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-slate-900/5 rounded-lg">
            <Layers className="w-4 h-4 text-slate-800" />
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-widest text-slate-900" data-ui-copy="copy-dec4aa29a638">
              Identity Live Sandbox
            </h4>
            <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mt-0.5" data-ui-copy="copy-990181dd5de6">
              Updates in real-time
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 px-2.5 py-1 bg-[var(--ui-color-b09f2430b8,#fdfaf0)] border border-viola-gold/40 rounded-full text-[9px] font-bold text-[var(--ui-color-8eaa6a33ab,#d5c38c)] uppercase tracking-wider">
          <Sparkles className="w-3 h-3 text-[var(--ui-color-8eaa6a33ab,#d5c38c)]" /><span data-ui-copy="copy-39404e856aab">Visual Preview
        </span></div>
      </div>

      {/* Brand Board Stage */}
      <div className="brief-brandboard-stage bg-radial from-[var(--ui-color-f2074b6cef,#ffffff)] to-[var(--ui-color-e59ca674dc,#faf8f2)] border border-slate-200/40 rounded-2xl p-8 text-center min-h-[260px] flex flex-col justify-center items-center relative shadow-inner overflow-hidden">
        {/* Subtle decorative background guide lines */}
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[1px] bg-slate-900/[0.02] pointer-events-none" />
        <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[1px] bg-slate-900/[0.02] pointer-events-none" />

        <AnimatePresence mode="wait">
          {hasBrandName ? (
            <motion.div
              key="brand-content"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.3 }}
              className="w-full relative z-10"
            >
              {/* Logo Mark */}
              {renderLogoMotif()}

              {/* Brand Name Lockups */}
              <div className="space-y-1 mt-1">
                {formData.brandNameEnglish && (
                  <h2 className="text-2xl font-sans font-bold text-slate-900 tracking-wide">
                    {formData.brandNameEnglish}
                  </h2>
                )}

                {/* Secondary multilingual names */}
                {(formData.brandNameKurdish || formData.brandNameArabic) && (
                  <div className="flex justify-center items-center gap-3 text-sm text-slate-500 font-medium font-sans" dir="rtl">
                    {formData.brandNameKurdish && (
                      <span className="tracking-wide">{formData.brandNameKurdish}</span>
                    )}
                    {formData.brandNameKurdish && formData.brandNameArabic && (
                      <span className="text-slate-300 font-sans" data-ui-copy="copy-e77c6b19c441">•</span>
                    )}
                    {formData.brandNameArabic && (
                      <span className="tracking-wide">{formData.brandNameArabic}</span>
                    )}
                  </div>
                )}
              </div>

              {/* Slogan */}
              {formData.slogan && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-xs font-sans text-slate-500 tracking-wide mt-2.5 max-w-xs mx-auto font-normal"
                >
                  "{formData.slogan}"
                </motion.p>
              )}

              {/* Brand industry label */}
              {formData.industry && (
                <div className="mt-4">
                  <span className="px-2.5 py-0.5 bg-slate-900 text-[9px] uppercase font-bold tracking-widest text-white rounded">
                    {formData.industry}
                  </span>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="brand-empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-slate-400 max-w-xs"
            >
              <Eye className="w-8 h-8 mx-auto mb-3 text-slate-300 stroke-[1.2]" />
              <p className="text-xs font-medium"><span data-ui-copy="copy-86b73c368ac9">Enter your </span><strong className="text-slate-600" data-ui-copy="copy-3450523dd86f">Brand Name</strong><span data-ui-copy="copy-8f604067e31f">in Step 1 to generate a live bespoke identity moodboard preview!
              </span></p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Metadata / Specs Section */}
      <div className="grid grid-cols-2 gap-3 mt-4 text-[10px] border-t border-slate-100 pt-4">
        {/* Color Palette */}
        <div className="bg-slate-50/50 border border-slate-100 rounded-xl p-3 flex flex-col justify-between">
          <div className="flex items-center gap-1 text-slate-500 font-bold uppercase tracking-wider mb-2">
            <Palette className="w-3.5 h-3.5" />
            <span data-ui-copy="copy-39645c35cb0c">Swatches</span>
          </div>
          <div className="flex items-center gap-1.5">
            {parsedColors.map((color, idx) => (
              <div
                key={idx}
                className="w-5 h-5 rounded-full border border-slate-200/60 shadow-sm"
                style={{ backgroundColor: color }}
                title={color}
              />
            ))}
          </div>
        </div>

        {/* Brand Traits */}
        <div className="bg-slate-50/50 border border-slate-100 rounded-xl p-3 flex flex-col justify-between">
          <div className="flex items-center gap-1 text-slate-500 font-bold uppercase tracking-wider mb-2">
            <Award className="w-3.5 h-3.5" />
            <span data-ui-copy="copy-36c5512f90b4">Traits</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {formData.personalityTraits.slice(0, 2).map((trait) => (
              <span key={trait} className="px-1.5 py-0.5 bg-white border border-slate-200 text-[8px] font-bold text-slate-700 rounded-md">
                {trait}
              </span>
            ))}
            {formData.personalityTraits.length === 0 && (
              <span className="text-slate-400 italic text-[9px]" data-ui-copy="copy-a8401b4541eb">Select in Step 2</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
