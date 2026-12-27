const fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,p)=>m._compile(ts.transpileModule(fs.readFileSync(p,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,p);
const {ISO_TIGER_SPRITES,ISO_TIGER_REAR}=require('../src/engine/sprites/isometric.ts');
const directory=process.argv[2]||'artifacts/isometric-artwork';
fs.mkdirSync(directory,{recursive:true});
fs.writeFileSync(directory+'/tiger-grid.json',JSON.stringify({...ISO_TIGER_SPRITES,...Object.fromEntries(Object.entries(ISO_TIGER_REAR).map(([pose,animation])=>[pose+" rear",animation]))}));

