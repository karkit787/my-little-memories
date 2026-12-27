const fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,p)=>m._compile(ts.transpileModule(fs.readFileSync(p,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,p);
const {ISO_TIGER_SPRITES,ISO_TIGER_REAR}=require('../src/engine/sprites/isometric.ts');
fs.mkdirSync('artifacts/isometric-artwork',{recursive:true});
fs.writeFileSync('artifacts/isometric-artwork/tiger-grid.json',JSON.stringify({...ISO_TIGER_SPRITES,...Object.fromEntries(Object.entries(ISO_TIGER_REAR).map(([pose,animation])=>[pose+" rear",animation]))}));

