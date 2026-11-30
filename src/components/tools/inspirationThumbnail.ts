export function inspirationThumbnail(url: string): string {
  return url.startsWith('/clients-calendar/workspace/inspiration/images/') ? `${url}${url.includes('?') ? '&' : '?'}thumbnail=1` : url;
}
