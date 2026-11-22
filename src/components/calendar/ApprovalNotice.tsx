import { useEffect, useState } from 'react';
import { ArrowUpRight, UserRound } from 'lucide-react';
import { workspaceRequest } from './WorkspaceAuth';

export default function ApprovalNotice({ onReview }: { onReview: () => void }) {
  const [users, setUsers] = useState<{ id: number; name: string; avatar_url?: string | null }[]>([]);
  useEffect(() => {
    let live = true;
    const check = () => workspaceRequest('approval-requests').then(result => { if (live) setUsers(result.users); }).catch(() => {});
    void check();
    const timer = window.setInterval(check, 30000);
    return () => { live = false; window.clearInterval(timer); };
  }, []);
  return <>{users.map(user => <button key={user.id} type="button" onClick={onReview}
    className="flex w-full items-start gap-3 rounded-2xl border border-rose-400/30 bg-gradient-to-br from-rose-950/70 via-red-950/40 to-zinc-900 p-3.5 text-left text-white transition-colors hover:border-rose-300/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-300">
    <span className="approval-notice-avatar overflow-hidden bg-rose-950/60">
      {user.avatar_url && <img src={user.avatar_url} alt="" onError={event => { event.currentTarget.hidden = true; event.currentTarget.nextElementSibling?.removeAttribute('hidden'); }} />}
      <span hidden={Boolean(user.avatar_url)}><UserRound size={17} /></span>
    </span>
    <span className="min-w-0 flex-1"><strong className="block break-words text-xs">{user.name}</strong><span className="mt-1 block text-xs text-rose-100/80">Awaiting approval</span></span>
    <ArrowUpRight size={16} className="shrink-0 text-rose-200" aria-hidden="true" />
  </button>)}</>;
}
