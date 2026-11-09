'use client';

import { useState } from 'react';
import { Check, Copy, Code2 } from 'lucide-react';
import hljs from 'highlight.js';

interface CodeBlockProps {
  language?: string;
  value: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Splits highlighted HTML into lines while preserving open/closed span tags
 */
function splitHighlightedLines(html: string): string[] {
  const rawLines = html.split('\n');
  const result: string[] = [];
  const openTags: string[] = [];

  for (let line of rawLines) {
    // Prepend active open tags from previous line
    if (openTags.length > 0) {
      line = openTags.join('') + line;
    }

    // Track opening and closing tags in current line
    const tagRegex = /<\/?([a-zA-Z0-9_-]+)(?:\s+[^>]*)*>/g;
    let match;
    while ((match = tagRegex.exec(line)) !== null) {
      const fullTag = match[0];
      if (fullTag.startsWith('</')) {
        openTags.pop();
      } else if (!fullTag.endsWith('/>')) {
        openTags.push(fullTag);
      }
    }

    // Append closing tags for any tags left open at end of line
    if (openTags.length > 0) {
      const closing = [...openTags]
        .reverse()
        .map((t) => {
          const tagName = t.match(/<([a-zA-Z0-9_-]+)/)?.[1];
          return `</${tagName}>`;
        })
        .join('');
      line += closing;
    }

    result.push(line);
  }

  return result;
}

export function CodeBlock({ language = 'text', value }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const cleanLang = (language || 'text').replace(/^language-/, '').toLowerCase();
  
  // Highlight code safely
  let highlightedHtml = '';
  try {
    if (cleanLang && hljs.getLanguage(cleanLang)) {
      highlightedHtml = hljs.highlight(value, { language: cleanLang, ignoreIllegals: true }).value;
    } else {
      highlightedHtml = escapeHtml(value);
    }
  } catch {
    highlightedHtml = escapeHtml(value);
  }

  const lines = splitHighlightedLines(highlightedHtml);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div dir="ltr" className="my-4 border border-white/20 bg-[var(--ui-color-c4017279c0,#090812)] shadow-2xl overflow-hidden font-mono text-xs not-prose">
      {/* Code Header Bar */}
      <div className="h-8 bg-[var(--ui-color-cd862e8b7a,#0e0d18)] border-b border-white/10 px-3 flex items-center justify-between select-none">
        <div className="flex items-center gap-2">
          <Code2 className="w-3.5 h-3.5 text-viola-400" />
          <span className="text-[11px] font-bold text-white uppercase tracking-wider">
            {cleanLang || <span data-ui-copy="copy-ea342813d25e">{"CODE"}</span>}
          </span>
          <span className="text-[9px] text-muted-foreground px-1 border border-white/10 bg-white/5">
            {lines.length} {lines.length === 1 ? <span data-ui-copy="copy-ceb6175f7389">{"LINE"}</span> : <span data-ui-copy="copy-a09af410e825">{"LINES"}</span>}
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="px-2 py-0.5 border border-white/15 hover:border-white/40 hover:bg-white/5 text-muted-foreground hover:text-white transition flex items-center gap-1.5 text-[10px] uppercase font-bold"
          title="Copy code to clipboard" data-ui-title="copy-55ff8c379f9e"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-400" data-ui-copy="copy-c1e14664ae7f">COPIED</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3 text-viola-400" />
              <span data-ui-copy="copy-7939b0ad7d08">COPY CODE</span>
            </>
          )}
        </button>
      </div>

      {/* Code Content Body with Gutter Line Numbers and Syntax Highlighting */}
      <div className="overflow-x-auto py-2.5 text-[12px] leading-relaxed text-zinc-200">
        <table className="w-full border-collapse font-mono text-left">
          <tbody>
            {lines.map((lineHtml, index) => (
              <tr key={index} className="hover:bg-white/[0.02] transition-colors group">
                <td className="w-10 min-w-[2.5rem] pr-3 pl-3 text-right select-none text-zinc-600 group-hover:text-zinc-400 border-r border-white/10 text-[11px] align-top font-mono">
                  {index + 1}
                </td>
                <td className="pl-3 pr-4 whitespace-pre font-mono align-top text-zinc-200">
                  <span
                    className={`hljs language-${cleanLang}`}
                    dangerouslySetInnerHTML={{ __html: lineHtml || '&nbsp;' }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
