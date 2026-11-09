"""Move literal CSS colors into overridable variables without changing defaults.
ponytail: CSS stylesheets only; inline/chart colors require component-level conversion.
"""
from pathlib import Path
import re, json
roots = [Path('src'), Path('clients__calendar/cc_mtr_1/resources/css'), Path('logo-viola/src'), Path('viola-ai/src/app'), Path('link-violakrd/src/app'), Path('branding-viola/public/dashboard.css'), Path('clientreport_violakrd/assets/css/app.css'), Path('clients__calendar/cc_mtr_1/resources/social-brief/css')]
catalog_file = Path('src/components/branding/interface-colors.json')
catalog = json.loads(catalog_file.read_text()) if catalog_file.exists() else {}
pattern = re.compile(r'(?<![\w-])#[0-9a-fA-F]{8}\b|(?<![\w-])#[0-9a-fA-F]{6}\b|(?<![\w-])#[0-9a-fA-F]{3}\b|rgba?\([^()]*\)')
for root in roots:
    for path in ([root] if root.is_file() else sorted(root.rglob('*.css'))):
        source = path.read_text()
        def convert(match):
            color = match.group()
            # Existing fallback values and custom-property defaults stay explicit.
            before = source[max(0, match.start()-100):match.start()]
            line = source[source.rfind('\n',0,match.start())+1:match.start()]
            selector = source[source.rfind('}',0,match.start())+1:source.rfind('{',0,match.start())]
            if path.as_posix() == 'clientreport_violakrd/assets/css/app.css' and '.pdf-' in selector and '.pdf-loading' not in selector: return color
            if re.match(r'\s*--[\w-]+\s*:',line) or 'var(' in before[before.rfind(';')+1:]:
                return color
            import hashlib
            token = '--ui-color-' + hashlib.sha256(color.lower().encode()).hexdigest()[:10]
            catalog[token] = color
            return 'var('+token+', '+color+')'
        output = pattern.sub(convert,source)
        if output != source: path.write_text(output)
Path('src/components/branding/interface-colors.json').write_text(json.dumps(catalog,indent=2)+'\n')
print(f'{len(catalog)} interface color defaults catalogued')
