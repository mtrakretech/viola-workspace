import { BackIcon } from '../common/BackIcon';
import React, { useState } from 'react';
import { ClientBriefData } from '../../types';
import { X, ChevronRight, Check, Save, CheckCircle2, Building2, Sparkles, Users, Briefcase } from 'lucide-react';

interface ClientBriefModalProps {
  initialData: ClientBriefData;
  onClose: () => void;
  onSave: (data: ClientBriefData) => void;
}

const AVAILABLE_SERVICES = [
  'Brand Identity Refresh',
  'Video Production',
  'Website Re-Design',
  'Campaign Management',
  'Content Strategy',
  'Creative Consulting',
  'Development Engineering',
  'Foil & Print Packaging',
];

export const ClientBriefModal: React.FC<ClientBriefModalProps> = ({
  initialData,
  onClose,
  onSave,
}) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [formData, setFormData] = useState<ClientBriefData>(initialData);
  const [isSubmitted, setIsSubmitted] = useState(initialData.isSubmitted);
  const [savedStatus, setSavedStatus] = useState(initialData.lastSavedAt);

  const steps = [
    { id: 'company', label: 'Company Info', icon: Building2 },
    { id: 'brand', label: 'Brand & Voice', icon: Sparkles },
    { id: 'audience', label: 'Audience & Scope', icon: Users },
    { id: 'services', label: 'Services', icon: Briefcase },
  ];

  const updateField = (key: keyof ClientBriefData, value: any) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
    setSavedStatus('Draft autosaved');
  };

  const toggleService = (service: string) => {
    const currentServices = formData.requiredServices || [];
    const list = currentServices.includes(service)
      ? currentServices.filter((s: string) => s !== service)
      : [...currentServices, service];
    updateField('requiredServices', list);
  };

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep((s) => s + 1);
    } else {
      const updated = {
        ...formData,
        isSubmitted: true,
        lastSavedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      onSave(updated);
      setIsSubmitted(true);
    }
  };

  return (
    <div data-appearance-shell="brief" data-appearance-owner="social-brief" className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] border border-zinc-200 dark:border-zinc-800 rounded-3xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl text-zinc-900 dark:text-white transition-colors">
        {/* Header */}
        <div className="p-5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between bg-zinc-50/50 dark:bg-transparent">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[var(--workspace-primary,#f4e8be)]/30 dark:bg-[var(--workspace-primary,#f4e8be)]/20 text-amber-800 dark:text-[var(--workspace-primary,#f4e8be)]">
              <Sparkles size={18} />
            </div>
            <div>
              <h3 className="font-display font-black text-base text-zinc-900 dark:text-white" data-ui-copy="copy-3e92339103dd">Client Brief Wizard</h3>
              <p className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 mt-0.5"><span data-ui-copy="copy-372c1c7d9f7d">● STATUS: </span>{savedStatus}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {isSubmitted ? (
          <div className="p-8 text-center space-y-4 my-auto">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto border border-emerald-500/30">
              <CheckCircle2 size={36} />
            </div>
            <h4 className="font-display font-black text-xl text-zinc-900 dark:text-white" data-ui-copy="copy-89fbe63d5d16">
              Directives Submitted to Viola
            </h4>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto leading-relaxed" data-ui-copy="copy-723e6b8b2e62">
              Your company specifications, brand parameters, and required studio services have been synchronized with our executive strategy board.
            </p>
            <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-left max-w-md mx-auto space-y-1">
              <span className="text-[10px] font-mono text-amber-800 dark:text-[var(--workspace-primary,#f4e8be)] uppercase font-bold"><span data-ui-copy="copy-76ef6940321b">Synchronized Target: </span>{formData.companyName || formData.clientName}
              </span>
              <p className="text-xs text-zinc-700 dark:text-zinc-300">
                {(formData.requiredServices || []).join(', ') || <span data-ui-copy="copy-5b263e66a0f1">{"Full-scope creative retainer"}</span>}
              </p>
            </div>
            <div className="pt-2">
              <button
                onClick={() => setIsSubmitted(false)}
                className="px-6 py-2.5 rounded-xl bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 font-bold text-xs cursor-pointer shadow-md"
               data-ui-copy="copy-5631c4136515">
                Edit Directives
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Steps Progress */}
            <div className="px-5 pt-4 pb-2 border-b border-zinc-200 dark:border-zinc-800/80 bg-zinc-100/70 dark:bg-zinc-900/30 flex items-center justify-between">
              {steps.map((step, idx) => {
                const isCurrent = currentStep === idx;
                const isPast = currentStep > idx;
                return (
                  <div key={step.id} className="flex-1 flex items-center">
                    <button
                      onClick={() => setCurrentStep(idx)}
                      className="flex items-center gap-1.5 min-w-0 cursor-pointer"
                    >
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-mono font-bold transition-all ${
                        isCurrent 
                          ? 'bg-[var(--workspace-primary,#f4e8be)] text-zinc-950 shadow-md shadow-[var(--workspace-primary,#f4e8be)]/30' 
                          : isPast 
                          ? 'bg-emerald-500 text-white dark:text-zinc-950' 
                          : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'
                      }`}>
                        {isPast ? <Check size={12} strokeWidth={3} /> : idx + 1}
                      </div>
                      <span className={`text-[11px] font-bold truncate hidden sm:inline ${
                        isCurrent ? 'text-zinc-900 dark:text-white' : 'text-zinc-400 dark:text-zinc-500'
                      }`}>
                        {step.label}
                      </span>
                    </button>
                    {idx < steps.length - 1 && (
                      <div className="flex-1 h-[1px] bg-zinc-200 dark:bg-zinc-800 mx-2" />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Step Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {currentStep === 0 && (
                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] font-mono text-zinc-400 uppercase font-bold block mb-1" data-ui-copy="copy-b3426fc29fd7">
                      Company Name
                    </label>
                    <input
                      type="text"
                      value={formData.companyName}
                      onChange={(e) => updateField('companyName', e.target.value)}
                      placeholder="e.g. Viola Labs International"
                      className="w-full p-3 rounded-xl bg-[var(--ui-color-0345b83006,#0A0A0B)] border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-amber-500" data-ui-placeholder="copy-e7899b4212c2"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-mono text-zinc-400 uppercase font-bold block mb-1" data-ui-copy="copy-146fda4b340d">
                      Business Model
                    </label>
                    <input
                      type="text"
                      value={formData.businessModel}
                      onChange={(e) => updateField('businessModel', e.target.value)}
                      placeholder="e.g. AI-Powered Creative Automation & Luxury Brand Studio"
                      className="w-full p-3 rounded-xl bg-[var(--ui-color-0345b83006,#0A0A0B)] border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-amber-500" data-ui-placeholder="copy-6fad7e745d1d"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-mono text-zinc-400 uppercase font-bold block mb-1" data-ui-copy="copy-871f1a417ab1">
                      Brand Identity Aesthetic
                    </label>
                    <textarea
                      rows={3}
                      value={formData.brandIdentity}
                      onChange={(e) => updateField('brandIdentity', e.target.value)}
                      placeholder="e.g. Minimalist, avant-garde, technical elegance, gold twilight atmosphere..."
                      className="w-full p-3 rounded-xl bg-[var(--ui-color-0345b83006,#0A0A0B)] border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-amber-500 resize-none" data-ui-placeholder="copy-670bf8f23606"
                    />
                  </div>
                </div>
              )}

              {currentStep === 1 && (
                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] font-mono text-zinc-400 uppercase font-bold block mb-1" data-ui-copy="copy-c806bbf0c225">
                      Brand Voice & Tone
                    </label>
                    <input
                      type="text"
                      value={formData.brandVoice}
                      onChange={(e) => updateField('brandVoice', e.target.value)}
                      placeholder="e.g. Understated, authoritative, culturally grounded"
                      className="w-full p-3 rounded-xl bg-[var(--ui-color-0345b83006,#0A0A0B)] border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-amber-500" data-ui-placeholder="copy-497f70192cda"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-mono text-zinc-400 uppercase font-bold block mb-1" data-ui-copy="copy-cd91b1777dfd">
                      Social Media Channels
                    </label>
                    <input
                      type="text"
                      value={formData.socialMedia}
                      onChange={(e) => updateField('socialMedia', e.target.value)}
                      placeholder="e.g. Instagram Reels, X (Twitter), Curated LinkedIn"
                      className="w-full p-3 rounded-xl bg-[var(--ui-color-0345b83006,#0A0A0B)] border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-amber-500" data-ui-placeholder="copy-78a86da90c61"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-mono text-zinc-400 uppercase font-bold block mb-1" data-ui-copy="copy-09d8c2972e23">
                      Primary Strategic Objectives
                    </label>
                    <textarea
                      rows={3}
                      value={formData.objectives}
                      onChange={(e) => updateField('objectives', e.target.value)}
                      placeholder="Key targets, conversion goals, exhibitions..."
                      className="w-full p-3 rounded-xl bg-[var(--ui-color-0345b83006,#0A0A0B)] border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-amber-500 resize-none" data-ui-placeholder="copy-4fc6c118c7bf"
                    />
                  </div>
                </div>
              )}

              {currentStep === 2 && (
                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] font-mono text-zinc-400 uppercase font-bold block mb-1" data-ui-copy="copy-ae269ff47c2e">
                      Target Audience
                    </label>
                    <textarea
                      rows={3}
                      value={formData.targetAudience}
                      onChange={(e) => updateField('targetAudience', e.target.value)}
                      placeholder="Demographics, enterprise clients, architectural partners..."
                      className="w-full p-3 rounded-xl bg-[var(--ui-color-0345b83006,#0A0A0B)] border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-amber-500 resize-none" data-ui-placeholder="copy-a15c78159a55"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-mono text-zinc-400 uppercase font-bold block mb-1" data-ui-copy="copy-5e3bb70f66c2">
                      Benchmark Competitors
                    </label>
                    <input
                      type="text"
                      value={formData.competitors}
                      onChange={(e) => updateField('competitors', e.target.value)}
                      placeholder="e.g. Linear, Pentagram, Apple Design"
                      className="w-full p-3 rounded-xl bg-[var(--ui-color-0345b83006,#0A0A0B)] border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-amber-500" data-ui-placeholder="copy-106d8dbe66f0"
                    />
                  </div>
                </div>
              )}

              {currentStep === 3 && (
                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] font-mono text-zinc-400 uppercase font-bold block mb-2" data-ui-copy="copy-7a9221e512a1">
                      Select Required Studio Services
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {AVAILABLE_SERVICES.map((serv) => {
                        const isSelected = (formData.requiredServices || []).includes(serv);
                        return (
                          <button
                            type="button"
                            key={serv}
                            onClick={() => toggleService(serv)}
                            className={`p-3 rounded-xl border text-left text-xs font-semibold flex items-center justify-between transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-[var(--workspace-primary,#f4e8be)]/30 dark:bg-[var(--workspace-primary,#f4e8be)]/20 border-[var(--workspace-primary,#f4e8be)] text-amber-900 dark:text-[var(--workspace-primary,#f4e8be)]'
                                : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                            }`}
                          >
                            <span>{serv}</span>
                            <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                              isSelected ? 'bg-[var(--workspace-primary,#f4e8be)] border-[var(--workspace-primary,#f4e8be)] text-zinc-950 font-bold' : 'border-zinc-300 dark:border-zinc-700'
                            }`}>
                              {isSelected && <Check size={11} strokeWidth={3} />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 uppercase font-bold block mb-1" data-ui-copy="copy-cd91aaa34a0f">
                      Additional Notes & Timelines
                    </label>
                    <textarea
                      rows={3}
                      value={formData.additionalNotes}
                      onChange={(e) => updateField('additionalNotes', e.target.value)}
                      placeholder="Specific deadlines, delivery formats, hardware targets..."
                      className="w-full p-3 rounded-xl bg-zinc-50 dark:bg-[var(--ui-color-0345b83006,#0A0A0B)] border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-[var(--workspace-primary,#f4e8be)] resize-none" data-ui-placeholder="copy-90cc933daad4"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Footer Navigation */}
            <div className="p-4 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[var(--ui-color-0345b83006,#0A0A0B)] flex items-center justify-between">
              <button
                disabled={currentStep === 0}
                onClick={() => setCurrentStep((s) => Math.max(0, s - 1))}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                  currentStep === 0 ? 'text-zinc-400 dark:text-zinc-600 cursor-not-allowed' : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 cursor-pointer'
                }`}
              >
                <BackIcon size={16} />
                <span data-ui-copy="copy-ac561b33643f">Back</span>
              </button>

              <button
                onClick={handleNext}
                className="px-6 py-2.5 rounded-xl bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 font-bold text-xs flex items-center gap-1.5 shadow-lg transition-transform active:scale-95 cursor-pointer"
              >
                <span>{currentStep === steps.length - 1 ? <span data-ui-copy="copy-a1ac34a3a233">{"Submit Directives"}</span> : <span data-ui-copy="copy-9455dbddf4fc">{"Continue"}</span>}</span>
                <ChevronRight size={16} />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
