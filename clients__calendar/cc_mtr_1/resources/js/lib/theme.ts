// SINGLE SOURCE OF TRUTH — Change colors here to restyle the entire app
// Premium Dark & Gold Theme for Viola Calendar
export const theme = {
    colors: {
        // Gold Primary Palette
        primary: '#D4A017',
        primaryDark: '#B8860B',
        primaryLight: '#FFC433',
        primaryGlow: 'rgba(212, 160, 23, 0.12)',

        // Dark Backgrounds
        bgPrimary: '#080B10',
        bgSecondary: '#0D1117',
        bgCard: '#111827',

        // Task Colors
        task: {
            post: '#FACC15',
            postBg: 'rgba(250, 204, 21, 0.12)',
            reel: '#F87171',
            reelBg: 'rgba(248, 113, 113, 0.12)',
            production: '#60A5FA',
            productionBg: 'rgba(96, 165, 250, 0.12)',
        },

        // Status
        status: {
            success: '#34D399',
            warning: '#FBBF24',
            danger: '#F87171',
        },

        // Text
        text: {
            primary: '#F1F5F9',
            secondary: '#94A3B8',
            muted: '#64748B',
            gold: '#D4A017',
            goldLight: '#FFC433',
        },
    },
} as const;
