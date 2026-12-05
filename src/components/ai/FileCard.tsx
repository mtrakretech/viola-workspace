import { Download, Eye, FileText } from 'lucide-react';
import type { PdfFile } from './PdfPreview';

export function FileCard({ name, url, onPreview }: PdfFile & { onPreview?: (file: PdfFile) => void }) {
  const extension = name.split('.').pop()?.toUpperCase() || 'FILE';
  return <span className="inline-flex items-center gap-2 flex-wrap"><a className="ai-file-card" href={url} download={name} title={'Download ' + name}>
    <span className="ai-file-card-icon"><FileText size={23} aria-hidden="true" /><small>{extension.slice(0, 8)}</small></span>
    <span className="ai-file-card-name"><strong>{name}</strong><small>{extension} · Download file</small></span>
    <Download size={16} aria-hidden="true" />
  </a>{extension === 'PDF' && onPreview && <button type="button" className="ai-file-preview-button" onClick={() => onPreview({ name, url })}><Eye size={17} /> Preview</button>}</span>;
}
