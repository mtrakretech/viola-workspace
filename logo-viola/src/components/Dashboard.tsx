import { SatisfyingDeleteModal } from '../../../src/components/common/SatisfyingDeleteModal';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Search, FolderKanban, Clock, ExternalLink, Trash2, Filter } from 'lucide-react';
import { SubmittedBrief } from '../types';
import { GlassCard } from './GlassCard';
import { baghdadDateTime } from '../time';

interface DashboardProps {
  submissions: SubmittedBrief[];
  onSelect: (submission: SubmittedBrief) => void;
  readOnly?: boolean;
  onDelete: (id: string) => Promise<void>;
}

export const Dashboard: React.FC<DashboardProps> = ({
  submissions,
  onSelect,
  onDelete,
  readOnly = false,
}) => {
  const [deleteTarget, setDeleteTarget] = useState<SubmittedBrief | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [industryFilter, setIndustryFilter] = useState('All');

  // Find unique industries for filtering
  const industries = ['All', ...Array.from(new Set(submissions.map((s) => s.data.industry).filter(Boolean)))];

  const filteredSubmissions = submissions.filter((sub) => {
    const nameMatch = (sub.data.brandNameEnglish || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                      (sub.data.fullName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                      (sub.data.companyName || '').toLowerCase().includes(searchTerm.toLowerCase());

    const industryMatch = industryFilter === 'All' || sub.data.industry === industryFilter;

    return nameMatch && industryMatch;
  });

  const getRelativeTime = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      return `${diffDays}d ago`;
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="brief-inbox space-y-6 max-w-5xl mx-auto animate-fade-in">
      <SatisfyingDeleteModal isOpen={deleteTarget !== null} title="Delete brief?" itemName={deleteTarget?.data.brandNameEnglish || deleteTarget?.data.companyName} description="This brief will be permanently deleted. This cannot be undone." onClose={() => setDeleteTarget(null)} onConfirmDelete={() => deleteTarget ? onDelete(deleteTarget.id) : Promise.reject(new Error('Select a brief to delete.'))} />
      {/* Dashboard Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-serif text-stone-900 font-bold tracking-tight" data-ui-copy="copy-d31adaff1dfb">Logo briefs</h1>
          <p className="text-stone-500 text-sm mt-1" data-ui-copy="copy-e1499847d68b">All your client briefs, in one place.</p>
        </div>

      </div>

      {/* Submissions Stats & Search Bar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Stats Column */}
        <div className="md:col-span-4 grid grid-cols-2 gap-4">
          <GlassCard className="!p-5 flex flex-col justify-between">
            <span className="text-stone-400 text-[10px] font-bold tracking-wider uppercase" data-ui-copy="copy-59e7ff45360f">All briefs</span>
            <div>
              <span className="text-4xl font-serif font-bold text-stone-900">{submissions.length}</span>
              <span className="text-xs text-stone-500 block mt-1" data-ui-copy="copy-3d72447b39e2">client submissions</span>
            </div>
          </GlassCard>

          <GlassCard className="!p-5 flex flex-col justify-between">
            <span className="text-stone-400 text-[10px] font-bold tracking-wider uppercase" data-ui-copy="copy-0a58fd7d2819">With references</span>
            <div>
              <span className="text-4xl font-serif font-bold text-stone-900">
                {submissions.filter((s) => s.data.uploadedLogos && s.data.uploadedLogos.length > 0).length}
              </span>
              <span className="text-xs text-stone-500 block mt-1" data-ui-copy="copy-503b47ec0732">with logo examples</span>
            </div>
          </GlassCard>
        </div>

        {/* Filters and Search */}
        <GlassCard className="md:col-span-8 !p-5 flex flex-col sm:flex-row gap-4 justify-between items-center">
          <div className="relative w-full sm:w-2/3">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 w-4.5 h-4.5" />
            <input
              type="text"
              aria-label="Search briefs"
              placeholder="Search briefs..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-viola-gold/50 bg-white/50 text-sm focus:bg-white focus:outline-none focus:border-viola-gold-dark" data-ui-placeholder="copy-081c502fc644"
            />
          </div>

          <div className="relative w-full sm:w-1/3 flex items-center gap-2">
            <Filter className="w-4.5 h-4.5 text-stone-400 shrink-0" />
            <select
              aria-label="Filter by industry"
              value={industryFilter}
              onChange={(e) => setIndustryFilter(e.target.value)}
              className="w-full py-2.5 px-3 rounded-xl border border-viola-gold/50 bg-white/50 text-sm focus:outline-none focus:border-viola-gold-dark"
            >
              {industries.map((ind) => (
                <option key={ind} value={ind}>
                  {ind}
                </option>
              ))}
            </select>
          </div>
        </GlassCard>
      </div>

      {/* Submissions Inbox List */}
      {filteredSubmissions.length > 0 ? (
        <div className="grid grid-cols-1 gap-4">
          {filteredSubmissions.map((sub) => (
            <GlassCard
              key={sub.id}
              hoverEffect
              className="!p-5 relative group border hover:border-viola-gold-dark/60 bg-white/45 cursor-pointer"
              id={`brief-card-${sub.id}`}
            >
              <div
                onClick={() => onSelect(sub)}
                className="flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                {/* Brand & Client Identity */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <span className="px-2.5 py-0.5 bg-viola-gold text-[10px] uppercase font-bold tracking-wider rounded-full text-stone-700">
                      {sub.data.industry || <span data-ui-copy="copy-81c0180b65a1">{"General"}</span>}
                    </span>
                    {sub.data.languages.length > 0 && (
                      <span className="text-[11px] text-stone-500 font-medium">
                        • {sub.data.languages.join(' + ')}
                      </span>
                    )}
                  </div>
                  <h3 className="text-xl font-serif font-bold text-stone-900 group-hover:text-viola-dark transition-colors truncate">
                    {sub.data.brandNameEnglish}
                  </h3>
                  <div className="mt-1 flex items-center gap-4 text-stone-500 text-xs flex-wrap">
                    <span className="flex items-center gap-1" title={`${baghdadDateTime(sub.submittedAt)} Baghdad`}>
                      <Clock className="w-3.5 h-3.5 text-stone-400" />
                      {getRelativeTime(sub.submittedAt)}
                    </span>
                    <span><span data-ui-copy="copy-a6ba23aea3f9">Client: </span><strong className="text-stone-700 font-medium">{sub.data.fullName}</strong></span>
                    {sub.data.companyName && (
                      <span className="truncate max-w-[200px]"><span data-ui-copy="copy-a710da4c0a3d">Company: </span>{sub.data.companyName}</span>
                    )}
                  </div>
                </div>

                {/* Right actions: Previews, symbols count, deletion */}
                <div className="flex items-center gap-4 shrink-0 self-end md:self-center">
                  <div className="flex -space-x-2 overflow-hidden mr-2">
                    {sub.data.uploadedLogos?.slice(0, 3).map((file) => (
                      <div
                        key={file.id}
                        className="inline-block h-8 w-8 rounded-full ring-2 ring-white overflow-hidden bg-stone-50 border border-stone-100"
                      >
                        <img
                          src={file.dataUrl}
                          alt="logo example"
                          className="h-full w-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    ))}
                    {(sub.data.uploadedLogos?.length || 0) > 3 && (
                      <div className="inline-block h-8 w-8 rounded-full ring-2 ring-white bg-viola-gold-light border border-viola-gold/50 flex items-center justify-center text-[10px] font-bold text-stone-600">
                        +{sub.data.uploadedLogos.length - 3}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelect(sub);
                      }}
                      className="p-2 bg-viola-gold-light hover:bg-viola-gold text-stone-700 hover:text-stone-900 border border-viola-gold/30 rounded-lg transition-colors text-xs font-semibold flex items-center gap-1.5"
                    ><span data-ui-copy="copy-147b395ad6c3">View brief
                      </span><ExternalLink className="w-3.5 h-3.5" />
                    </button>

                    {!readOnly && <button
                      type="button"
                      onClick={async (e) => {
                        e.stopPropagation();
                        setDeleteTarget(sub);
                      }}
                      className="p-2 hover:bg-red-50 text-stone-400 hover:text-red-500 rounded-lg transition-colors"
                      title="Delete brief" data-ui-title="copy-efef43fbf280"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>}
                  </div>
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      ) : (
        <GlassCard className="py-16 text-center border-dashed bg-white/20">
          <FolderKanban className="w-12 h-12 text-stone-400 mx-auto mb-4 stroke-[1.2]" />
          <h3 className="text-lg font-serif font-semibold text-stone-800" data-ui-copy="copy-f6f7df0bd68d">No briefs found</h3>
          <p className="text-stone-500 text-sm mt-1 max-w-sm mx-auto">
            {searchTerm || industryFilter !== 'All'
              ? <span data-ui-copy="copy-cb20dab3ede2">{"Try a different search or filter."}</span>
              : <span data-ui-copy="copy-f9e281db7e11">{"Client submissions will appear here."}</span>}
          </p>
          {(searchTerm || industryFilter !== 'All') && (
            <button
              onClick={() => {
                setSearchTerm('');
                setIndustryFilter('All');
              }}
              className="mt-4 text-xs font-semibold text-viola-charcoal underline decoration-viola-gold-dark"
             data-ui-copy="copy-bd242c9413a7">
              Clear filters
            </button>
          )}
        </GlassCard>
      )}
    </div>
  );
};
