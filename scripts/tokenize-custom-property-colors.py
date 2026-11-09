"""Expose literal interface custom-property defaults; preserve names and defaults."""
from pathlib import Path
import hashlib,json,re
catalog_path=Path("src/components/branding/interface-colors.json")
catalog=json.loads(catalog_path.read_text())
roots=[Path("src/index.css"),Path("clients__calendar/cc_mtr_1/resources/css"),Path("clients__calendar/cc_mtr_1/resources/social-brief/css")]
count=0
for root in roots:
 for path in ([root] if root.is_file() else root.rglob("*.css")):
  def convert(match):
   global count
   prefix,color,suffix=match.groups()
   token="--ui-color-"+hashlib.sha256(color.lower().encode()).hexdigest()[:10]
   catalog[token]=color;count+=1
   return prefix+"var("+token+", "+color+")"+suffix
  source=path.read_text()
  output=re.sub(r"(^[ \t]*--[\w-]+:[ \t]*)(#[a-fA-F0-9]{3,8}|rgba?\([^()]*\)|hsla?\([^()]*\))([ \t]*;)",convert,source,flags=re.M)
  if output!=source:path.write_text(output)
catalog_path.write_text(json.dumps(catalog,indent=2)+"\n")
print(count,"custom-property color defaults exposed")
