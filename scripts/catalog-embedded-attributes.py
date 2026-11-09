"""Index literal interface attributes; preserve values and all dynamic expressions."""
from pathlib import Path
import re,json,hashlib
p=Path('src/components/branding/interface-copy.json');catalog=json.loads(p.read_text());count=0
paths=[Path('branding-viola/public/index.php'),Path('clientreport_violakrd/index.html')]+list(Path('clients__calendar/cc_mtr_1/resources/views/brief').glob('*.blade.php'))
for path in paths:
 def mark(m):
  global count
  tag=m[0]
  if '<?' in tag or '{{' in tag:return tag
  extra=[]
  for attr,value in re.findall(r'(?<![w-])(placeholder|aria-label|title)="([^"<>]*)"',tag):
   if not value or len(value)>500 or 'data-ui-'+attr+'=' in tag:continue
   key='copy-'+hashlib.sha256((str(path)+':'+attr+':'+value).encode()).hexdigest()[:12]
   catalog[key]={'text':value,'file':str(path),'attribute':attr}
   extra.append(' data-ui-'+attr+'="'+key+'"');count+=1
  end=2 if tag.endswith('/>') else 1
  return tag[:-end]+''.join(extra)+tag[-end:]
 source=re.sub(r'<[a-zA-Z][^<>]*>',mark,path.read_text());path.write_text(source)
p.write_text(json.dumps(catalog,indent=2));print(count,'embedded attribute controls added')
