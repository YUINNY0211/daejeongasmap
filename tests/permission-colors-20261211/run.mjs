import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {execFileSync} from 'node:child_process';
const here=path.dirname(fileURLToPath(import.meta.url)),repo=path.resolve(here,'../..'),root=path.resolve(process.env.APPROVED_SOURCE_DIR||repo),url=new URL(process.env.APPROVED_TEST_URL||'http://127.0.0.1:8844/'),output=path.join(repo,'.local-backups/permission-colors-regression');
if(!['127.0.0.1','localhost','[::1]'].includes(url.hostname)||url.pathname!=='/')throw Error('Use the existing loopback preview only');
const requested=process.argv[2]||'all',suites=['permissions','surface','colors','same-page'];if(requested!=='all'&&!suites.includes(requested))throw Error('Unknown suite');fs.mkdirSync(output+'/before/assets',{recursive:true});fs.copyFileSync(here+'/before.css',output+'/before/assets/mobile-map-controls.css');fs.copyFileSync(root+'/assets/mobile-map-controls.css',output+'/colors.css');
for(const suite of requested==='all'?suites:[requested]){
 let code=fs.readFileSync(suite==='colors'||suite==='same-page'?repo+'/tests/approved-20261211/original/'+suite+'.mjs':here+'/'+suite+'.mjs','utf8');
 code=code.replaceAll('.local-backups/menu-colors-20261211','__RESULT_ROOT__').replaceAll('.local-backups/permission-colors-20261211','__RESULT_ROOT__').replaceAll('.local-backups/mobile-polish-20261207/source/.pages-dist-v3','__SOURCE_ROOT__').replaceAll('__RESULT_ROOT__',output.replaceAll('\\','/')).replaceAll('__SOURCE_ROOT__',root.replaceAll('\\','/')).replaceAll('http://127.0.0.1:8844',url.origin);
 if(suite==='colors')code=code.replaceAll('rgb(119, 179, 148)','rgb(101, 201, 156)').replace("selected?'rgb(255, 255, 255)':'rgb(23, 77, 54)'","'rgb(23, 77, 54)'");
 if(process.env.PLAYWRIGHT_MODULE)code=code.replaceAll('C:/Users/MUN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright',process.env.PLAYWRIGHT_MODULE.replaceAll('\\','/'));
 if(process.env.CHROME_PATH)code=code.replaceAll('C:/Program Files/Google/Chrome/Application/chrome.exe',process.env.CHROME_PATH.replaceAll('\\','/'));
 const file=output+'/'+suite+'.mjs';fs.writeFileSync(file,code);execFileSync(process.execPath,['--check',file],{stdio:'inherit',windowsHide:true});
 if(!process.argv.includes('--prepare-only'))execFileSync(process.execPath,[file,'after'],{cwd:repo,stdio:'inherit',windowsHide:true});
}
