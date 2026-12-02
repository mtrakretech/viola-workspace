/** Calendar dates are local dates, calculated in UTC to avoid DST shifts. */
export function monthlyTaskDates(month: string, weekdays: number[]): string[] {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(month) || !weekdays.length) return [];
    const [year, m] = month.split('-').map(Number);
    const count = new Date(Date.UTC(year, m, 0)).getUTCDate();
    return Array.from({ length: count }, (_, i) => new Date(Date.UTC(year, m - 1, i + 1)))
        .filter(date => weekdays.includes(date.getUTCDay()))
        .map(date => date.toISOString().slice(0, 10));
}
