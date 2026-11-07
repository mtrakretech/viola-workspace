const timeZone = 'Asia/Baghdad';

export const baghdadDateTime = (value: string | Date) => new Intl.DateTimeFormat('en-GB', {
  timeZone, dateStyle: 'medium', timeStyle: 'short',
}).format(new Date(value));

export const baghdadInput = (value: string | null) => value
  ? new Intl.DateTimeFormat('sv-SE', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).format(new Date(value)).replace(' ', 'T')
  : '';

// Iraq has observed UTC+03:00 year-round since 2008. Store deadlines in UTC.
export const baghdadDeadline = (value: string) => value ? new Date(`${value}:00+03:00`).toISOString() : null;

export const baghdadYear = () => new Intl.DateTimeFormat('en', { timeZone, year: 'numeric' }).format(new Date());
