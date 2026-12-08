export function inspirationPlatform(value: string) {
  try {
    const url = new URL(value.includes('://') ? value : 'https://' + value);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    const host = url.hostname.toLowerCase();
    const platforms = [
      { name: 'Instagram', domains: ['instagram.com'] },
      { name: 'Facebook', domains: ['facebook.com', 'fb.watch', 'fb.com'] },
      { name: 'TikTok', domains: ['tiktok.com'] },
      { name: 'Pinterest', domains: ['pinterest.com', 'pin.it'] },
      { name: 'X', domains: ['x.com', 'twitter.com'] },
    ];
    return platforms.find(p => p.domains.some(domain => host === domain || host.endsWith('.' + domain))) ?? null;
  } catch { return null; }
}
