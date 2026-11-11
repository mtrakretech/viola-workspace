import React, { useState, useRef, useEffect } from 'react';
import { 
  Bot, 
  Trash2, 
  Bell, 
  Send, 
  Sparkles, 
  Check, 
  Copy,
  Plus,
  Mic,
  MicOff,
  Brain,
  Layers,
  Image as ImageIcon,
  FileText,
  Download,
  Share2,
  RefreshCw,
  Sliders,
  ChevronDown,
  X,
} from 'lucide-react';
import { DigitalArtOrb } from './DigitalArtOrb';

interface AIMsg {
  id: string;
  sender: 'viola' | 'user';
  text: string;
  time: string;
  generatedArtUrl?: string;
  artPrompt?: string;
}

interface ViolaAIViewProps {
  onOpenNotifications: () => void;
  unreadNotifCount?: number;
}

const PRESET_SUGGESTIONS = [
  { label: 'Create 3D Iridescent Orb Art', prompt: 'Create 3D iridescent violet orb digital art with twisting spiral ribs for luxury branding' },
  { label: 'Draft luxury boutique guidelines', prompt: 'Draft luxury boutique brand guidelines with typography and tone of voice' },
  { label: 'Suggest cinematic video shotlist', prompt: 'Suggest cinematic video shotlist for our upcoming commercial campaign' },
  { label: 'Generate luxury perfume visual', prompt: 'Generate luxury fragrance bottle 3D rendering with gold accents and dark glass' },
];

const CURATED_GENERATED_ARTS = [
  'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1618005198919-d3d4b5a92ead?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=1200&q=85'
];

