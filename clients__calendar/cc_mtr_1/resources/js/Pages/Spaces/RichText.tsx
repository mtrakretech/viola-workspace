import { useEffect, useRef } from 'react';

// ponytail: bold and italic only; extend the Markdown parser when more formatting is needed.
function render(value: string): DocumentFragment {
    const fragment = document.createDocumentFragment();
    const pattern = /(\*\*([^*\n]+)\*\*|\*([^*\n]+)\*)/g;
    let last = 0;
    for (const match of value.matchAll(pattern)) {
        fragment.append(document.createTextNode(value.slice(last, match.index)));
        const element = document.createElement(match[2] ? 'strong' : 'em');
        element.textContent = match[2] || match[3];
        fragment.append(element);
        last = match.index! + match[0].length;
    }
    fragment.append(document.createTextNode(value.slice(last)));
    return fragment;
}

function serialize(node: ChildNode): string {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent || '';
    if (!(node instanceof HTMLElement)) return '';
    if (node.tagName === 'BR') return '\n';
    const text = Array.from(node.childNodes).map(serialize).join('');
    if (node.tagName === 'B' || node.tagName === 'STRONG') return text ? `**${text}**` : '';
    if (node.tagName === 'I' || node.tagName === 'EM') return text ? `*${text}*` : '';
    return text + (node.tagName === 'DIV' || node.tagName === 'P' ? '\n' : '');
}

export default function RichText({ value, editable, onSave }: { value: string; editable: boolean; onSave: (value: string) => void }) {
    const editor = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (editor.current && document.activeElement !== editor.current) editor.current.replaceChildren(render(value));
    }, [value]);
    const save = () => {
        const result = Array.from(editor.current?.childNodes || []).map(serialize).join('');
        if (result !== value) onSave(result);
    };
    return <div className="space-rich-text">
        {editable && <div className="space-format" role="toolbar" aria-label="Text formatting">
            {(['bold', 'italic'] as const).map(command => <button key={command} type="button" aria-label={command === 'bold' ? 'Bold' : 'Italic'} onMouseDown={event => event.preventDefault()} onClick={() => { editor.current?.focus(); document.execCommand(command); save(); }}>{command === 'bold' ? <b>B</b> : <i>I</i>}</button>)}
        </div>}
        <div ref={editor} className="space-rich-editor" role="textbox" aria-label="Content idea" aria-multiline="true" contentEditable={editable} suppressContentEditableWarning onBlur={save} onPaste={event => { event.preventDefault(); document.execCommand('insertText', false, event.clipboardData.getData('text/plain')); }} />
    </div>;
}
