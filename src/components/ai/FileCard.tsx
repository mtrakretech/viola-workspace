import { Download, FileText } from 'lucide-react';
export function FileCard({ name, url }: { name: string; url: string }) {
  const extension = name.split('.').pop()?.toUpperCase() || 'FILE';
  return <a className="ai-file-card" href={url} download={name} title={'Download ' + name}>
    <span className="ai-file-card-icon"><FileText size={23} aria-hidden="true" /><small>{extension.slice(0, 8)}</small></span>
    <span className="ai-file-card-name"><strong>{name}</strong><small>{extension} · Download file</small></span>
    <Download size={16} aria-hidden="true" />
  </a>;
}
