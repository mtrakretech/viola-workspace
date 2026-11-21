import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';

export function ToolBackButton({ onClick, label = 'Back to tools' }: { onClick: () => void; label?: string }) {
  return <button type="button" onClick={onClick} aria-label={label} title={label} className="workspace-tool-back"><ArrowLeft size={20} /></button>;
}

export function ToolHeader({ title, onBack, children }: { title: string; onBack: () => void; children?: ReactNode }) {
  return <header className="workspace-tool-header"><ToolBackButton onClick={onBack} /><h1>{title}</h1>{children}</header>;
}
