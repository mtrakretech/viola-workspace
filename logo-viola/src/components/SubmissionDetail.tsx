/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import { Download, Printer, ArrowLeft, Calendar, User, Phone, Mail, Globe, Sparkles, X } from 'lucide-react';
import { SubmittedBrief, UploadedFile } from '../types';
import { baghdadDateTime } from '../time';

interface SubmissionDetailProps {
  submission: SubmittedBrief;
  onBack: () => void;
}

export const SubmissionDetail: React.FC<SubmissionDetailProps> = ({
  submission,
  onBack,
}) => {
  const { data, submittedAt } = submission;
  const [preview, setPreview] = useState<UploadedFile | null>(null);
  const previewDialog = useRef<HTMLDialogElement>(null);

  const openPreview = (file: UploadedFile) => {
    setPreview(file);
    previewDialog.current?.showModal();
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportJSON = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(submission, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `viola-logo-brief-${data.brandNameEnglish.toLowerCase().replace(/\s+/g, '-')}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const DetailRow: React.FC<{ label: string; value: string | undefined | null }> = ({ label, value }) => {
    if (!value || value.trim() === '') {
      return (
        <div className="py-2 border-b border-stone-100 flex flex-col md:flex-row md:justify-between">
          <span className="text-xs font-semibold text-stone-400 uppercase tracking-wider">{label}</span>
          <span className="text-sm italic text-stone-400">Not provided</span>
        </div>
      );
    }
    return (
      <div className="py-3 border-b border-stone-100 flex flex-col md:flex-row md:items-start md:gap-4">
        <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider md:w-1/4 pt-0.5">{label}</span>
        <span className="text-sm text-stone-800 md:w-3/4 whitespace-pre-wrap">{value}</span>
      </div>
    );
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-fade-in print:p-0">
      <dialog ref={previewDialog} aria-label={preview?.name || 'Image preview'} onClose={() => setPreview(null)} onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }} className="w-[min(96vw,1100px)] max-h-[95vh] rounded-2xl border-0 bg-white p-4 shadow-2xl backdrop:bg-black/80 print:hidden">
        <div className="flex items-center justify-between gap-4 pb-3">
          <span className="truncate text-sm font-medium text-stone-700">{preview?.name}</span>
          <button type="button" onClick={() => previewDialog.current?.close()} aria-label="Close image preview" className="rounded-full p-2 text-stone-600 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-900"><X className="h-5 w-5" /></button>
        </div>
        {preview && <img src={preview.dataUrl} alt={preview.name} className="mx-auto max-h-[calc(95vh-6rem)] max-w-full object-contain" />}
      </dialog>
      {/* Action buttons (hidden in print) */}
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <button
          onClick={onBack}
          className="flex items-center gap-2 px-4 py-2 text-stone-600 hover:text-stone-900 bg-white/60 hover:bg-white border border-stone-200 rounded-lg transition-all text-sm font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Submissions
        </button>

        <div className="flex gap-2">
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 px-4 py-2 bg-white hover:bg-stone-50 text-stone-700 border border-stone-200 rounded-lg transition-all text-sm font-medium"
          >
            <Printer className="w-4 h-4" />
            Print / PDF
          </button>
          <button
            onClick={handleExportJSON}
            className="flex items-center gap-2 px-4 py-2 bg-viola-gold hover:bg-viola-gold-dark text-viola-charcoal border border-viola-gold-dark/40 rounded-lg transition-all text-sm font-semibold shadow-sm"
          >
            <Download className="w-4 h-4" />
            Export Brief (JSON)
          </button>
        </div>
      </div>

      {/* Brand Identity Questionnaire Header */}
      <div className="bg-white rounded-2xl border border-viola-gold/50 shadow-md p-8 relative overflow-hidden print:border-none print:shadow-none print:p-0">
        <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-viola-gold/25 to-transparent rounded-full -mr-10 -mt-10 pointer-events-none" />

        <div className="flex flex-col md:flex-row md:justify-between md:items-start gap-4">
          <div>
            <span className="text-xs font-semibold tracking-widest text-viola-gold-dark uppercase block mb-1">
              Viola Agency Briefing Dossier
            </span>
            <h1 className="text-3xl md:text-4xl font-serif text-stone-900 font-semibold tracking-tight">
              {data.brandNameEnglish || 'Untitled Brand'}
            </h1>
            <p className="text-sm text-stone-500 mt-2 flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              Submitted on {baghdadDateTime(submittedAt)} (Baghdad)
            </p>
          </div>

          <div className="text-left md:text-right">
            <div className="font-serif text-lg font-bold text-stone-900 tracking-tight">Viola Agency</div>
            <p className="text-xs text-stone-500 italic mt-0.5">Marketing • Branding • Design • Technology</p>
          </div>
        </div>

        <hr className="my-6 border-stone-100" />

        {/* Section 1: Business Information */}
        <div className="space-y-4 print:break-inside-avoid">
          <h2 className="text-lg font-serif font-bold text-stone-900 flex items-center gap-2 pb-1 border-b-2 border-viola-gold/60">
            <span className="w-2 h-2 rounded-full bg-viola-gold-dark" />
            1. Business Information
          </h2>
          <div className="divide-y divide-stone-100">
            <DetailRow label="Brand Name (EN)" value={data.brandNameEnglish} />
            <DetailRow label="Brand Name (KU)" value={data.brandNameKurdish} />
            <DetailRow label="Brand Name (AR)" value={data.brandNameArabic} />
            <div className="py-3 border-b border-stone-100 flex flex-col md:flex-row md:items-start md:gap-4">
              <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider md:w-1/4 pt-0.5">Languages</span>
              <div className="md:w-3/4 flex flex-wrap gap-1.5">
                {data.languages.length > 0 ? (
                  data.languages.map((lang) => (
                    <span key={lang} className="px-2.5 py-1 bg-viola-gold-light border border-viola-gold/40 text-xs font-semibold rounded-full text-stone-700">
                      {lang}
                    </span>
                  ))
                ) : (
                  <span className="text-sm italic text-stone-400">None selected</span>
                )}
              </div>
            </div>
            <DetailRow label="Industry" value={data.industry} />
            <DetailRow label="About Business" value={data.aboutBusiness} />
            <DetailRow label="Unique Selling Point" value={data.uniqueProposition} />
          </div>
        </div>

        {/* Section 2: Brand Personality */}
        <div className="space-y-4 mt-8 print:break-inside-avoid">
          <h2 className="text-lg font-serif font-bold text-stone-900 flex items-center gap-2 pb-1 border-b-2 border-viola-gold/60">
            <span className="w-2 h-2 rounded-full bg-viola-gold-dark" />
            2. Brand Personality
          </h2>
          <div className="divide-y divide-stone-100">
            <div className="py-3 border-b border-stone-100 flex flex-col md:flex-row md:items-start md:gap-4">
              <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider md:w-1/4 pt-0.5">Personality Traits</span>
              <div className="md:w-3/4 flex flex-wrap gap-1.5">
                {data.personalityTraits.length > 0 ? (
                  data.personalityTraits.map((trait) => (
                    <span key={trait} className="px-2.5 py-1 bg-amber-50 border border-viola-gold/40 text-xs font-semibold rounded-full text-stone-700">
                      {trait}
                    </span>
                  ))
                ) : (
                  <span className="text-sm italic text-stone-400">None selected</span>
                )}
                {data.otherPersonality && (
                  <span className="px-2.5 py-1 bg-stone-100 border border-stone-200 text-xs font-semibold rounded-full text-stone-600">
                    Other: {data.otherPersonality}
                  </span>
                )}
              </div>
            </div>
            <DetailRow label="Core Keywords" value={data.keywords} />
          </div>
        </div>

        {/* Section 3: Target Audience */}
        <div className="space-y-4 mt-8 print:break-inside-avoid">
          <h2 className="text-lg font-serif font-bold text-stone-900 flex items-center gap-2 pb-1 border-b-2 border-viola-gold/60">
            <span className="w-2 h-2 rounded-full bg-viola-gold-dark" />
            3. Target Audience
          </h2>
          <div className="divide-y divide-stone-100">
            <DetailRow label="Age Group" value={data.audienceAge} />
            <DetailRow label="Gender" value={data.audienceGender} />
            <DetailRow label="Location" value={data.audienceLocation} />
            <DetailRow label="Profession" value={data.audienceProfession} />
            <DetailRow label="Income Level" value={data.audienceIncome} />
            <DetailRow label="Other Audience info" value={data.audienceOther} />
            <DetailRow label="Business Focus (B2B/B2C)" value={data.businessType} />
          </div>
        </div>

        {/* Section 4 & 5: Logo Preferences & Concept */}
        <div className="space-y-4 mt-8 print:break-inside-avoid">
          <h2 className="text-lg font-serif font-bold text-stone-900 flex items-center gap-2 pb-1 border-b-2 border-viola-gold/60">
            <span className="w-2 h-2 rounded-full bg-viola-gold-dark" />
            4. Logo Preferences & Concept
          </h2>
          <div className="divide-y divide-stone-100">
            <DetailRow label="Preferred Logo Type" value={data.logoType} />
            <div className="py-3 border-b border-stone-100 flex flex-col md:flex-row md:items-start md:gap-4">
              <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider md:w-1/4 pt-0.5">Visual Style</span>
              <div className="md:w-3/4 flex flex-wrap gap-1.5">
                {data.logoStyle.length > 0 ? (
                  data.logoStyle.map((style) => (
                    <span key={style} className="px-2.5 py-1 bg-stone-50 border border-stone-200 text-xs font-semibold rounded-full text-stone-700">
                      {style}
                    </span>
                  ))
                ) : (
                  <span className="text-sm italic text-stone-400">None selected</span>
                )}
              </div>
            </div>
            <DetailRow label="Logo Elements" value={data.logoInclusion} />
            <DetailRow label="Logo Idea Description" value={data.logoIdea} />
            <div className="py-3 border-b border-stone-100 flex flex-col md:flex-row md:items-start md:gap-4">
              <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider md:w-1/4 pt-0.5">Symbols to Include</span>
              <div className="md:w-3/4 flex flex-wrap gap-1.5">
                {data.symbolsIncluded.length > 0 ? (
                  data.symbolsIncluded.map((sym) => (
                    <span key={sym} className="px-2.5 py-1 bg-viola-gold-light border border-viola-gold/40 text-xs font-semibold rounded-full text-stone-700">
                      {sym}
                    </span>
                  ))
                ) : (
                  <span className="text-sm italic text-stone-400">None selected</span>
                )}
                {data.customSymbols && (
                  <span className="text-sm text-stone-700 font-medium">Other: {data.customSymbols}</span>
                )}
              </div>
            </div>
            <DetailRow label="Symbols to Avoid" value={data.symbolsAvoided} />
          </div>
        </div>

        {/* Section 6: Colors */}
        <div className="space-y-4 mt-8 print:break-inside-avoid">
          <h2 className="text-lg font-serif font-bold text-stone-900 flex items-center gap-2 pb-1 border-b-2 border-viola-gold/60">
            <span className="w-2 h-2 rounded-full bg-viola-gold-dark" />
            5. Colors & Emotional Vibe
          </h2>
          <div className="divide-y divide-stone-100">
            <DetailRow label="Preferred Colors (HEX)" value={data.preferredColors} />
            <DetailRow label="Colors to Avoid" value={data.avoidedColors} />
            <div className="py-3 border-b border-stone-100 flex flex-col md:flex-row md:items-start md:gap-4">
              <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider md:w-1/4 pt-0.5">Brand Feeling</span>
              <div className="md:w-3/4 flex flex-wrap gap-1.5">
                {data.colorFeelings.length > 0 ? (
                  data.colorFeelings.map((feeling) => (
                    <span key={feeling} className="px-2.5 py-1 bg-viola-gold-light border border-viola-gold/40 text-xs font-semibold rounded-full text-stone-700">
                      {feeling}
                    </span>
                  ))
                ) : (
                  <span className="text-sm italic text-stone-400">None selected</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Section 7: Inspiration Logos & Brands */}
        <div className="space-y-4 mt-8 print:break-inside-avoid">
          <h2 className="text-lg font-serif font-bold text-stone-900 flex items-center gap-2 pb-1 border-b-2 border-viola-gold/60">
            <span className="w-2 h-2 rounded-full bg-viola-gold-dark" />
            6. Inspiration & Uploaded References
          </h2>
          <div className="divide-y divide-stone-100">
            <div className="py-4 flex flex-col gap-3">
              <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">Uploaded Reference Logos</span>
              {data.uploadedLogos && data.uploadedLogos.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 mt-2 print:grid-cols-4">
                  {data.uploadedLogos.map((file) => (
                    <div key={file.id} className="border border-stone-100 rounded-xl p-2 bg-stone-50/50 flex flex-col items-center">
                      <button type="button" onClick={() => openPreview(file)} aria-label={`Preview ${file.name}`} className="aspect-square w-full rounded-lg overflow-hidden bg-white border border-stone-100 flex items-center justify-center p-1 cursor-zoom-in focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-900 print:hidden">
                        <img src={file.dataUrl} alt="" className="object-contain w-full h-full" referrerPolicy="no-referrer" />
                      </button>
                      <div className="hidden print:flex aspect-square w-full rounded-lg overflow-hidden bg-white border border-stone-100 items-center justify-center p-1">
                        <img src={file.dataUrl} alt={file.name} className="object-contain w-full h-full" />
                      </div>
                      <span className="text-[10px] text-stone-500 mt-1.5 truncate w-full text-center">{file.name}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm italic text-stone-400">No images uploaded.</p>
              )}
            </div>
            <div className="py-3 border-b border-stone-100 flex flex-col md:flex-row md:items-start md:gap-4">
              <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider md:w-1/4 pt-0.5">What is Liked</span>
              <div className="md:w-3/4 flex flex-wrap gap-1.5">
                {data.logoLikes.length > 0 ? (
                  data.logoLikes.map((like) => (
                    <span key={like} className="px-2.5 py-1 bg-stone-50 border border-stone-200 text-xs font-semibold rounded-full text-stone-700">
                      {like}
                    </span>
                  ))
                ) : (
                  <span className="text-sm italic text-stone-400">None selected</span>
                )}
                {data.customLogoLikes && (
                  <span className="text-sm text-stone-700 font-medium">Other: {data.customLogoLikes}</span>
                )}
              </div>
            </div>
            <DetailRow label="Inspirational Brands" value={data.inspiringBrands} />
          </div>
        </div>

        {/* Section 8 & 9: Competitors & Logo Usage */}
        <div className="space-y-4 mt-8 print:break-inside-avoid">
          <h2 className="text-lg font-serif font-bold text-stone-900 flex items-center gap-2 pb-1 border-b-2 border-viola-gold/60">
            <span className="w-2 h-2 rounded-full bg-viola-gold-dark" />
            7. Market Space & Applications
          </h2>
          <div className="divide-y divide-stone-100">
            <DetailRow label="Main Competitors" value={data.competitorNames} />
            <DetailRow label="Competitor Web links" value={data.competitorLinks} />
            <DetailRow label="Competitor Pros & Cons" value={data.competitorLikesDislikes} />
            <div className="py-3 border-b border-stone-100 flex flex-col md:flex-row md:items-start md:gap-4">
              <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider md:w-1/4 pt-0.5">Logo Placement</span>
              <div className="md:w-3/4 flex flex-wrap gap-1.5">
                {data.usagePlacements.length > 0 ? (
                  data.usagePlacements.map((place) => (
                    <span key={place} className="px-2.5 py-1 bg-viola-gold-light border border-viola-gold/40 text-xs font-semibold rounded-full text-stone-700">
                      {place}
                    </span>
                  ))
                ) : (
                  <span className="text-sm italic text-stone-400">None selected</span>
                )}
                {data.otherUsage && (
                  <span className="px-2.5 py-1 bg-stone-100 text-xs font-semibold rounded-full text-stone-600">
                    Other: {data.otherUsage}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Section 10 & 11: Slogan & Additional */}
        <div className="space-y-4 mt-8 print:break-inside-avoid">
          <h2 className="text-lg font-serif font-bold text-stone-900 flex items-center gap-2 pb-1 border-b-2 border-viola-gold/60">
            <span className="w-2 h-2 rounded-full bg-viola-gold-dark" />
            8. Slogan & Additional Notes
          </h2>
          <div className="divide-y divide-stone-100">
            <DetailRow label="Brand Slogan / Tagline" value={data.slogan} />
            <DetailRow label="Special Requests / Instructions" value={data.additionalInfo} />
          </div>
        </div>

        {/* Section 12: Contact Details */}
        <div className="space-y-4 mt-8 print:break-inside-avoid">
          <h2 className="text-lg font-serif font-bold text-stone-900 flex items-center gap-2 pb-1 border-b-2 border-viola-gold/60">
            <span className="w-2 h-2 rounded-full bg-viola-gold-dark" />
            9. Client Contact Information
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3 bg-viola-gold-light/40 border border-viola-gold/30 rounded-xl p-4">
            <div className="flex items-center gap-3">
              <User className="w-5 h-5 text-viola-gold-dark" />
              <div>
                <span className="text-xs text-stone-500 block uppercase font-semibold">Contact Person</span>
                <span className="text-sm font-semibold text-stone-800">{data.fullName || 'Not provided'}</span>
              </div>
            </div>

            {data.companyName && (
              <div className="flex items-center gap-3">
                <Globe className="w-5 h-5 text-viola-gold-dark" />
                <div>
                  <span className="text-xs text-stone-500 block uppercase font-semibold">Company Name</span>
                  <span className="text-sm font-semibold text-stone-800">{data.companyName}</span>
                </div>
              </div>
            )}

            <div className="flex items-center gap-3">
              <Phone className="w-5 h-5 text-viola-gold-dark" />
              <div>
                <span className="text-xs text-stone-500 block uppercase font-semibold">Phone / WhatsApp</span>
                <span className="text-sm font-semibold text-stone-800">{data.phoneWhatsApp || 'Not provided'}</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Mail className="w-5 h-5 text-viola-gold-dark" />
              <div>
                <span className="text-xs text-stone-500 block uppercase font-semibold">Email Address</span>
                <span className="text-sm font-semibold text-stone-800">{data.email || 'Not provided'}</span>
              </div>
            </div>

            {data.preferredContact && (
              <div className="flex items-center gap-3 md:col-span-2 border-t border-viola-gold/20 pt-2 mt-1">
                <Sparkles className="w-4 h-4 text-viola-gold-dark" />
                <span className="text-xs text-stone-600 font-semibold">
                  Preferred Contact Method: <span className="text-stone-800 underline decoration-viola-gold-dark">{data.preferredContact}</span>
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="mt-12 text-center text-xs text-stone-400 italic">
          Thank you for trusting Viola Agency to design your logo. We will be in touch shortly.
        </div>
      </div>
    </div>
  );
};
