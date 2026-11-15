export function navigationStretch(from: { left: number; width: number }, to: { left: number; width: number }) {
    const left = Math.min(from.left, to.left);
    return [
        { left: `${from.left}px`, width: `${from.width}px`, offset: 0, easing: 'cubic-bezier(.3,0,.25,1)' },
        { left: `${left}px`, width: `${Math.max(from.left + from.width, to.left + to.width) - left}px`, offset: 0.45, easing: 'cubic-bezier(.16,1,.3,1)' },
        { left: `${to.left}px`, width: `${to.width}px`, offset: 1 },
    ];
}
