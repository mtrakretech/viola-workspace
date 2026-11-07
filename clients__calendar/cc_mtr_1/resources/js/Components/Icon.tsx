import { type SVGProps } from 'react';

const paths = {
    edit: 'M16 3l5 5M4 20l4-1L21 6l-4-4L4 15z',
    trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7',
    plus: 'M12 5v14M5 12h14',
    building: 'M4 21V3h12v18M16 9h4v12M8 7h4M8 11h4M8 15h4M9 21v-3h2v3',
    inbox: 'M4 4h16l2 12v4H2v-4zM2 16h6l2 3h4l2-3h6',
    clipboard: 'M9 4H5v17h14V4h-4M9 2h6v4H9zM8 11h8M8 15h6',
    user: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-3a8 8 0 0 1 16 0v3',
    lock: 'M6 10V7a6 6 0 0 1 12 0v3M4 10h16v11H4zM12 14v3',
    send: 'M22 2L9 15M22 2l-8 20-5-7-7-5z',
    ruler: 'M3 16L16 3l5 5L8 21zM12 7l3 3M8 11l3 3',
    layers: 'M12 3L2 8l10 5 10-5zM2 12l10 5 10-5M2 16l10 5 10-5',
    film: 'M3 3h18v18H3zM7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4M7 12h10',
    cube: 'M12 2L3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10M7 4.8l9 5',
    clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2',
    calendar: 'M4 5h16v16H4zM8 3v4M16 3v4M4 10h16',
    check: 'M5 12l4 4L19 6',
    close: 'M6 6l12 12M18 6L6 18',
    menu: 'M3 6h18M3 12h18M3 18h18',
    collapse: 'M4 3v18M20 12H8M12 8l-4 4 4 4',
} as const;

export type IconName = keyof typeof paths;

export default function Icon({ name, size = 18, ...props }: SVGProps<SVGSVGElement> & { name: IconName; size?: number }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="app-icon" aria-hidden="true" {...props}>
            <path d={paths[name]} />
        </svg>
    );
}
