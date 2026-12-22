import { onLive } from '../../lib/live';
import { useEffect, useState } from 'react';
import { ArrowUpRight, UserRound } from 'lucide-react';
import { workspaceRequest } from './WorkspaceAuth';

export default function ApprovalNotice({ onReview }: { onReview: () => void }) {
  const [users, setUsers] = useState<{ id: number; name: string; avatar_url?: string | null }[]>([]);
  useEffect(() => {
    let live = true;
    const check = () => workspaceRequest('approval-requests').then(result => { if (live) setUsers(result.users); }).catch(() => {});
    void check();
    const timer = window.setInterval(check, 60000);
    const stopLive = onLive(['people'], check);
    return () => { live = false; stopLive(); window.clearInterval(timer); };
  }, []);
  return <>{users.map(user => <button key={user.id} type="button" onClick={onReview}
    className="notification-row notification-approval-row">
    <span className="notification-kind-icon approval-notice-avatar overflow-hidden" data-kind="approval">
      {user.avatar_url && <img src={user.avatar_url} alt="" onError={event => { event.currentTarget.hidden = true; event.currentTarget.nextElementSibling?.removeAttribute('hidden'); }} />}
      <span hidden={Boolean(user.avatar_url)}><UserRound size={17} /></span>
    </span>
    <span><strong className="notification-row-title text-start" dir="auto">{user.name}</strong><span className="notification-preview">Awaiting approval</span></span>
    <ArrowUpRight size={16} className="notification-approval-arrow" aria-hidden="true" />
  </button>)}</>;
}
