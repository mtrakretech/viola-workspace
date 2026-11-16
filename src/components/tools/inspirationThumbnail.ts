export function inspirationThumbnail(url: string): string {
  return url.startsWith('/clients-calendar/workspace/inspiration/images/') ? `${url}?thumbnail=1` : url;
}
