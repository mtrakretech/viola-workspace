import { ArrowLeft } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';

export function ToolBackButton({ onClick, label = 'Back to tools' }: { onClick: () => void; label?: string }) {
  return <button type="button" onClick={onClick} aria-label={label} title={label} className="workspace-tool-back" data-workspace-back><ArrowLeft size={20} /></button>;
}

export function ToolHeader({ title, onBack, children, iconOnly = false }: { iconOnly?: boolean; title: string; onBack: () => void; children?: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const header = ref.current;
    const main = header?.closest('main');
    if (!header || !main || header.closest('.calendar-notification-dashboard')) return;
    header.hidden = false;
    const scroll = (event: Event) => {
      const target = event.target;
      if (target instanceof Element && !target.closest("dialog,[role=dialog]") && target.scrollHeight > target.clientHeight) header.hidden = target.scrollTop > 24;
    };
    main.addEventListener('scroll', scroll, true);
    return () => main.removeEventListener('scroll', scroll, true);
  }, [title]);
  return <header ref={ref} className={`workspace-tool-header${iconOnly ? " workspace-tool-header-icon-only" : ""}`}><ToolBackButton onClick={onBack} />{!iconOnly && <h1>{title}</h1>}{children}</header>;
}
