export function formatText(value: string, start: number, end: number, marker: string): { value: string; start: number; end: number } {
    const selected = value.slice(start, end);
    return { value: value.slice(0, start) + marker + selected + marker + value.slice(end), start: start + marker.length, end: end + marker.length };
}
