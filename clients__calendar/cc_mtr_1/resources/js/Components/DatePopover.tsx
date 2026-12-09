/** Native HTML date field: the browser/OS owns selection and accessibility. */
export default function DatePopover({ value, onChange, disabled = false, beforeOpen }: {
    value: string;
    onChange: (value: string) => void;
    disabled?: boolean;
    beforeOpen?: () => boolean;
}) {
    return <div className={"date-popover-wrap recording-date-field" + (value ? " has-value" : " is-empty")}>
        <span className="recording-date-preview" aria-hidden="true">{value ? value.slice(8, 10) + "/" + value.slice(5, 7) : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5h16v16H4zM8 3v4M16 3v4M4 10h16" /></svg>}</span>
        <input
            type="date"
            aria-label="Recording date"
            className={'form-input date-popover-trigger' + (value ? ' has-value' : ' is-empty')}
            value={value}
            disabled={disabled}
            style={{ display: 'block', width: '100%', minWidth: 0, maxWidth: '100%', colorScheme: 'dark' }}
            onPointerDown={event => { if (beforeOpen && !beforeOpen()) event.preventDefault(); }}
            onKeyDown={event => {
                if (event.key !== 'Tab' && event.key !== 'Escape' && beforeOpen && !beforeOpen()) event.preventDefault();
            }}
            onChange={event => {
                if (beforeOpen && !beforeOpen()) return;
                onChange(event.target.value);
            }}
        />
    </div>;
}
