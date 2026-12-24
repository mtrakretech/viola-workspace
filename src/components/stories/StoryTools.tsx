import { AtSign, ChevronUp, Download, MessageSquareText, Music, PenLine, Smile, Sparkles } from 'lucide-react';

export type Tool = 'text' | 'stickers' | 'audio' | 'effects' | 'mention' | 'draw' | 'save' | 'caption';
const TOOLS: Record<Tool, [string, React.ReactNode]> = {
  text: ['Text', <b key="text" className="st-aa">Aa</b>], stickers: ['Stickers', <Smile key="stickers" />], audio: ['Audio', <Music key="audio" />], effects: ['Effects', <Sparkles key="effects" />],
  mention: ['Mention', <AtSign key="mention" />], draw: ['Draw', <PenLine key="draw" />], save: ['Save', <Download key="save" />], caption: ['Caption', <MessageSquareText key="caption" />],
};
type Props = { tools: Tool[]; on: Tool[]; busy?: Tool; onTool: (tool: Tool) => void };
const Buttons = ({ tools, on, busy, onTool }: Props) => <>{tools.map(tool => <button key={tool} type="button" disabled={busy === tool} aria-pressed={on.includes(tool) || undefined} onClick={() => onTool(tool)}><i>{TOOLS[tool][1]}</i><span>{busy === tool ? 'Saving…' : TOOLS[tool][0]}</span></button>)}</>;

/** The bar under the story: the most used tools, and a button for all of them. */
export function ToolBar({ onMore, ...props }: Props & { onMore: () => void }) {
  return <div className="st-glass st-toolbar"><Buttons {...props} /><button type="button" className="st-more" aria-label="All tools" onClick={onMore}><ChevronUp size={20} /></button></div>;
}

/** Every tool, as large tiles. */
export function ToolTray({ onClose, ...props }: Props & { onClose: () => void }) {
  return <><button type="button" className="st-shade" aria-label="Close tools" onClick={onClose} /><div className="st-sheet st-tiles" role="group" aria-label="All tools"><Buttons {...props} /></div></>;
}
