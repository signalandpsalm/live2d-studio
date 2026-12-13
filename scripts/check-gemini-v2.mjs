import fs from 'node:fs';
import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';
import {PNG} from 'pngjs';
const js=buildSync({entryPoints:['src/engine/webglRenderer.ts'],bundle:true,format:'esm',write:false}).outputFiles[0].text;
const {Live2DWebGLRenderer:R}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const rig=JSON.parse(fs.readFileSync('public/model-gemini-v2/rig.json'));
const renderer=Object.assign(Object.create(R.prototype),{feline:true,head:{},warpDx:new Float32Array(16),warpDy:new Float32Array(16)});
const ids=new Set(rig.parts.map(p=>p.id));
assert.equal(ids.size,rig.parts.length);
for(const p of rig.parts){
 assert(!p.clipBy || ids.has(p.clipBy),p.id);
 assert(!/highlight_|jacket_torso/.test(p.id),p.id);
}
assert(ids.has('arm_L') && ids.has('arm_R') && ids.has('back_hair'));
let frames=0;
for(const meta of rig.parts){
 const b=meta.bounds;
 const tex=PNG.sync.read(fs.readFileSync('public/'+meta.src));
 assert(tex.width && tex.height);
 assert(b.x>=0 && b.y>=0 && b.y+b.h<=rig.canvasHeight && b.x+b.w<=rig.canvasWidth,meta.id);
 const basePositions=[],uvs=[];
 for(let r=0;r<=meta.meshRows;r++) for(let c=0;c<=meta.meshCols;c++){
 const u=c/meta.meshCols,v=r/meta.meshRows;
 basePositions.push(b.x+u*b.w,b.y+v*b.h);uvs.push(u,v);
 }
 for(const t of [-1,-.5,0,.5,1]){
 const deformedPositions=Array(basePositions.length).fill(NaN);
 const params=new Proxy({ParamBodyAngleX:t*15,ParamBodyAngleY:t*10,ParamBodyAngleZ:t*10,ParamBreath:.5},{get:(obj,k)=>obj[k]??0});
 renderer.deformPart({meta,basePositions,uvs,deformedPositions},params,rig,1);
 assert(deformedPositions.every(Number.isFinite),meta.id);
 if(meta.id.startsWith('shoe_'))assert.deepEqual(deformedPositions,basePositions);
 frames++;
 }
}
console.log(rig.parts.length,'textures checked,',frames,'mesh poses passed');
const presets=buildSync({entryPoints:['src/types/live2d.ts'],bundle:true,format:'esm',write:false}).outputFiles[0].text;
const {createDefaultParams,EXPRESSION_PRESETS,VOWEL_PRESETS}=await import('data:text/javascript;base64,'+Buffer.from(presets).toString('base64'));
const defaults=createDefaultParams();
function pose(overrides){
 const params={...defaults,...overrides},states={};
 for(const meta of rig.parts){
  const b=meta.bounds,basePositions=[],uvs=[];
  for(const v of [0,.5,1])for(const u of [0,.5,1]){
   basePositions.push(b.x+u*b.w,b.y+v*b.h);uvs.push(u,v);
  }
  const deformedPositions=basePositions.slice();
  const {opacity}=renderer.deformPart({meta,basePositions,uvs,deformedPositions},params,rig,1);
  assert(deformedPositions.every(Number.isFinite) && Number.isFinite(opacity),meta.id);
  states[meta.id]={opacity,xy:deformedPositions};
 }
 return states;
}
for(const side of ['L','R']){
 let prev=0;
 for(let i=0;i<=100;i++){
  const s=pose({['ParamEye'+side+'Open']:i/100,ParamEyeStarry:1});
  const eye='eye_'+side+'_';
  assert(s[eye+'iris'].opacity>=prev); prev=s[eye+'iris'].opacity;
  if(i===0){
   for(const id of ['iris','sclera','starry','lashes_upper','lashes_lower'])assert.equal(s[eye+id].opacity,0,id);
   assert.equal(s[eye+'closed'].opacity,1);
   assert.equal(s[side==='L'?'eye_R_iris':'eye_L_iris'].opacity,1);
  }
 }
}
for(const preset of [...VOWEL_PRESETS,...EXPRESSION_PRESETS]){
 for(const t of [-1,0,1]){
 const s=pose({...preset.params,ParamAngleX:t*30,ParamAngleY:t*30,ParamAngleZ:t*25,ParamEyeBallX:t,ParamEyeBallY:-t,ParamEarL:t,ParamEarR:-t});
 assert(Math.max(...['closed','pout','cavity'].map(id=>s['mouth_'+id].opacity))>.15,preset.id);
 if(preset.id==='REST')assert.equal(s.mouth_cavity.opacity,0);
 }
}
console.log('202 blink samples,',VOWEL_PRESETS.length,'mouth presets and',EXPRESSION_PRESETS.length,'expressions at three angles passed');
