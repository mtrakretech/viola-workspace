import axios from 'axios';
import { router } from '@inertiajs/react';
import { useEffect, useId, useRef, useState } from 'react';

type Props = {
    language: string; direction: string;
    defaultValue?: string;
    value: string; onChange: (value: string) => void; onSave: () => void; saving: boolean; error?: string;
    silent: boolean; onSilent: (value: boolean) => void; disablePreview: boolean; onDisablePreview: (value: boolean) => void;
    destinations: { id: number; name: string; enabled: boolean }[]; hasToken: boolean;
    saveLabel?: string;
    templateType?: 'text' | 'graphic' | 'text_logo';
};
const defaultTemplate = '🎬 *Production status updated*\n\n*Client:* {{client}}\n*Plan:* {{month}} · *Row:* {{row}}\n*Recording:* {{recording}}\n*Recording date:* {{date}}\n*Changed by:* {{user}}\n*Changed at:* {{time}} ({{timezone}})\n\n{{changes}}\n\n{{url}}';
const tableTemplate = '🎬 *Production update*\n*Client:* {{client}}\n*Date:* {{date}}\n*User:* {{user}}\n*Time:* {{time}}\n\n```\nSTATUS   | CURRENT\nEdited   | {{edited}}\nPosted   | {{posted}}\nCanceled | {{canceled}}\n```\n\n{{changes}}\n{{url}}';

