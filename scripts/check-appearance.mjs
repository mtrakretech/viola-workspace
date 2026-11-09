import {spawnSync} from 'node:child_process';
const checks=[
 'check-monthly-runtime-copy.cjs',
 'check-branding-copy-runtime.cjs',
 'check-report-copy-runtime.cjs',
 'check-branding-dynamic-controls.cjs',
 'check-appearance-overlay-owners.cjs',
 'check-overlay-colors.cjs',
 'check-appearance-color-validation.cjs',
 'check-appearance-preview.cjs',
 'check-appearance-save-lock.cjs',
 'check-appearance-attribute-observers.cjs',
 'check-auth-appearance.cjs',
 'check-appearance-observer-cleanup.cjs','check-appearance-read-race.cjs','check-embedded-section.cjs','check-color-tokens.mjs','check-interface-copy.mjs','check-section-color-sources.mjs',
 'check-copy-section-routing.cjs','check-appearance-scope.cjs','check-embedded-copy.mjs',
 'check-document-theme-isolation.mjs','check-social-brief-build.mjs','check-brief-translations.cjs','check-custom-property-colors.mjs','check-task-mode-colors.cjs'
];
for(const check of checks){
 const result=spawnSync(process.execPath,['scripts/'+check],{stdio:'inherit'});
 if(result.error)throw result.error;
 if(result.status!==0)process.exit(result.status??1);
}
const coverage=spawnSync(process.execPath,['scripts/audit-interface-copy-coverage.cjs','--check'],{stdio:'inherit'});if(coverage.status!==0)process.exit(coverage.status??1);
const conditional=spawnSync(process.execPath,['scripts/catalog-conditional-interface-copy.cjs','--check'],{stdio:'inherit'});if(conditional.status!==0)process.exit(conditional.status??1);
const fragments=spawnSync(process.execPath,['scripts/repair-fragment-defaults.cjs','--check'],{stdio:'inherit'});if(fragments.status!==0)process.exit(fragments.status??1);
console.log('Appearance source/runtime checks passed; browser coverage is a separate gate.');
