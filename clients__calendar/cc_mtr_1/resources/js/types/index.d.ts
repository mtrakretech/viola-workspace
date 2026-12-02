export interface User {
    workspace_client_assignments?: { id: number; name: string }[];
    id: number;
    name: string;
    email: string;
    email_verified_at?: string;
    avatar?: string;
    avatar_url?: string | null;
    is_active: boolean;
    client_id?: number | null;
    telegram_usernames?: string[];
    attendance_employee_id?: string | null;
    client?: Client | null;
    roles?: Role[];
    permissions?: Permission[];
}

export interface Role {
    id: number;
    name: string;
    slug: string;
    description?: string;
    permissions?: Permission[];
}

export interface Permission {
    id: number;
    name: string;
    slug: string;
    description?: string;
    group?: string;
}

export interface Client {
    report_studio_id?: string | null;
    monthly_reels?: number;
    monthly_posts?: number;
    monthly_stories?: number;
    monthly_target?: { reels: number; posts: number; stories: number } | null;
    id: number;
    name: string;
    logo_path?: string;
    main_logo_path?: string | null;
    main_logo_url?: string | null;
    prepare_logo_path?: string | null;
    prepare_logo_url?: string | null;
    post_logo_path?: string | null;
    post_logo_url?: string | null;
    production_logo_path?: string | null;
    production_logo_url?: string | null;
    cgi_logo_path?: string | null;
    cgi_logo_url?: string | null;
    print_primary_color?: string | null;
    print_accent_color?: string | null;
    print_reel_color?: string | null;
    print_text_color?: string | null;
    description?: string;
    is_active: boolean;
    tasks_count?: number;
}

export interface WorkType {
    id: number;
    name: string;
    slug: string;
    color: string;
    prepare_bg_color: string;
    post_bg_color: string;
    icon?: string;
    is_active: boolean;
}

export interface Task {
    published_at?: string | null;
    assignees?: { id: number; name: string; avatar_url?: string | null }[];
    can_edit?: boolean;
    can_complete_phases?: string[];
    space_nodes?: { id: number; space_id: number; title?: string | null; kind: string; content: string | null; file_name: string | null; url: string | null; assets?: { id: number; kind: string; name: string; url: string }[] }[];
    id: number;
    references?: { id: number; kind: 'file' | 'link'; name: string; url: string; preview_url?: string | null }[];
    user_id: number;
    client_id: number;
    work_type_id: number;
    scheduled_date?: string | null;
    prepare_date?: string | null;
    production_date?: string | null;
    cgi_date?: string | null;
    prepare_status: 'pending' | 'completed';
    production_status: 'pending' | 'completed';
    cgi_status: 'pending' | 'completed';
    prepared_at?: string | null;
    produced_at?: string | null;
    cgied_at?: string | null;
    status: 'pending' | 'completed';
    notes?: string | null;
    completed_at?: string | null;
    created_by: number;
    phase?: 'prepare' | 'post' | 'production' | 'cgi';
    task_mode?: 'prepare' | 'post' | 'both' | 'production' | 'cgi';
    effective_status?: 'pending' | 'completed';
    phase_statuses?: {
        prepare: 'pending' | 'completed';
        post: 'pending' | 'completed';
        production: 'pending' | 'completed';
        cgi: 'pending' | 'completed';
    };
    user?: User;
    client?: Client;
    work_type?: WorkType;
    creator?: User;
}

export interface Setting {
    id: number;
    key: string;
    value: string | null;
    type: string;
}

export interface AppSettings {
    app_name?: string;
    app_tagline?: string;
    logo?: string;
    footer_text?: string;
    primary_color?: string;
    secondary_color?: string;
    [key: string]: string | undefined;
}

export type PageProps<
    T extends Record<string, unknown> = Record<string, unknown>,
> = T & {
    auth: {
        user: User;
        permissions: string[];
        isSuperAdmin: boolean;
        isClient: boolean;
        isProductionOnly?: boolean;
        postOnly?: boolean;
        accountType: 'super-admin' | 'client' | 'employee' | 'production';
        client?: Client | null;
    };
    appSettings: AppSettings;
    flash: {
        success?: string;
        error?: string;
    };
};