export default function TelegramMessageEditor(props: Props) {
    const textarea = useRef<HTMLTextAreaElement>(null);
    const editorId = useId();
    const [preview, setPreview] = useState('');
    const [previewImage, setPreviewImage] = useState('');
    const [previewSource, setPreviewSource] = useState('');
    const [previewError, setPreviewError] = useState('');
    const [busy, setBusy] = useState(false);
    const [recipient, setRecipient] = useState('');
    useEffect(() => {
        const controller = new AbortController();
        const timer = window.setTimeout(async () => {
            try {
                const { data } = await axios.post('/clients-calendar/settings/telegram/preview', { message_template: props.value, language: props.language, direction: props.direction, type: props.templateType ?? 'text' }, { signal: controller.signal });
                setPreview(data.html || ''); setPreviewImage(data.image || ''); setPreviewSource(props.value); setPreviewError('');
            } catch (error) {
                if (!controller.signal.aborted) setPreviewError(axios.isAxiosError(error) ? error.response?.data?.errors?.message_template?.[0] || 'Preview unavailable. Try Refresh preview.' : 'Preview unavailable.');
            }
        }, 900);
        return () => { window.clearTimeout(timer); controller.abort(); };
    }, [props.value, props.language, props.direction, props.templateType]);
    const insert = (before: string, after = '', fallback = '') => {
        const start = textarea.current?.selectionStart ?? props.value.length;
        const end = textarea.current?.selectionEnd ?? start;
        const selected = props.value.slice(start, end) || fallback;
        props.onChange(props.value.slice(0, start) + before + selected + after + props.value.slice(end));
        requestAnimationFrame(() => { textarea.current?.focus(); textarea.current?.setSelectionRange(start + before.length, start + before.length + selected.length); });
    };
    const renderPreview = async () => {
        setBusy(true); setPreviewError('');
        const source = props.value;
        try {
            const { data } = await axios.post('/clients-calendar/settings/telegram/preview', { message_template: source, language: props.language, direction: props.direction, type: props.templateType ?? 'text' });
            setPreview(data.html || ''); setPreviewImage(data.image || ''); setPreviewSource(source);
        } catch (error) {
            setPreviewError(axios.isAxiosError(error) ? error.response?.data?.errors?.message_template?.[0] || 'Could not render preview. Check the template.' : 'Could not render preview.');
        } finally { setBusy(false); }
    };
    return <section className="card telegram-editor">
        <header className="telegram-header"><div><h2 className="card-title" data-ui-copy="copy-3d96a448abda">Message designer</h2><p className="telegram-help" data-ui-copy="copy-8fe4746a15a3">Edit and preview the Telegram layout. Dynamic values are escaped safely. Queued events keep their original template.</p></div><button type="button" className="btn btn-primary" disabled={props.saving} onClick={props.onSave}>{props.saveLabel || <span data-ui-copy="copy-415f3b58d7e4">{"Save message & configuration"}</span>}</button></header>
        <div className="telegram-editor-layout"><div>
            <div className="telegram-format-toolbar" role="toolbar" aria-label="Message formatting" data-ui-aria-label="copy-f143cafa5f62">
                <button type="button" onClick={() => insert('*', '*', 'bold text')} data-ui-copy="copy-cd638197e423">Bold</button>
                <button type="button" onClick={() => insert('_', '_', 'italic text')} data-ui-copy="copy-2d1024556c89">Italic</button>
                <button type="button" onClick={() => insert('__', '__', 'underlined text')} data-ui-copy="copy-294f93e24836">Underline</button>
                <button type="button" onClick={() => insert('~~', '~~', 'struck text')} data-ui-copy="copy-8de4d7594b69">Strike</button>
                <button type="button" onClick={() => insert('||', '||', 'hidden text')} data-ui-copy="copy-706421a9357f">Spoiler</button>
                <button type="button" onClick={() => insert('`', '`', 'code')} data-ui-copy="copy-65fc88dd9116">Code</button>
                <button type="button" onClick={() => insert('\n```\n', '\n```\n', 'STATUS   | CURRENT\nEdited   | {{edited}}\nPosted   | {{posted}}\nCanceled | {{canceled}}')} data-ui-copy="copy-bd297cefaf3f">Table block</button>
            </div>
            <div className="telegram-format-toolbar" aria-label="Message icons" data-ui-aria-label="copy-00a9f19bd750">{['🎬', '✅', '⬜', '❌', '📅', '👤', '⏰', '🔔', '📌', '🚀'].map(icon => <button type="button" key={icon} aria-label={`Insert ${icon}`} onClick={() => insert(icon)}>{icon}</button>)}</div>
            <label className="form-label" htmlFor={editorId} data-ui-copy="copy-98e675a72188">Message layout</label>
            <textarea ref={textarea} dir={props.direction === 'rtl' ? 'rtl' : 'ltr'} id={editorId} className="form-textarea telegram-template-input" rows={16} maxLength={3000} value={props.value} onChange={e => props.onChange(e.target.value)} spellCheck={false} />
            <p className="telegram-help">{props.value.length}<span data-ui-copy="copy-ac2ae93aafc9">/3000 template characters. Telegram limit: 4096 rendered characters. Table blocks use monospace text, not real Telegram tables. Raw HTML is shown as text.</span></p>
            {(props.error || previewError) && <p className="form-error" role="alert">{props.error || previewError}</p>}
            <div className="telegram-format-toolbar" aria-label="Insert placeholders" data-ui-aria-label="copy-fe9cf42e02bc">{['client', 'month', 'row', 'recording', 'date', 'date_display', 'xam', 'xam_icon', 'xam_note', 'user', 'telegram_users', 'time', 'timezone', 'changes', 'edited', 'posted', 'canceled', 'edited_icon', 'posted_icon', 'canceled_icon', 'edited_row', 'posted_row', 'canceled_row', 'edited_time', 'posted_time', 'canceled_time', 'url'].map(key => <button type="button" key={key} onClick={() => insert(`{{${key}}}`)}>{`{{${key}}}`}</button>)}</div>
            {props.language === 'en' && <button type="button" className="btn btn-secondary" onClick={() => props.onChange('Client: {{client}}\nDate: {{date_display}}\nXAM: {{xam_icon}}\nEdited: {{edited_icon}}\nPosted: {{posted_icon}}\nCanceled: {{canceled_icon}}')} data-ui-copy="copy-c4829dbc101e">Client status layout</button>}
            <div className="telegram-actions"><button type="button" className="btn btn-secondary" onClick={() => props.onChange(props.defaultValue || defaultTemplate)} data-ui-copy="copy-4ab62cf713f8">Default layout</button><button type="button" className="btn btn-secondary" onClick={() => props.onChange(props.language === 'en' ? tableTemplate : (props.defaultValue || defaultTemplate).replace('{{changes}}', '```\n{{edited}}\n{{posted}}\n{{canceled}}\n```\n\n{{changes}}'))} data-ui-copy="copy-b18a042b3673">Table layout</button><button type="button" className="btn btn-secondary" onClick={() => props.onChange('🔔 *{{client}}* · {{date}}\n{{changes}}\n👤 {{user}} · {{time}}\n{{url}}')} data-ui-copy="copy-cb7be64b0f7b">Compact layout</button></div>
        </div><div>
            <h3 data-ui-copy="copy-a34c5bc1c523">Telegram preview</h3><p className="telegram-help"><span data-ui-copy="copy-47d86f1c68eb">Sample data only. </span>{previewSource && previewSource !== props.value ? <span data-ui-copy="copy-bf7bb29d26ec">{"Preview is outdated—refresh it."}</span> : ''}</p>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={renderPreview}>{busy ? <span data-ui-copy="copy-4bd8b0619c33">{"Rendering…"}</span> : <span data-ui-copy="copy-37a863aea9c5">{"Refresh message preview"}</span>}</button>
            {/* Server compiler escapes all raw text and only generates permitted formatting tags. */}
            {preview ? <div dir={props.direction === 'rtl' ? 'rtl' : 'ltr'} className="telegram-rich-preview" dangerouslySetInnerHTML={{ __html: preview }} /> : <div className="telegram-preview" data-ui-copy="copy-d26f63716ffe">Click Refresh message preview to see your formatting.</div>}
            {previewImage && <img src={previewImage} alt="Client-branded image preview" style={{ width: '100%', height: 'auto', marginTop: 8 }} />}
            <label className="telegram-toggle"><input type="checkbox" checked={props.silent} onChange={e => props.onSilent(e.target.checked)} /><span data-ui-copy="copy-d1edc3238c88">Silent notification (no Telegram sound)</span></label>
            <label className="telegram-toggle"><input type="checkbox" checked={props.disablePreview} onChange={e => props.onDisablePreview(e.target.checked)} /><span data-ui-copy="copy-a6c9d4f36d95">Disable link previews</span></label>
            <p className="telegram-help" data-ui-copy="copy-61888255bbdf">Send a sample of this draft to one recipient without changing any production rows or enabling broadcasts.</p>
            <label className="telegram-fields"><span className="form-label" data-ui-copy="copy-9e5169ad5aed">Template test recipient</span><select className="form-select" value={recipient} onChange={e => setRecipient(e.target.value)}><option value="" data-ui-copy="copy-7d05c32f9da2">Choose a destination</option>{props.destinations.filter(d => d.enabled).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
            <button type="button" className="btn btn-secondary" disabled={!recipient || !props.hasToken || busy} onClick={() => router.post(`/clients-calendar/settings/telegram/destinations/${recipient}/template-test`, { message_template: props.value, language: props.language, direction: props.direction, type: props.templateType ?? 'text' }, { preserveScroll: true, onStart: () => setBusy(true), onFinish: () => setBusy(false) })} data-ui-copy="copy-79b38ce3ed43">Send draft test</button>
        </div></div>
    </section>;
}
