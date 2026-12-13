import axios from 'axios';
window.axios = axios;

window.axios.defaults.headers.common['X-Requested-With'] = 'XMLHttpRequest';

// A rotated or expired session token answers 419. Fetch a fresh token once and repeat the request, so the person never sees "Page expired".
let refreshing: Promise<void> | null = null;
window.axios.interceptors.response.use(undefined, async (error) => {
    const config = error?.config;
    if (error?.response?.status !== 419 || !config || config.__csrfRetried || config.url?.includes('/workspace/csrf')) throw error;
    config.__csrfRetried = true;
    refreshing ??= axios.get('/clients-calendar/workspace/csrf', { headers: { Accept: 'application/json' }, timeout: 15000 })
        .then(({ data }) => {
            if (typeof data?.token === 'string') {
                window.axios.defaults.headers.common['X-CSRF-TOKEN'] = data.token;
                document.querySelector('meta[name="csrf-token"]')?.setAttribute('content', data.token);
            }
        })
        .finally(() => { refreshing = null; });
    await refreshing;
    if (config.headers) { delete config.headers['X-XSRF-TOKEN']; delete config.headers['X-CSRF-TOKEN']; if (typeof config.headers.delete === 'function') { config.headers.delete('X-XSRF-TOKEN'); config.headers.delete('X-CSRF-TOKEN'); } }
    return window.axios(config);
});
