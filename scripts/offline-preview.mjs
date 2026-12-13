import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
let html=fs.readFileSync('dist/index.html','utf8');
const read=file=>fs.readFileSync('dist/'+file,'utf8');
let js=read(html.match(/src="([^"]+\.js)"/)[1]);
const css=read(html.match(/href="([^"]+\.css)"/)[1]);
for(const path of ['./model-gemini-v2/rig.json','./model-gpt/rig.json','./model-claude/rig.json','./model-grok/rig.json','./model/rig.json']){
 const rig=JSON.parse(read(path));
 for(const part of rig.parts){
  part.src='data:image/png;base64,'+fs.readFileSync('dist/'+part.src).toString('base64');
 }
 if(!js.includes(JSON.stringify(path)))throw Error(path);
 js=js.replace(JSON.stringify(path),()=> 'URL.createObjectURL(new Blob(['+JSON.stringify(JSON.stringify(rig))+'],{type:"application/json"}))');
}
html=html.replace(/<script type="module".*?<\/script>/,'').replace(/<link rel="stylesheet".*?>/,()=>'<style>'+css+'</style>').replace('</body>',()=>'<script type="module">'+js.replaceAll('</script','<\\/script')+'</script></body>');
fs.writeFileSync('Gemini-Studio.html',html);
