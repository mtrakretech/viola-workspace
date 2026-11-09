"""Mark literal leaf controls only; exclude Blade expressions and client records."""
from pathlib import Path
import re,json,hashlib
p=Path('src/components/branding/interface-copy.json');catalog=json.loads(p.read_text());count=0
paths=list(Path('clients__calendar/cc_mtr_1/resources/views/brief').glob('*.blade.php'))+[Path('branding-viola/public/index.php'),Path('clientreport_violakrd/index.html')]
for path in paths:
 def mark(m):
  global count
  tag,attrs,value,closing=m.groups()
  if tag!=closing or 'data-ui-copy' in attrs or any(x in value for x in ['{','}','@','<?']):return m[0]
  text=' '.join(value.split())
  if not text or len(text)>500:return m[0]
  key='copy-'+hashlib.sha256((str(path)+':'+text).encode()).hexdigest()[:12]
  catalog[key]={'text':text,'file':str(path)};count+=1
  return '<'+tag+attrs+' data-ui-copy="'+key+'">'+value+'</'+tag+'>'
 source=re.sub(r'<(h[1-6]|p|button|label|legend|summary)([^<>]*)>([^<>]+)</(h[1-6]|p|button|label|legend|summary)>',mark,path.read_text());path.write_text(source)
p.write_text(json.dumps(catalog,indent=2));print(count,'embedded static text controls added')
