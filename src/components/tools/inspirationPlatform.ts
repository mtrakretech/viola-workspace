export function inspirationPlatform(value: string) {
  try {
    const url = new URL(value.includes('://') ? value : 'https://' + value);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    const host = url.hostname.toLowerCase();
    const platforms = [
      { name: 'Instagram', domains: ['instagram.com'], color: '#f777b5', background: 'linear-gradient(120deg,#833ab430,#fd1d1d24,#fcb04525)' },
      { name: 'Facebook', domains: ['facebook.com', 'fb.watch', 'fb.com'], color: '#75acff', background: '#1877f21c' },
      { name: 'TikTok', domains: ['tiktok.com'], color: '#69f9ef', background: 'linear-gradient(120deg,#25f4ee20,#fe2c5520)' },
      { name: 'Pinterest', domains: ['pinterest.com', 'pin.it'], color: '#ff7584', background: '#e600231c' },
      { name: 'X', domains: ['x.com', 'twitter.com'], color: '#f4f4f5', background: '#ffffff12' },
    ];
    return platforms.find(p => p.domains.some(domain => host === domain || host.endsWith('.' + domain))) ?? null;
  } catch { return null; }
}
