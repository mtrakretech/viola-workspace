"""Index source-owned color controls by section; never scan generated assets."""
from pathlib import Path
import json,re
base=Path('src/components/branding')
colors=json.loads((base/'interface-colors.json').read_text())
root='clients__calendar/cc_mtr_1/resources/'
sections={
 'workspace':['src/components/viola','src/components/workspace','src/components/navigation','src/components/Navigation.tsx','src/App.tsx','src/components/overlays','src/components/calendar/WorkspaceAuth.tsx','src/components/onboarding','src/components/ViolaHeader.tsx','src/components/common'],
 'profile':['src/components/profile'], 'ai':['src/components/ai','viola-ai/src'],
 'dashboard':['src/components/feed','src/components/home',root+'js/Pages/Dashboard.tsx'],
 'calendar':['src/components/tools/CalendarModal.tsx',root+'js/Pages/Calendar'], 'tasks':[root+'js/Pages/Tasks'],
 'production':['src/components/production',root+'js/Pages/ProductionTeam'],
 'reports':['src/components/tools/CalendarReports.tsx',root+'js/Pages/Reports'], 'clients':[root+'js/Pages/Clients'],
 'users':[root+'js/Pages/Users'], 'roles':['src/components/roles',root+'js/Pages/Roles'],
 'telegram':[root+'js/Pages/Settings'], 'activity':[root+'js/Pages/ActivityLogs'],
 'logo-brief':['logo-viola/src'], 'social-brief':['src/components/tools/ClientBriefModal.tsx',root+'social-brief/css',root+'views/brief'],
 'branding':['branding-viola/public/dashboard.css','branding-viola/public/dashboard.js'],
 'monthly-report':['clientreport_violakrd/assets/css/app.css'],
 'bio-link':['link-violakrd/src/app/admin','link-violakrd/src/app/globals.css'],
 'reviews':['review_viola/index.html'], 'assets':['src/components/udrive'],
 'inspiration':['src/components/tools/ClientInspirationModal.tsx','src/components/tools/InspirationCard.tsx','src/components/tools/InspirationFormModal.tsx'], 'font-studio':['src/components/fonts']}
index={}
for section,roots in sections.items():
 files=set()
 for name in roots:
  p=Path(name)
  if not p.exists(): raise FileNotFoundError(f'{section}: missing appearance source {name}')
  files.update([p] if p.is_file() else (f for f in p.rglob('*') if f.suffix in ['.tsx','.ts','.css','.php','.html']))
 # Shared styles participate in each consuming app, not every unrelated section.
 shared=[Path('src/index.css')]+list(Path('src/components/common').rglob('*.tsx'))
 if section in ['calendar','dashboard','tasks','production','reports','clients','users','roles','telegram','activity']:shared+=list(Path(root+'css').glob('*.css'))+[Path(root+'js/lib/taskMode.ts'),Path(root+'js/Components/TaskFormFields.tsx')]
 files.update(p for p in shared if p.exists())
 found={}
 for p in sorted(files):
  text=p.read_text()
  tokens=set(re.findall(r'--ui-color-[a-f0-9]{10}|--color-[a-z]+(?:-[0-9]{2,3})?',text))
  for color in re.findall(r'(?:bg|text|border|ring|fill|stroke|from|via|to|shadow|outline|decoration|placeholder|divide)-([a-z]+(?:-[0-9]{2,3})?)',text):tokens.add('--color-'+color)
  for token in tokens & colors.keys():found.setdefault(token,[]).append(str(p))
 index[section]=dict(sorted(found.items()))
(base/'section-color-sources.json').write_text(json.dumps(index,indent=2))
print('Section color ownership:',', '.join(f'{k}={len(v)}' for k,v in index.items()))
