import { router } from '@inertiajs/react';
import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useRef } from 'react';

const DirtyContext = createContext<(key: string, dirty: boolean) => void>(() => {});

export function UnsavedChangesGuard({ children }: PropsWithChildren) {
    const dirty = useRef(new Set<string>());
    const setDirty = useCallback((key: string, value: boolean) => {
        value ? dirty.current.add(key) : dirty.current.delete(key);
    }, []);
    useEffect(() => {
        const unload = (event: BeforeUnloadEvent) => {
            if (dirty.current.size) { event.preventDefault(); event.returnValue = ''; }
        };
        window.addEventListener('beforeunload', unload);
        const remove = router.on('before', event => {
            // A row save must not be blocked by dirty fields on other rows.
            const visit = event.detail.visit;
            const leaving = visit.method === 'get' || visit.url.pathname === '/clients-calendar/logout';
            const changingPlanWithDirtyRows = visit.url.pathname.endsWith('/plan') && [...dirty.current].some(key => key.startsWith('row-'));
            if ((leaving || changingPlanWithDirtyRows) && dirty.current.size && !window.confirm('You have unsaved production changes. Continue without saving them?')) return false;
        });
        return () => { window.removeEventListener('beforeunload', unload); remove(); };
    }, []);
    return <DirtyContext.Provider value={setDirty}>{children}</DirtyContext.Provider>;
}

export function useDirtyProductionForm(key: string, isDirty: boolean) {
    const setDirty = useContext(DirtyContext);
    useEffect(() => { setDirty(key, isDirty); return () => setDirty(key, false); }, [key, isDirty, setDirty]);
}
