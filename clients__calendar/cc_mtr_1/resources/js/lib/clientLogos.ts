import { Client } from '@/types';

export type ClientLogoPhase = 'prepare' | 'post' | 'production' | 'cgi';

const PHASE_METADATA: Array<{ phase: ClientLogoPhase; label: string; fallback: string }> = [
    { phase: 'prepare', label: 'Preparing Day', fallback: 'PR' },
    { phase: 'post', label: 'Posting Day', fallback: 'PO' },
    { phase: 'production', label: 'Production Day', fallback: 'PD' },
    { phase: 'cgi', label: 'CGI Day', fallback: 'CG' },
];

export function getClientPhaseLogoUrl(client: Partial<Client> | null | undefined, phase: ClientLogoPhase) {
    if (!client) {
        return null;
    }

    return client.main_logo_url || null;
}

export function getClientPhaseLogoEntries(client: Partial<Client> | null | undefined) {
    return PHASE_METADATA.map(({ phase, label, fallback }) => ({
        phase,
        label,
        fallback,
        url: getClientPhaseLogoUrl(client, phase),
    }));
}

export function getClientPrimaryLogoUrl(client: Partial<Client> | null | undefined) {
    if (!client) {
        return null;
    }

    return client.main_logo_url || null;
}
