import { router } from '@inertiajs/react';
import axios from 'axios';
import { useEffect, useState } from 'react';

// Keep the current tracker usable when the backend returns an HTML error page.
// Only GET requests can be retried here: an interrupted save may have committed.
export default function ProductionRequestFeedback() {
    const [failure, setFailure] = useState<{ retryUrl: string } | null>(null);
    const [retrying, setRetrying] = useState(false);

    useEffect(() => {
        const failedRequest = (url?: string, method?: string) => {
            if (!url || method?.toLowerCase() !== 'get') return false;
            const target = new URL(url, window.location.origin);
            if (target.origin !== window.location.origin || !/^\/clients-calendar\/production-team(?:\/|$)/.test(target.pathname)) return false;
            setFailure({ retryUrl: target.href });
            return true;
        };
        const removeInvalid = router.on('invalid', event => {
            const { response } = event.detail;
            if (response.status >= 500 && failedRequest(response.config.url, response.config.method)) return false;
        });
        const removeException = router.on('exception', event => {
            const error = event.detail.exception;
            if (axios.isAxiosError(error) && !error.response && failedRequest(error.config?.url, error.config?.method)) return false;
        });
        const removeSuccess = router.on('success', () => setFailure(null));
        return () => { removeInvalid(); removeException(); removeSuccess(); };
    }, []);

    if (!failure) return null;
    return <div className="production-request-error" role="alert">
        <p>Production Team could not be loaded. Your current page is still available. Please try again.</p>
        <button type="button" className="btn btn-secondary" disabled={retrying} onClick={() => {
            setRetrying(true);
            router.get(failure.retryUrl, {}, { preserveScroll: true, preserveState: true, onFinish: () => setRetrying(false) });
        }}>{retrying ? 'Retrying…' : 'Try again'}</button>
    </div>;
}
