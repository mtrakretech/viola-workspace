'use client';

import { useState, useEffect } from 'react';
import {
  BarChart3,
  Coins,
  Cpu,
  Users,
  Download,
  RefreshCw,
  TrendingUp,
  Activity,
  Terminal,
  Loader2,
} from 'lucide-react';

interface UsageSummary {
  totalRequests: number;
  totalPromptTokens: number;
  totalCompletionTokens: number;
  totalTokens: number;
  totalCost: number;
}

interface UserUsage {
  userId: string;
  user: { displayName: string; email: string };
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  costEstimate: number;
  requestCount: number;
}

interface ModelUsage {
  modelId: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  costEstimate: number;
  requestCount: number;
}

interface RecentEvent {
  id: string;
  modelId: string;
  promptTokens: number;
  completionTokens: number;
  costEstimate: number | null;
  createdAt: string;
  user: { displayName: string; email: string };
}

export default function AdminUsagePage() {
  const [summary, setSummary] = useState<UsageSummary | null>(null);
  const [byUser, setByUser] = useState<UserUsage[]>([]);
  const [byModel, setByModel] = useState<ModelUsage[]>([]);
  const [recentEvents, setRecentEvents] = useState<RecentEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState(30);

  const fetchUsage = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/usage?days=${days}`);
      if (res.ok) {
        const data = await res.json();
        setSummary(data.summary);
        setByUser(data.byUser || []);
        setByModel(data.byModel || []);
        setRecentEvents(data.recentEvents || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsage();
  }, [days]);

  const handleExportCsv = () => {
    window.open(`/api/admin/usage/export?days=${days}`, '_blank');
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[var(--ui-color-99caaa3535,#07060a)] font-mono">
      {/* Header */}
      <header className="h-12 border-b border-white/10 px-4 flex items-center justify-between bg-[var(--ui-color-dfb660dae9,#0b0a12)] flex-shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-viola-400" />
          <span className="font-bold text-xs text-white uppercase tracking-wider">
            TOKEN USAGE METRICS &amp; COST ACCOUNTING
          </span>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={days}
            onChange={(e) => setDays(parseInt(e.target.value))}
            className="p-1 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/15 text-xs text-white focus:outline-none focus:border-viola-500"
          >
            <option value="7">LAST 7 DAYS</option>
            <option value="30">LAST 30 DAYS</option>
            <option value="90">LAST 90 DAYS</option>
          </select>

          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3 py-1 bg-white/5 hover:bg-white/10 border border-white/15 text-xs uppercase font-bold text-white flex items-center gap-1.5 transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>EXPORT CSV</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-5">
        {/* KPI Top Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="p-3 bg-[var(--ui-color-8b969826d8,#090810)] border border-white/15">
            <div className="text-[10px] text-muted-foreground uppercase font-bold">TOTAL REQUESTS</div>
            <div className="text-xl font-bold text-white mt-1">
              {summary?.totalRequests.toLocaleString() || '0'}
            </div>
          </div>

          <div className="p-3 bg-[var(--ui-color-8b969826d8,#090810)] border border-white/15">
            <div className="text-[10px] text-muted-foreground uppercase font-bold">PROMPT TOKENS</div>
            <div className="text-xl font-bold text-viola-300 mt-1">
              {summary?.totalPromptTokens.toLocaleString() || '0'}
            </div>
          </div>

          <div className="p-3 bg-[var(--ui-color-8b969826d8,#090810)] border border-white/15">
            <div className="text-[10px] text-muted-foreground uppercase font-bold">OUTPUT TOKENS</div>
            <div className="text-xl font-bold text-emerald-400 mt-1">
              {summary?.totalCompletionTokens.toLocaleString() || '0'}
            </div>
          </div>

          <div className="p-3 bg-[var(--ui-color-8b969826d8,#090810)] border border-white/15">
            <div className="text-[10px] text-muted-foreground uppercase font-bold">ESTIMATED SPEND</div>
            <div className="text-xl font-bold text-amber-400 mt-1">
              ${summary?.totalCost.toFixed(4) || '0.0000'}
            </div>
          </div>
        </div>

        {/* Breakdown by Model */}
        <div className="border border-white/15 bg-[var(--ui-color-8b969826d8,#090810)]">
          <div className="p-2.5 bg-[var(--ui-color-ff7179d5c2,#0c0b14)] border-b border-white/10 text-xs font-bold text-white uppercase flex items-center justify-between">
            <span>// USAGE BY MODEL</span>
            <span className="text-[10px] text-muted-foreground">{byModel.length} MODELS</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.02] text-[10px] text-muted-foreground uppercase">
                  <th className="p-2 border-r border-white/10">MODEL</th>
                  <th className="p-2 border-r border-white/10">REQUESTS</th>
                  <th className="p-2 border-r border-white/10">PROMPT TOKENS</th>
                  <th className="p-2 border-r border-white/10">COMPLETION TOKENS</th>
                  <th className="p-2 border-r border-white/10">TOTAL TOKENS</th>
                  <th className="p-2 text-right">EST. COST</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-[11px]">
                {byModel.map((m) => (
                  <tr key={m.modelId} className="hover:bg-white/[0.02]">
                    <td className="p-2 border-r border-white/10 font-bold text-white">{m.modelId}</td>
                    <td className="p-2 border-r border-white/10 text-muted-foreground">{m.requestCount}</td>
                    <td className="p-2 border-r border-white/10 text-viola-300">{m.promptTokens.toLocaleString()}</td>
                    <td className="p-2 border-r border-white/10 text-emerald-400">{m.completionTokens.toLocaleString()}</td>
                    <td className="p-2 border-r border-white/10 text-white font-bold">{m.totalTokens.toLocaleString()}</td>
                    <td className="p-2 text-right text-amber-400">${m.costEstimate.toFixed(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Breakdown by User */}
        <div className="border border-white/15 bg-[var(--ui-color-8b969826d8,#090810)]">
          <div className="p-2.5 bg-[var(--ui-color-ff7179d5c2,#0c0b14)] border-b border-white/10 text-xs font-bold text-white uppercase flex items-center justify-between">
            <span>// USAGE BY USER</span>
            <span className="text-[10px] text-muted-foreground">{byUser.length} USERS</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.02] text-[10px] text-muted-foreground uppercase">
                  <th className="p-2 border-r border-white/10">USER</th>
                  <th className="p-2 border-r border-white/10">REQUESTS</th>
                  <th className="p-2 border-r border-white/10">PROMPT TOKENS</th>
                  <th className="p-2 border-r border-white/10">COMPLETION TOKENS</th>
                  <th className="p-2 border-r border-white/10">TOTAL TOKENS</th>
                  <th className="p-2 text-right">EST. COST</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-[11px]">
                {byUser.map((u) => (
                  <tr key={u.userId} className="hover:bg-white/[0.02]">
                    <td className="p-2 border-r border-white/10">
                      <div className="font-bold text-white">{u.user.displayName}</div>
                      <div className="text-[10px] text-muted-foreground">{u.user.email}</div>
                    </td>
                    <td className="p-2 border-r border-white/10 text-muted-foreground">{u.requestCount}</td>
                    <td className="p-2 border-r border-white/10 text-viola-300">{u.promptTokens.toLocaleString()}</td>
                    <td className="p-2 border-r border-white/10 text-emerald-400">{u.completionTokens.toLocaleString()}</td>
                    <td className="p-2 border-r border-white/10 text-white font-bold">{u.totalTokens.toLocaleString()}</td>
                    <td className="p-2 text-right text-amber-400">${u.costEstimate.toFixed(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
