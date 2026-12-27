import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const cache=new Map();
export async function facts(file){
  if(cache.has(file))return cache.get(file);
  const result={imports:[],mentions:[],inputs:[],browser:false,tier:'default'};cache.set(file,result);
  let source;try{source=await readFile(file,'utf8');}catch{return result;}
  result.tier=/^\/\/ check-tier: (\w+)\s*$/m.exec(source.slice(0,600))?.[1]??'default';
  // Explicit module roots follow imports. Raw inputs (including source read as
  // text) match only the named paths, never their imports or browser edges.
  for(const [,kind,value] of source.matchAll(/^\/\/ check-(module|input): (.+)$/gm)){
    if(kind==='module')result.mentions.push(path.resolve(root,value.trim()));
    else result.inputs.push(value.trim());
  }
  // Documentation such as the runner reference in browser.mjs is not an input.
  source=source.replace(/^[ \t]*\/\/.*$/gm,'');
  result.browser=/from\s*['"]playwright['"]|import\(\s*['"]playwright['"]\s*\)/.test(source);
  const dir=path.dirname(file);
  for(const match of source.matchAll(/(?:from\s*|import\s*\(?\s*)['"](\.{1,2}\/[^'"]+)['"]/g))result.imports.push(path.resolve(dir,match[1]));
  // Files a script reads or serves by path rather than importing.
  for(const match of source.matchAll(/['"`]((?:\.\.\/)?(?:web|scripts|docs|assets|src)\/[^'"`$\s]+\.[a-z]+)['"`]/g)){
    const relative=match[1];result.mentions.push(relative.startsWith('../')?path.resolve(dir,relative):path.resolve(root,relative));
  }
  return result;
}
async function reach(file,seen=new Set()){
  if(seen.has(file))return seen;seen.add(file);
  const own=await facts(file);
  // A mentioned script (a path string it spawns, serves or imports) is followed like an import.
  for(const next of own.mentions){if(/\.m?js$/.test(next))await reach(next,seen);else seen.add(next);}
  for(const next of own.imports)await reach(next,seen);
  return seen;
}
export async function usesBrowser(file){
  for(const dependency of await reach(file))if(/\.m?js$/.test(dependency)&&(await facts(dependency)).browser)return true;
  return false;
}

export async function changedChecks(scripts,changed,browser){
  const absolute=new Set(changed.map(file=>path.resolve(root,file)));
  // The browser loads the whole game, so any game file can affect a browser check.
  const gameChanged=changed.some(file=>file.startsWith('web/v02/')||file==='scripts/serve.mjs'||file==='scripts/site-routes.mjs');
  const selected=[];
  for(const name of scripts){
    const file=path.resolve(root,'scripts',name);
    const reached=await reach(file);
    const {inputs}=await facts(file);
    const readsChanged=inputs.some(pattern=>changed.some(name=>path.matchesGlob(name,pattern)));
    if(readsChanged||(browser.get(name)&&gameChanged)||[...reached].some(file=>absolute.has(file)))selected.push(name);
  }
  return selected;
}
