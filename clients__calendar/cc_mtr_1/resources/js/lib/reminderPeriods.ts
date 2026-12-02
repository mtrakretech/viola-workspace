export const reminderPeriods = [
    { id: 'morning', label: 'بەیانی', hours: [5, 6, 7, 8, 9, 10, 11] },
    { id: 'noon', label: 'نیوەڕۆ', hours: [12, 13, 14, 15, 16] },
    { id: 'evening', label: 'ئێوارە', hours: [17, 18, 19] },
    { id: 'night', label: 'شەو', hours: [20, 21, 22, 23, 0, 1, 2, 3, 4] },
];
export function reminderPeriod(hour: number) {
    return reminderPeriods.find(period => period.hours.includes(hour)) ?? reminderPeriods[0];
}
