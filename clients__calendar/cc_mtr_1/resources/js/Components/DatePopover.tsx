/** Native HTML date field: the browser/OS owns selection and accessibility. */
export default function DatePopover({ value, onChange, disabled = false, beforeOpen }: {
    value: string;
    onChange: (value: string) => void;
    disabled?: boolean;
    beforeOpen?: () => boolean;
}) {
    return <div className="date-popover-wrap">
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
