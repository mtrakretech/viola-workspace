export function borderPaths(width: number, height: number) {
    const w = Math.max(2, width - 2), h = Math.max(2, height - 2), r = Math.min(12, w / 2, h / 2);
    return [
        `M 1 ${1 + h / 2} V ${1 + r} Q 1 1 ${1 + r} 1 H ${1 + w - r} Q ${1 + w} 1 ${1 + w} ${1 + r} V ${1 + h / 2}`,
        `M 1 ${1 + h / 2} V ${1 + h - r} Q 1 ${1 + h} ${1 + r} ${1 + h} H ${1 + w - r} Q ${1 + w} ${1 + h} ${1 + w} ${1 + h - r} V ${1 + h / 2}`,
    ];
}
