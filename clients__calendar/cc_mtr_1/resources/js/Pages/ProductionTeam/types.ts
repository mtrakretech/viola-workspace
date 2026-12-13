export type ProductionClient = {
    id: number;
    name: string;
    is_active: boolean;
    logo_url: string | null;
};

export type ProductionRow = {
    can_edit?: boolean;
    activity?: { actor_id: number | null; actor: string; avatar: string | null; changes: Record<string, { before: unknown; after: unknown }> }[];
    position: number;
    recording_name: string;
    recorded_at: string;
    editing: boolean;
    posted: boolean;
    cancelled: boolean;
    editing_at?: string | null;
    posted_at?: string | null;
    cancelled_at?: string | null;
    notes: string;
    version: number;
    archived: boolean;
    extra?: boolean;
    editor_avatar?: string | null;
    editor_name?: string | null;
    saved_at?: string | null;
};

export type RecordingCredit = { name: string; avatar: string | null };