export const ViolaAIView: React.FC<ViolaAIViewProps> = ({
  onOpenNotifications,
  unreadNotifCount = 3,
}) => {
  // Prompt and generated output state
  const [messages, setMessages] = useState<AIMsg[]>([
    {
      id: 'm_welcome',
      sender: 'viola',
      text: 'Welcome to Viola AI Studio. I specialize in luxury brand architectures, generative 3D digital art, high-conversion commercial campaign shotlists, and bespoke visual identities. What would you like to create today?',
      time: '12:00 PM',
    },
  ]);

  const [input, setInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState('Please stand by...');
  const [orbTheme, setOrbTheme] = useState<'violet' | 'emerald' | 'gold' | 'cyan'>('violet');
  
  // Interactive Box Controls
  const [isThinkActive, setIsThinkActive] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isWaveActive, setIsWaveActive] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [selectedModel, setSelectedModel] = useState<'Gemini 2.5 Flash' | 'Gemini 2.5 Pro' | 'Viola Art Engine'>('Gemini 2.5 Flash');
  const [showModelPicker, setShowModelPicker] = useState(false);
  const [showBriefEditor, setShowBriefEditor] = useState(false);
  const [attachmentError, setAttachmentError] = useState('');
  const [brandBrief, setBrandBrief] = useState('');
  const [referenceImage, setReferenceImage] = useState<{ name: string; url: string } | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // Active View Tab: 'studio' (prompt composer) or 'stream' (generation history)
  const [viewMode, setViewMode] = useState<'studio' | 'stream'>('studio');
  const [lastCreatedArt, setLastCreatedArt] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isGenerating]);

  // Voice recording mock simulation
  const handleToggleMic = () => {
    if (isListening) {
      setIsListening(false);
    } else {
      setIsListening(true);
      setInput('Draft 4K holographic digital art for Viola Studio...');
      setTimeout(() => {
        setIsListening(false);
      }, 3000);
    }
  };

  // Waveform Audio Mode Toggle
  const handleToggleVoiceWave = () => {
    setIsWaveActive(!isWaveActive);
    if (!isWaveActive) {
      setInput('Create a 3D iridescent violet orb digital art with twisting spiral ribs...');
    }
  };

  const handleClearHistory = () => {
    setMessages([
      {
        id: `m_${Date.now()}`,
        sender: 'viola',
        text: 'Studio canvas reset. What visual directive shall we formulate next?',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setLastCreatedArt(null);
  };

  const handleSendMessage = (textToSend?: string) => {
    const query = (textToSend || input).trim();
    if (!query || isGenerating) return;

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const userMessage: AIMsg = {
      id: `usr_${Date.now()}`,
      sender: 'user',
      text: query,
      time: now,
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsGenerating(true);
    setViewMode('stream');

    // Progressive generation steps
    setGenerationStep('Synthesizing Kurdish luxury geometry...');
    setTimeout(() => {
      setGenerationStep('Computing iridescent volumetric lighting & spiral harmonics...');
    }, 900);
    setTimeout(() => {
      setGenerationStep('Finalizing 4K digital art rendering...');
    }, 1800);

    setTimeout(() => {
      let reply = '';
      let generatedArt: string | undefined = undefined;
      const lower = query.toLowerCase();

      const isMonthlyReport = lower.includes('monthly') || lower.includes('report');
      const isAnalysis = lower.includes('analyz') || lower.includes('analysis') || lower.includes('insights');

      const isArtRequest = 
        lower.includes('art') || 
        lower.includes('orb') || 
        lower.includes('render') || 
        lower.includes('create') || 
        lower.includes('generate') ||
        lower.includes('visual') ||
        lower.includes('3d');

      if (isMonthlyReport) {
        reply = `**Monthly Performance Report**\n\n1. **Executive summary** — campaign goals, key wins, and delivery status.\n2. **Content performance** — reach, engagement, saves, clicks, and top-performing posts.\n3. **Campaign review** — results by channel, audience, and client objective.\n4. **Key insights** — what worked, what needs attention, and likely reasons.\n5. **Next-month plan** — recommended content, tests, owners, and priorities.\n\nAdd this month’s channel metrics and campaign results to turn this outline into a measured report.`;
      } else if (isAnalysis) {
        reply = `**Creative Direction Analysis**${referenceImage ? ` — reference: ${referenceImage.name}` : ''}\n\n• **Brand consistency:** Check that typography, color, and image treatment follow the current identity.\n• **Visual hierarchy:** Make the main message and product clear at a glance.\n• **Audience fit:** Align the tone, format, and call to action with the intended audience.\n• **Next steps:** Compare the strongest assets, identify one improvement to test, and track its result.\n\n${brandBrief.trim() ? `Brief context: ${brandBrief.trim()}` : 'Add a brand brief to tailor these recommendations to a specific client.'}`;
      } else if (isArtRequest) {
        const artIndex = Math.floor(Math.random() * CURATED_GENERATED_ARTS.length);
        generatedArt = CURATED_GENERATED_ARTS[artIndex];
        setLastCreatedArt(generatedArt);

        reply = `**Digital Art Synthesized:** "${query}"\n\n• **Style:** Iridescent Parametric 3D Torus\n• **Palette:** Violet Noir (#0e0e0e), Royal Indigo (#8a8a8a), Electric Lilac (#d9d9d9)\n• **Volumetric Lighting:** 360° Anamorphic Fresnel Glare with internal rib luminescence\n• **Engine:** ${selectedModel}${isThinkActive ? ' (Deep Reasoning Mode Active)' : ''}\n\nYour 4K asset is ready for deployment across Viola agency client presentations and billboard sequences.`;
      } else if (lower.includes('boutique') || lower.includes('brand') || lower.includes('guidelines')) {
        reply = `**Viola Brand Directive Blueprint:**\n\n1. **Core Philosophy:** Understated grandeur. Every visual asset must embody negative space as an intentional luxury token.\n2. **Typographic Hierarchy:**\n   • Display: \`Viola Display Black\` at 1.333 scale ratio.\n   • Body: \`Viola Sans Light\` with 1.65 line height.\n3. **Color Palette:** Pure Noir (#0d0d0d), Warm Amber (#F59E0B), and Pearl White (#fafafa).\n4. **Deliverable:** Full vector manual logged to your Client Assets portal.`;
      } else if (lower.includes('cinematic') || lower.includes('shotlist') || lower.includes('video')) {
        reply = `**Commercial Video Shotlist (60s Master):**\n\n• **Scene 01 [0:00 - 0:08]:** Extreme close-up of tactile materials under 3200K warm tungsten key light. Anamorphic lens flare, 60fps slow ramp.\n• **Scene 02 [0:08 - 0:24]:** Architectural macro dolly in. Ultra-minimalist geometric curves.\n• **Scene 03 [0:24 - 0:45]:** Talented artisan in motion. Sub-bass audio sweep with gentle cello crescendo.\n• **Scene 04 [0:45 - 1:00]:** Viola emblem reveal on onyx slate, ending on gold foil tag.`;
      } else {
        reply = `I have processed your directive for "${query}". Cross-referencing our brand repository with ${selectedModel}, I have formulated a dual-phase creative execution plan with tailored moodboards and typography specifications.`;
      }

      const aiMessage: AIMsg = {
        id: `ai_${Date.now()}`,
        sender: 'viola',
        text: reply,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        generatedArtUrl: generatedArt,
        artPrompt: isArtRequest ? query : undefined,
      };

      setMessages((prev) => [...prev, aiMessage]);
      setIsGenerating(false);
      setGenerationStep('Please stand by...');
    }, 2500);
  };

  const handleCopyText = (txt: string) => {
    navigator.clipboard.writeText(txt);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  return (
    <div className="flex flex-col h-full bg-[var(--ui-color-34724e9831,#060606)] overflow-hidden text-white font-sans antialiased relative">
      
      {/* Main Content View */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar pb-32">
        {viewMode === 'studio' ? (
          
          /* ========================================================================= */
          /* DIGITAL ART STUDIO (Exact Match to Video Motion + Uploaded Input Box) */
          /* ========================================================================= */
          <div className="flex min-h-full w-full flex-col animate-in fade-in duration-300">
            <section className="relative flex min-h-[calc(100dvh-4rem)] flex-1 flex-col justify-center overflow-hidden px-4 py-8 text-center sm:px-8 lg:px-12">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_8%,rgba(112,38,237,0.12),transparent_48%)]" />
              <div className="relative z-10">
                <div className="mb-1 flex items-center justify-center gap-2">
                  <Bot size={16} className="text-violet-300" />
                  <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400" data-ui-copy="copy-c70b774ede25">Viola AI Studio</span>
                </div>
                <p className="text-xs sm:text-sm text-zinc-500" data-ui-copy="copy-17d67278226a">A focused space for visual concepts, brand direction, and campaign ideas.</p>
              </div>

            {/* Central Animated 3D Iridescent Ribbed Orb with Holographic Stage */}
              <div className="relative z-10 mx-auto mt-2 flex flex-col items-center justify-center sm:mt-4">
              {/* Radial aura glow behind the orb */}
              <div 
                className={`absolute w-72 h-72 rounded-full blur-3xl pointer-events-none transition-all duration-700 -z-10 ${
                  orbTheme === 'emerald'
                    ? 'bg-emerald-500/20'
                    : orbTheme === 'gold'
                    ? 'bg-amber-500/20'
                    : orbTheme === 'cyan'
                    ? 'bg-cyan-500/20'
                    : 'bg-[var(--ui-color-38078b1381,#8a8a8a)]/25'
                }`} 
              />

              <div className="relative p-2">
                  <DigitalArtOrb 
                  isGenerating={isGenerating} 
                    size={210} 
                  theme={orbTheme}
                />
              </div>

              {/* Holographic elliptical reflection pedestal beneath */}
              <div className="w-36 h-2 rounded-full bg-gradient-to-r from-transparent via-white/20 to-transparent blur-sm -mt-3 pointer-events-none" />

              {/* Discreet luxury aesthetic palette toggles */}
              <div className="flex items-center gap-1.5 mt-3 px-2 py-1 rounded-full bg-white/[0.04] border border-white/10 backdrop-blur-md">
                {(['violet', 'emerald', 'gold', 'cyan'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setOrbTheme(t)}
                    title={`Style: ${t.toUpperCase()}`}
                    className={`w-3.5 h-3.5 rounded-full transition-all cursor-pointer ${
                      t === 'violet' ? 'bg-[var(--ui-color-5dc02463b1,#8e8e8e)]' :
                      t === 'emerald' ? 'bg-emerald-500' :
                      t === 'gold' ? 'bg-amber-400' :
                      'bg-cyan-400'
                    } ${
                      orbTheme === t 
                        ? 'ring-2 ring-white scale-110 shadow-sm' 
                        : 'opacity-50 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Sub-label from Video: "Please stand by..." */}
            <div className="relative z-10 mt-2 h-7 flex items-center justify-center">
              <p className={`text-sm sm:text-[15px] font-light tracking-wide transition-all ${
                isGenerating 
                  ? 'text-[var(--ui-color-2d796aaf85,#d9d9d9)] animate-pulse font-medium' 
                  : 'text-zinc-400/90'
              }`}>
                {isGenerating ? generationStep : <span data-ui-copy="copy-c8b2c7d4e021">{"Creative engine ready"}</span>}
              </p>
            </div>

            {/* Space divider before the input section */}
              <div className="relative z-10 mx-auto w-full max-w-4xl pt-3 space-y-4 sm:pt-5">
              
              {/* Centered Heading from Uploaded Image: "What's on your mind today?" */}
              <h3 className="text-xl sm:text-3xl font-semibold tracking-tight text-white font-sans select-none" data-ui-copy="copy-453e0f31011d">
                What’s on your mind today?
              </h3>

              {/* Pill Prompt Box from Uploaded Image */}
              <div className="relative w-full mx-auto">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendMessage();
                  }}
                  className={`w-full rounded-2xl sm:rounded-full bg-[var(--ui-color-c0f7811e93,#1a1a1a)] border transition-all duration-200 shadow-lg flex items-center px-2 sm:px-3 py-2 ${
                    isGenerating
                      ? 'border-[var(--ui-color-38078b1381,#8a8a8a)] ring-2 ring-[var(--ui-color-38078b1381,#8a8a8a)]/30'
                      : isThinkActive
                      ? 'border-purple-500/50 ring-1 ring-purple-500/20'
                      : 'border-white/10 hover:border-white/20 focus-within:border-[var(--ui-color-38078b1381,#8a8a8a)]/70 focus-within:ring-2 focus-within:ring-[var(--ui-color-38078b1381,#8a8a8a)]/20'
                  }`}
                >
                  
                  {/* Left: Plus (+) Icon Button */}
                  <div className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowAttachMenu(!showAttachMenu)}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer active:scale-95"
                      title="Attach resources or style tokens" data-ui-title="copy-38cff1eec577"
                    >
                      <Plus size={19} strokeWidth={2.2} />
                    </button>

                    {/* Popover Menu for (+) */}
                    {showAttachMenu && (
                      <div className="absolute left-0 bottom-12 w-56 rounded-2xl bg-[var(--ui-color-85b7ef5f08,#202020)] border border-white/10 p-2 shadow-2xl z-30 space-y-1 text-left animate-in fade-in slide-in-from-bottom-2 duration-150">
                        <span className="text-[10px] font-bold text-zinc-400 px-2 py-1 block uppercase tracking-wider" data-ui-copy="copy-637e3c5eb0e5">
                          Context & Art Directives
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setInput('Generate 3D luxury perfume bottle digital art with iridescent violet glass');
                            setShowAttachMenu(false);
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg text-xs text-zinc-300 hover:text-white hover:bg-white/10 flex items-center gap-2 text-left"
                        >
                          <ImageIcon size={14} className="text-[var(--ui-color-97b1caaa7b,#a9a9a9)]" />
                          <span data-ui-copy="copy-d20c7af43bdc">3D Product Render</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setInput('Synthesize Kurdish geometric patterns into minimalist vector branding');
                            setShowAttachMenu(false);
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg text-xs text-zinc-300 hover:text-white hover:bg-white/10 flex items-center gap-2 text-left"
                        >
                          <Layers size={14} className="text-emerald-400" />
                          <span data-ui-copy="copy-23c76428289a">Kurdish Geometry</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setInput('Draft luxury boutique brand guidelines with typography and tone of voice');
                            setShowAttachMenu(false);
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg text-xs text-zinc-300 hover:text-white hover:bg-white/10 flex items-center gap-2 text-left"
                        >
                          <FileText size={14} className="text-amber-400" />
                          <span data-ui-copy="copy-e23cf7246575">Brand Brief Tokens</span>
                        </button>
                        <div className="my-1 border-t border-white/10" />
                        <button
                          type="button"
                          onClick={() => { setShowBriefEditor(true); setShowAttachMenu(false); }}
                          className="w-full px-2.5 py-1.5 rounded-lg text-xs text-zinc-300 hover:text-white hover:bg-white/10 flex items-center gap-2 text-left"
                        >
                          <FileText size={14} className="text-amber-300" />
                          <span data-ui-copy="copy-29e524a08c9f">Add a brand brief</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => { imageInputRef.current?.click(); setShowAttachMenu(false); }}
                          className="w-full px-2.5 py-1.5 rounded-lg text-xs text-zinc-300 hover:text-white hover:bg-white/10 flex items-center gap-2 text-left"
                        >
                          <ImageIcon size={14} className="text-cyan-300" />
                          <span data-ui-copy="copy-e9f1e086dffd">Upload reference image</span>
                        </button>
                        <button
                          type="button"
                          disabled={isGenerating}
                          onClick={() => { handleSendMessage(`Analyze ${referenceImage ? `the attached reference image (${referenceImage.name})` : 'the current brand direction'} and provide insights, opportunities, and recommendations.`); setShowAttachMenu(false); }}
                          className="w-full px-2.5 py-1.5 rounded-lg text-xs text-zinc-300 hover:text-white hover:bg-white/10 flex items-center gap-2 text-left disabled:opacity-50"
                        >
                          <Brain size={14} className="text-violet-300" />
                          <span data-ui-copy="copy-731127de656d">Analyze direction</span>
                        </button>
                        <button
                          type="button"
                          disabled={isGenerating}
                          onClick={() => { handleSendMessage('Prepare a monthly performance report with campaign summary, content metrics, key insights, and next-month recommendations.'); setShowAttachMenu(false); }}
                          className="w-full px-2.5 py-1.5 rounded-lg text-xs text-zinc-300 hover:text-white hover:bg-white/10 flex items-center gap-2 text-left disabled:opacity-50"
                        >
                          <FileText size={14} className="text-emerald-300" />
                          <span data-ui-copy="copy-713a60426780">Monthly report</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Center: "Ask anything" Input Text Field */}
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Describe what you’d like to create…"
                    className="flex-1 bg-transparent border-none text-sm sm:text-base text-white placeholder-zinc-500 px-2.5 py-2.5 focus:outline-none focus:ring-0 min-w-0" data-ui-placeholder="copy-b7bafb51dc22"
                  />

                  {/* Right Side: Clean Submit Button when input text is present */}
                  {input.trim() ? (
                    <div className="shrink-0 pr-1">
                      <button
                        type="submit"
                        className="w-8 h-8 rounded-full bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 font-bold flex items-center justify-center transition-all cursor-pointer active:scale-95 shadow-sm"
                        title="Send" data-ui-title="copy-d3e6d970b0a4"
                      >
                        <Send size={15} className="translate-x-[1px]" />
                      </button>
                    </div>
                  ) : null}
                </form>
              </div>

              {referenceImage && (
                <div className="mx-auto flex w-fit max-w-full items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2 text-left">
                  <img src={referenceImage.url} alt="Attached reference" className="h-10 w-10 rounded-lg object-cover" />
                  <span className="max-w-48 truncate text-xs text-zinc-300">{referenceImage.name}</span>
                  <button type="button" onClick={() => setReferenceImage(null)} className="rounded-full p-1 text-zinc-400 hover:bg-white/10 hover:text-white" aria-label="Remove reference image" data-ui-aria-label="copy-07f8aeb08475"><X size={14} /></button>
                </div>
              )}

              {showBriefEditor && (
                <div className="mx-auto w-full max-w-3xl rounded-2xl border border-white/10 bg-black/20 p-3 text-left sm:p-4">
                  <label htmlFor="ai-brand-brief" className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-400" data-ui-copy="copy-0bbdfe7c43df">Brand brief</label>
                  <textarea
                    id="ai-brand-brief"
                    value={brandBrief}
                    onChange={(event) => setBrandBrief(event.target.value)}
                    placeholder="Add the brand, audience, goals, tone, and deliverables…"
                    rows={3}
                    className="w-full resize-y rounded-xl border border-white/10 bg-[var(--ui-color-c0f7811e93,#1a1a1a)] px-3 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-violet-400/50" data-ui-placeholder="copy-acfd76204072"
                  />
                  <div className="mt-2 flex justify-end gap-2">
                    <button type="button" onClick={() => setShowBriefEditor(false)} className="rounded-full px-3 py-2 text-xs text-zinc-400 hover:text-white" data-ui-copy="copy-0a3d521dc4b1">Close</button>
                    <button type="button" disabled={!brandBrief.trim()} onClick={() => { setInput((current) => [current, `Brand brief: ${brandBrief.trim()}`].filter(Boolean).join('\n\n')); setShowBriefEditor(false); }} className="rounded-full bg-[var(--workspace-primary,#f4e8be)] px-3 py-2 text-xs font-semibold text-zinc-950 disabled:opacity-40" data-ui-copy="copy-9806ba7b0fa0">Add brief to prompt</button>
                  </div>
                </div>
              )}

              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  if (!file.type.startsWith('image/')) {
                    setAttachmentError('Choose an image file to attach.');
                    event.target.value = '';
                    return;
                  }
                  if (file.size > 8 * 1024 * 1024) {
                    setAttachmentError('Choose an image smaller than 8 MB.');
                    event.target.value = '';
                    return;
                  }
                  setAttachmentError('');
                  const reader = new FileReader();
                  reader.onload = () => setReferenceImage({ name: file.name, url: String(reader.result) });
                  reader.readAsDataURL(file);
                  event.target.value = '';
                }}
              />

              {attachmentError && <p role="alert" className="mx-auto text-xs text-rose-300">{attachmentError}</p>}

              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" onClick={() => setShowBriefEditor((open) => !open)} className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.09] bg-white/[0.035] px-3 py-2 text-[11px] text-zinc-300 hover:border-violet-400/30 hover:bg-violet-500/10 hover:text-white"><FileText size={13} /><span data-ui-copy="copy-a88b28330298">Add brief</span></button>
                <button type="button" onClick={() => imageInputRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.09] bg-white/[0.035] px-3 py-2 text-[11px] text-zinc-300 hover:border-violet-400/30 hover:bg-violet-500/10 hover:text-white"><ImageIcon size={13} /><span data-ui-copy="copy-77d94dc09cd6">Upload image</span></button>
                <button type="button" disabled={isGenerating} onClick={() => handleSendMessage(`Analyze ${referenceImage ? `the attached reference image (${referenceImage.name})` : 'the current brand direction'} and provide insights, opportunities, and recommendations.`)} className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.09] bg-white/[0.035] px-3 py-2 text-[11px] text-zinc-300 hover:border-violet-400/30 hover:bg-violet-500/10 hover:text-white disabled:opacity-50"><Brain size={13} /><span data-ui-copy="copy-91936ee977e0">Analyze</span></button>
                <button type="button" disabled={isGenerating} onClick={() => handleSendMessage('Prepare a monthly performance report with campaign summary, content metrics, key insights, and next-month recommendations.')} className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.09] bg-white/[0.035] px-3 py-2 text-[11px] text-zinc-300 hover:border-violet-400/30 hover:bg-violet-500/10 hover:text-white disabled:opacity-50"><FileText size={13} /><span data-ui-copy="copy-b867e2995770">Monthly report</span></button>
              </div>

              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {PRESET_SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion.label}
                    type="button"
                    onClick={() => handleSendMessage(suggestion.prompt)}
                    disabled={isGenerating}
                    className="rounded-full border border-white/[0.09] bg-white/[0.035] px-3 py-2 text-[11px] sm:text-xs text-zinc-300 transition-colors hover:border-violet-400/30 hover:bg-violet-500/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {suggestion.label}
                  </button>
                ))}
              </div>
            </div>

            </section>

            {/* Generated Art Showcase (if any artwork was generated in this session) */}
            {lastCreatedArt && (
              <div className="w-full pt-6 space-y-3 text-left">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles size={14} className="text-[var(--ui-color-13969980f5,#c2c2c2)]" /><span data-ui-copy="copy-e1fc8786ae4c">Latest Generated 4K Asset
                  </span></span>
                  <button
                    onClick={() => setViewMode('stream')}
                    className="text-xs text-[var(--ui-color-13969980f5,#c2c2c2)] hover:underline"
                   data-ui-copy="copy-6fac90040671">
                    View Generation History →
                  </button>
                </div>

                <div className="rounded-3xl overflow-hidden border border-white/10 bg-[var(--ui-color-544dcf9a77,#151515)] relative group shadow-2xl">
                  <img
                    src={lastCreatedArt}
                    alt="Synthesized 4K Digital Art"
                    className="w-full h-56 sm:h-64 object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-4 flex items-end justify-between">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-white/70 uppercase" data-ui-copy="copy-5774844d5d62">
                        VIOLA GENERATIVE ENGINE
                      </span>
                      <p className="text-xs font-bold text-white" data-ui-copy="copy-d7299a3ba1b6">
                        4K Iridescent Digital Art Master
                      </p>
                    </div>

                    <a
                      href={lastCreatedArt}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-white text-zinc-950 font-bold text-xs shadow-md hover:bg-zinc-200 transition-colors"
                     data-ui-copy="copy-914ed63868f2">
                      Download
                    </a>
                  </div>
                </div>
              </div>
            )}

          </div>

        ) : (

          /* ========================================================================= */
          /* CHAT STREAM & CONSULTANT HISTORY */
          /* ========================================================================= */
          <div className="max-w-3xl lg:max-w-4xl mx-auto px-4 sm:px-6 pt-4 space-y-4">
            
            {/* Header Mini Orb Banner */}
            <div className="p-4 rounded-3xl bg-[var(--ui-color-5da0e12c65,#191919)] border border-white/10 flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl overflow-hidden bg-black/40 shrink-0 flex items-center justify-center border border-[var(--ui-color-38078b1381,#8a8a8a)]/30">
                <DigitalArtOrb isGenerating={isGenerating} size={56} />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-bold text-white" data-ui-copy="copy-bb80b7c34ed8">Viola Intelligence Studio</h3>
                <p className="text-xs text-zinc-400"><span data-ui-copy="copy-f465bc82f9ad">Model: </span>{selectedModel} {isThinkActive ? <span data-ui-copy="copy-deae31df7cdd">{"• Deep Think Mode"}</span> : ''}
                </p>
              </div>
              <button type="button" onClick={() => setViewMode('studio')} className="shrink-0 rounded-full border border-white/10 px-3 py-2 text-xs text-zinc-300 transition-colors hover:bg-white/10 hover:text-white" data-ui-copy="copy-591b3a35de6d">
                New creation
              </button>
            </div>

            {/* Prompt and generated output history */}
            <div className="space-y-4 pt-2">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-3 items-start ${
                    msg.sender === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {msg.sender === 'viola' && (
                    <div className="w-8 h-8 rounded-full bg-[var(--ui-color-44fdab9307,#242424)] border border-[var(--ui-color-38078b1381,#8a8a8a)]/40 flex items-center justify-center text-[var(--ui-color-13969980f5,#c2c2c2)] shrink-0 mt-0.5">
                      <Bot size={16} />
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] rounded-3xl p-4 text-xs sm:text-[13px] leading-relaxed shadow-lg relative ${
                      msg.sender === 'user'
                        ? 'bg-[var(--ui-color-38078b1381,#8a8a8a)] text-white rounded-br-xs'
                        : 'bg-[var(--ui-color-f8638fd0e7,#181818)] border border-white/10 text-zinc-200 rounded-bl-xs'
                    }`}
                  >
                    {/* Generated Art Card inside the message */}
                    {msg.generatedArtUrl && (
                      <div className="mb-3 rounded-2xl overflow-hidden border border-white/10 shadow-md">
                        <img
                          src={msg.generatedArtUrl}
                          alt="Generated Digital Art"
                          className="w-full h-44 object-cover"
                        />
                      </div>
                    )}

                    <div className="whitespace-pre-wrap">{msg.text}</div>
                    
                    <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400 mt-2.5 pt-1 border-t border-white/5">
                      <span>{msg.time}</span>
                      {msg.sender === 'viola' && (
                        <button
                          onClick={() => handleCopyText(msg.text)}
                          className="hover:text-white flex items-center gap-1 cursor-pointer"
                        >
                          {copiedText ? <Check size={11} /> : <Copy size={11} />}
                          <span>{copiedText ? <span data-ui-copy="copy-97ad36600ae3">{"Copied"}</span> : <span data-ui-copy="copy-4173a917ef08">{"Copy"}</span>}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              {isGenerating && (
                <div className="flex gap-3 items-start animate-in fade-in">
                  <div className="w-8 h-8 rounded-full bg-[var(--ui-color-44fdab9307,#242424)] border border-[var(--ui-color-38078b1381,#8a8a8a)]/40 flex items-center justify-center text-[var(--ui-color-13969980f5,#c2c2c2)] shrink-0">
                    <Bot size={16} />
                  </div>
                  <div className="bg-[var(--ui-color-f8638fd0e7,#181818)] border border-white/10 rounded-2xl p-3.5 flex items-center gap-2 shadow-md">
                    <span className="w-2 h-2 rounded-full bg-[var(--ui-color-13969980f5,#c2c2c2)] animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-2 h-2 rounded-full bg-[var(--ui-color-13969980f5,#c2c2c2)] animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-2 h-2 rounded-full bg-[var(--ui-color-13969980f5,#c2c2c2)] animate-bounce" style={{ animationDelay: '300ms' }} />
                    <span className="text-xs text-zinc-400 ml-1">{generationStep}</span>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Generation Prompt Input */}
            <div className="pt-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage();
                }}
                className="w-full rounded-full bg-[var(--ui-color-a8f261636e,#1b1b1b)] border border-white/10 px-3 py-1.5 flex items-center shadow-xl"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask anything..."
                  className="flex-1 bg-transparent border-none text-xs text-white placeholder-zinc-400 px-3 py-2 focus:outline-none" data-ui-placeholder="copy-be76a7b90aa4"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || isGenerating}
                  className="w-8 h-8 rounded-full bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 font-bold flex items-center justify-center disabled:opacity-40 transition-colors shadow-sm cursor-pointer"
                >
                  <Send size={14} />
                </button>
              </form>
            </div>

          </div>
        )}
      </div>

    </div>
  );
};
