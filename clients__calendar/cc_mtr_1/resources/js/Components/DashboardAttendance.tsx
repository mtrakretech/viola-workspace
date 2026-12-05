import { useEffect, useState } from 'react';
import { Clock, Fingerprint } from 'lucide-react';

type Attendance = {
    state: 'ready' | 'unlinked' | 'missing';
    date: string;
    arrival?: string | null;
    departure?: string | null;
};

const weekdays = ['یەکشەممە', 'دووشەممە', 'سێشەممە', 'چوارشەممە', 'پێنجشەممە', 'هەینی', 'شەممە'];

function formatAttendanceDate(date: string) {
    const day = new Date(date + 'T12:00:00Z');
    return `${weekdays[day.getUTCDay()]} ${day.getUTCDate()}/${day.getUTCMonth() + 1}`;
}

const digits = new Intl.NumberFormat('en-US-u-nu-latn', { useGrouping: false });
const minutes = new Intl.NumberFormat('en-US-u-nu-latn', { minimumIntegerDigits: 2 });

function punchTime(timestamp?: string | null) {
    if (!timestamp) return 'تۆمار نەکراوە';
    const hour = Number(timestamp.slice(11, 13));
    const minute = Number(timestamp.slice(14, 16));
    return `${digits.format(hour % 12 || 12)}:${minutes.format(minute)} ${hour < 12 ? 'بەیانی' : 'ئێوارە'}`;
}

function arrivalMessage(timestamp?: string | null) {
    if (!timestamp) return 'هێشتا هاتنت تۆمار نەکراوە';
    const arrival = timestamp.slice(11, 16);
    if (arrival <= '10:00') return 'لە کاتی خۆیدا هاتیت، دەست خۆش!';
    if (arrival < '10:11') return 'کەمێک دواکەوتیت، بەهێز دەست پێ بکە!';
    return 'دواکەوتیت، سبەی زووتر وەرە!';
}

export default function DashboardAttendance() {
    const [attendance, setAttendance] = useState<Attendance | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        let timer: ReturnType<typeof setTimeout>;
        async function refresh() {
            try {
                const response = await fetch(new URL('./workspace/attendance/today', window.location.href), {
                    headers: { Accept: 'application/json' },
                    signal: controller.signal,
                    cache: 'no-store',
                });
                if (!response.ok) throw new Error('Attendance unavailable');
                const data: Attendance = await response.json();
                if (controller.signal.aborted) return;
                setAttendance(data);
                setFailed(false);
            } catch {
                if (controller.signal.aborted) return;
                setAttendance(null);
                setFailed(true);
            }
            timer = setTimeout(refresh, 60000);
        }
        void refresh();
        return () => {
            controller.abort();
            clearTimeout(timer);
        };
    }, []);

    const ready = attendance?.state === 'ready';
    const headline = failed ? 'کاتی دەوام بەردەست نییە' :
        attendance?.state === 'unlinked' ? 'داوا لە بەڕێوەبەر بکە هەژمارەکەت بپەیوەستێنێت' :
        attendance?.state === 'missing' ? 'هەژماری دەوامەکەت نەدۆزرایەوە' :
        ready ? arrivalMessage(attendance.arrival) : 'کاتی دەوام بار دەکرێت…';

    return <section className="dashboard-attendance" lang="ckb" dir="rtl" aria-label="دەوام و پەنجەمۆر">
        <header className="dashboard-attendance-header">
            <span className="dashboard-attendance-fingerprint"><Fingerprint size={22} aria-hidden="true" /></span>
            <div>
                <strong role="status">{headline}</strong>
                {attendance?.date && <time dateTime={attendance.date}>
                    {formatAttendanceDate(attendance.date)}
                </time>}
            </div>
        </header>
        <div className="dashboard-attendance-details">
            <dl>
                <div className="dashboard-attendance-shift"><dt>کاتی دەوام</dt><dd><Clock size={18} aria-hidden="true" /><bdi>10 بەیانی</bdi> – <bdi>6 ئێوارە</bdi></dd></div>
                <div><dt>هاتن</dt><dd><Fingerprint size={18} style={{ color: "#86d6a2" }} aria-hidden="true" /><bdi>{ready ? punchTime(attendance.arrival) : '—'}</bdi></dd></div>
                <div><dt>ڕۆیشتن</dt><dd><Fingerprint size={18} style={{ color: "#ef929e" }} aria-hidden="true" /><bdi>{ready ? punchTime(attendance.departure) : '—'}</bdi></dd></div>
            </dl>
        </div>
    </section>;
}
