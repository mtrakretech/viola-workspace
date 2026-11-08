/// <reference types="vite/client" />
export const basePath = import.meta.env.BASE_URL === '/' && location.pathname.startsWith('/logo-brief/')
  ? '/logo-brief' : import.meta.env.BASE_URL.replace(/\/$/, '');
export const appPath = (path: string) => `${basePath}${path}`;
