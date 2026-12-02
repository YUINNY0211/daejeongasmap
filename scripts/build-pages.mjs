// Static-only Pages output. /functions remains at project root for native Functions build.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import crypto from 'node:crypto';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const output=path.join(root,'.pages-dist');
for(const page of ['index.html','notice/index.html'])if(fs.readFileSync(path.join(root,page),'utf8').includes('data-notice-draft='))throw Error('Notice final copy and operator approval are required before publishing.');
if(fs.readFileSync(path.join(root,'index.html'),'utf8').includes('data-calculator-draft='))throw Error('Calculator conditions and operator approval are required before publishing.');
// Never remove/overwrite prior output or backup. Pages builds start in a fresh checkout.
if(fs.existsSync(output))throw Error('Build output already exists; use a fresh checkout. No files were removed.');
const directories=['assets','about','cashback-guide','contact','notice','ops','privacy','sources','terms','updates'];
const files=['index.html','404.html','approved-ui.css','apple-touch-icon.png','citizen-client.js','citizen-page.js','citizen-ui.css','faq.html','fuel-data.js','gas-station-hero.png','manifest.webmanifest','pin-visibility.js','robots.txt','sitemap.xml','ui-config.js','_headers'];
const deny=/\.(?:sqlite(?:-wal|-shm)?|ipynb|zip|xlsx?|csv|py|toml|sql|env)$/i;
fs.mkdirSync(output);
for(const directory of directories)fs.cpSync(path.join(root,directory),path.join(output,directory),{recursive:true,filter:source=>{const relative=path.relative(root,source);if(fs.lstatSync(source).isSymbolicLink()||relative.split(path.sep).some(part=>part.startsWith('.'))||deny.test(relative))throw Error('Forbidden public build input');return true;}});
for(const file of files)fs.copyFileSync(path.join(root,file),path.join(output,file));
// Existing public information pages load these approved manuscripts at runtime.
const manuscripts=['faq.md','about.md','contact.md','notice.md','privacy.md','sources.md','terms.md','notices/current-location.md','notices/ontong-2026-12.md'];
for(const file of manuscripts){const target=path.join(output,'content',file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(path.join(root,'content',file),target);}
const manifest=[];
function walk(directory){for(const entry of fs.readdirSync(directory,{withFileTypes:true})){const file=path.join(directory,entry.name);if(entry.isDirectory())walk(file);else manifest.push({path:path.relative(output,file).replaceAll('\\','/'),sha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')});}}
walk(output);
if(manifest.some(row=>/^(?:functions|workers|scripts|tests|docs|migrations|\.git|\.local-backups|\.wrangler)(?:\/|$)/.test(row.path)||(row.path.startsWith('content/')&&!manuscripts.includes(row.path.slice(8)))))throw Error('Private input escaped static allowlist');
const records=path.join(root,'.local-backups/ops-production-activation');fs.mkdirSync(records,{recursive:true});
const stamp=new Date().toISOString().replace(/[:.]/g,'-');
fs.writeFileSync(path.join(records,'static-manifest-'+stamp+'.json'),JSON.stringify({output:'.pages-dist',functions:'project-root/functions',files:manifest,deployed:false},null,2));
console.log('Prepared '+manifest.length+' static files; server source, migrations, tests and originals excluded. No deployment.');
