"""Convert Tailwind arbitrary hex colors; preserve literals used for data or canvas."""
from pathlib import Path
import hashlib,json,re
catalog_path=Path('src/components/branding/interface-colors.json')
catalog=json.loads(catalog_path.read_text())
count=0
for root in ['src','clients__calendar/cc_mtr_1/resources/js','logo-viola/src','viola-ai/src','link-violakrd/src']:
 for path in Path(root).rglob('*.tsx'):
  if '/branding/' in str(path): continue
  source=path.read_text()
  def replace(match):
   global count
   color=match.group(1)
   token='--ui-color-'+hashlib.sha256(color.lower().encode()).hexdigest()[:10]
   catalog[token]=color;count+=1
   return '[var('+token+','+color+')]'
  output=re.sub(r'\[(#[a-fA-F0-9]{6}|#[a-fA-F0-9]{3}|#[a-fA-F0-9]{8})\]',replace,source)
  if output!=source:path.write_text(output)
catalog_path.write_text(json.dumps(catalog,indent=2)+'\n')
print(count,'arbitrary color classes converted;',len(catalog),'defaults retained')
