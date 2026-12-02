export function iraqGreeting(now = new Date()): string {
    const hour = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Baghdad', hour: 'numeric', hourCycle: 'h23' }).format(now));
    if (hour < 5 || hour >= 22) return 'Good Night';
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
}
