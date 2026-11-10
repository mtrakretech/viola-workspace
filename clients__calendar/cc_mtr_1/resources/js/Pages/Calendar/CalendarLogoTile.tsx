import { CalendarOccurrence, getPhaseLabel } from './calendarConfig';
import { useState } from 'react';

export default function CalendarLogoTile({
    occurrence,
    small = false,
}: {
    occurrence: CalendarOccurrence;
    small?: boolean;
}) {
    const clientName = occurrence.client?.name || 'Client';
    const logoUrl = occurrence.client_logo_url;
    const [imageError, setImageError] = useState(false);
    const showImage = Boolean(logoUrl) && !imageError;

    return (
        <div
            className={`calendar-logo-tile ${small ? 'calendar-logo-tile-small' : ''}`}
            style={{
                opacity: occurrence.phase_status === 'completed' ? 0.62 : 1,
            }}
            title={`${clientName} • ${getPhaseLabel(occurrence.calendar_phase)}`}
        >
            {showImage ? (
                <img
                    src={logoUrl || undefined}
                    alt={clientName}
                    className="calendar-logo-image"
                    loading="lazy"
                    decoding="async"
                    onError={() => setImageError(true)}
                />
            ) : (
                <span className="calendar-logo-fallback">
                    {clientName.charAt(0)}
                </span>
            )}
        </div>
    );
}
