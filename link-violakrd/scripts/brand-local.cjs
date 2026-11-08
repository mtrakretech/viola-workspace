const mysql = require('mysql2/promise');

(async () => {
  const url = new URL(process.env.DATABASE_URL);
  if (url.hostname !== '127.0.0.1' || url.pathname !== '/link_viola_local') throw new Error('Local database only');
  const c = await mysql.createConnection(process.env.DATABASE_URL);
  try {
    const [rows] = await c.execute('SELECT profile_data FROM profiles WHERE profile_key=?', ['default']);
    const p = JSON.parse(rows[0].profile_data);
    p.title = 'Viola Agency';
    p.description = 'Branding, design & digital experiences. Built to make your business stand out.';
    p.avatar = '/viola-logo.png';
    Object.assign(p.copy, { brandName: 'VIOLA', brandTag: 'CREATIVE AGENCY', kicker: 'LET’S CREATE SOMETHING', sectionTitle: 'Connect with Viola', footerText: 'Good things start with a conversation.', footerBrand: 'VIOLA' });
    for (const key of Object.keys(p.visibility)) p.visibility[key] = true;
    p.seo = { title: 'Viola Agency | Official Links', description: p.description, image: '', favicon: '', keywords: 'Viola Agency, branding, design, digital, Kurdistan' };
    Object.assign(p.theme, { page: '#ecebe7', panel: '#fafaf7', button: '#ffffff', text: '#22231f', muted: '#62645c', accent: '#526044', line: '#dedfd5', iconBg: '#eff0e8', iconText: '#3f4c33', accentSoft: '#e5e9dc', avatarBg: '#f0f0e8', cardBorder: '#ffffff', glow1: '#e0e4d4', glow2: '#d3d5ca', browserTheme: '#526044', radius: 28, width: 480, linkRadius: 18, shadow: 12, customFonts: [] });
    for (const style of Object.values(p.theme.typography)) Object.assign(style, { font: 'sans', size: 0, weight: 0, letterSpacing: 0, lineHeight: 0 });
    p.links = [
      ['Website', 'Our work, services & story', 'https://violakrd.com', 'website'],
      ['Instagram', 'Ideas, projects & behind the scenes', 'https://www.instagram.com/violakrd/', 'instagram'],
      ['Facebook', 'Latest from the agency', 'https://www.facebook.com/violakrd', 'facebook'],
      ['WhatsApp', 'Let’s talk about your next project', 'https://wa.me/9647506879797', 'whatsapp'],
    ].map(([title, subtitle, url, icon]) => ({ title, subtitle, url, value: url, kind: 'link', icon, enabled: true }));
    await c.execute('UPDATE profiles SET profile_data=? WHERE profile_key=?', [JSON.stringify(p), 'default']);
    console.log('Local Viola profile updated');
  } finally { await c.end(); }
})().catch(error => { console.error(error.code || error.message); process.exitCode = 1; });
