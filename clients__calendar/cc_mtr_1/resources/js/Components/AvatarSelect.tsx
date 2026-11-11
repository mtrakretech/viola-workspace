import { useRef } from 'react';

export default function AvatarSelect({ label, value, items, onChange, logo = false }: { label: string; value: string; items: { id: number; name: string; image?: string | null }[]; onChange: (value: string) => void; logo?: boolean }) {
    const root = useRef<HTMLDetailsElement>(null);
    const selected = items.find(item => String(item.id) === value);
    const picture = (item?: typeof selected) => <span className={logo ? 'avatar-option-image is-logo' : 'avatar-option-image'}>{item?.image ? <img src={item.image} alt="" onError={event => { event.currentTarget.style.display = 'none'; }} /> : item?.name.slice(0, 1) || '—'}</span>;
    return <details ref={root} className="avatar-select" onKeyDown={event => { if (event.key === 'Escape' && root.current?.open) { event.stopPropagation(); root.current.open = false; root.current.querySelector('summary')?.focus(); } }} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node) && root.current) root.current.open = false; }}>
        <summary aria-label={label}>{selected && selected.id !== 0 && picture(selected)}<span>{selected?.name || label}</span><span aria-hidden="true">⌄</span></summary>
        <div className="avatar-select-options" role="group" aria-label={label}>{items.map(item => <label key={item.id}>
            <input type="radio" name={label} checked={String(item.id) === value} onChange={() => { onChange(String(item.id)); if (root.current) { root.current.open = false; root.current.querySelector('summary')?.focus(); } }} />
            {picture(item)}<span>{item.name}</span>
        </label>)}</div>
    </details>;
}
