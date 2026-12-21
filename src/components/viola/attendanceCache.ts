import { workspaceRequest } from '../../lib/workspace-request';

// Last answers for Team work time and Manage, kept for this page visit only, so
// both open with data at once and refresh in the background.
const saved = new Map<string, unknown>();
const pending = new Map<string, Promise<any>>();

export const cachedAttendance = <T,>(path: string) => saved.get(path) as T | undefined;

export function loadAttendance(path: string): Promise<any> {
  const running = pending.get(path);
  if (running) return running;
  const request = workspaceRequest(path)
    .then(data => { saved.set(path, data); return data; })
    .finally(() => pending.delete(path));
  pending.set(path, request);
  return request;
}

export const prefetchAttendance = (path: string) => { void loadAttendance(path).catch(() => {}); };
export const forgetAttendance = () => saved.clear();
export const baghdadToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const managePath = (date: string) => 'attendance/manage?' + new URLSearchParams({ date });
