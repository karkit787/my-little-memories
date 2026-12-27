const fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,p)=>m._compile(ts.transpileModule(fs.readFileSync(p,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,p);
const {ISO_TIGER_FOUNDATION,ISO_TIGER_FOUNDATION_REAR,ISO_TIGER_SPRITES,ISO_TIGER_REAR}=require('../src/engine/sprites/isometricTiger.ts');
fs.mkdirSync('artifacts/tiger-anatomy',{recursive:true});
fs.writeFileSync('artifacts/tiger-anatomy/foundation-grid.json',JSON.stringify({...ISO_TIGER_FOUNDATION,...Object.fromEntries(Object.entries(ISO_TIGER_FOUNDATION_REAR).map(([pose,animation])=>[pose+' rear',animation]))}));

fs.writeFileSync('artifacts/tiger-anatomy/near-grid.json',JSON.stringify(ISO_TIGER_SPRITES));
fs.writeFileSync('artifacts/tiger-anatomy/rear-grid.json',JSON.stringify(ISO_TIGER_REAR));
