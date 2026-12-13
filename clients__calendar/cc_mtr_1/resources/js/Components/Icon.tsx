import { type SVGProps } from 'react';

const paths = {
    printer: 'M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1',
    more: 'M12 5h.01M12 12h.01M12 19h.01',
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
    keyboard: 'M3 6h18v12H3zM6 9h.01M9 9h.01M12 9h.01M15 9h.01M18 9h.01M6 12h.01M9 12h.01M12 12h.01M15 12h.01M18 12h.01M7 15h10',
    back: 'M19 12H5M12 5l-7 7 7 7',
    layers: 'M12 3L2 8l10 5 10-5zM2 12l10 5 10-5M2 16l10 5 10-5',
    film: 'M3 3h18v18H3zM7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4M7 12h10',
    video: 'M3 6h13v12H3zM16 10l5-3v10l-5-3z',
    cube: 'M12 2L3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10M7 4.8l9 5',
    clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2',
    calendar: 'M4 5h16v16H4zM8 3v4M16 3v4M4 10h16',
    check: 'M5 12l4 4L19 6',
    bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
    refresh: 'M20 7v5h-5M20 12a8 8 0 1 0-2.4 5.7',
    close: 'M6 6l12 12M18 6L6 18',
    menu: 'M3 6h18M3 12h18M3 18h18',
    collapse: 'M4 3v18M20 12H8M12 8l-4 4 4 4',
    pointer: 'M5 3l14 10-7 1-3 6z',
    hand: 'M8 12V5a2 2 0 0 1 4 0v5-6a2 2 0 0 1 4 0v7-4a2 2 0 0 1 4 0v7c0 5-3 8-8 8H9c-2 0-4-1-5-3l-2-4a2 2 0 0 1 3-2z',
    text: 'M4 4h16v16H4zM8 8h8M12 8v8M10 16h4',
    image: 'M3 4h18v16H3zM7 14l3-3 3 3 2-2 4 4M8 8h.01',
    link: 'M10 13a4 4 0 0 0 6 .5l4-4a4 4 0 0 0-6-6l-2 2M14 11a4 4 0 0 0-6-.5l-4 4a4 4 0 0 0 6 6l2-2',
    note: 'M4 3h16v13l-5 5H4zM15 21v-5h5',
    comment: 'M4 4h16v13H9l-5 4z',
    scissors: 'M6 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6M6 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6M8 7l12 13M8 17L20 4',
    undo: 'M9 7L4 12l5 5M4 12h10a5 5 0 0 1 0 10',
    redo: 'M15 7l5 5-5 5M20 12H10a5 5 0 0 0 0 10',
    list: 'M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01',
    play: 'M7 4v16l13-8z',
    audio: 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0M21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    external: 'M14 3h7v7M10 14L21 3M19 14v7H3V5h7',
    download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
    file: 'M6 3h8l5 5v13H6zM14 3v5h5M9 13h6M9 17h6',
    'chevron-left': 'M14.5 5.5L8 12l6.5 6.5',
    'chevron-right': 'M9.5 5.5L16 12l-6.5 6.5',
} as const;

export type IconName = keyof typeof paths;

export default function Icon({ name, size = 18, ...props }: SVGProps<SVGSVGElement> & { name: IconName; size?: number }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="app-icon" aria-hidden="true" {...props}>
            <path d={paths[name]} />
        </svg>
    );
}
