import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';
async function load(file){
 const module=buildSync({entryPoints:[file],bundle:true,format:'esm',write:false}).outputFiles[0];
 return import('data:text/javascript;base64,'+Buffer.from(module.contents).toString('base64'));
}
const {estimateSpeech}=await load('src/engine/speechAudio.ts');
const {speechShape,speechVertex}=await load('src/engine/speechShape.ts');
for(const rate of [44100,48000]){
 function sample(peaks,rms=.11){
  const db=Float32Array.from({length:512},(_,i)=>Math.max(-95,...peaks.map(f=>-24-((i*rate/1024-f)/29)**2)));
  const s=estimateSpeech(db,rate/1024,rms);
  return speechShape(s.open,s.form,s.funnel,s.pucker);
 }
 const [a,i,u,e,o]=[[730,1200],[320,2450],[370,1270],[510,1880],[500,900]].map(p=>sample(p));
 console.log(rate,[a,i,u,e,o].map(v=>[v.width.toFixed(1),v.height.toFixed(1)]));
 assert(a.height>e.height && e.height>i.height);
 assert(i.width>e.width && e.width>a.width && a.width>o.width);
 assert(o.height>u.height*1.5);
 assert.equal(sample([],0).alpha,0);
 assert(sample([5200,5400,5600]).height<i.height);
}
for(let n=0;n<=100;n++){
 const t=n/100;
 const shape=speechShape(t,1-2*t,t,t);
 for(let j=0;j<=20;j++){
  const u=j/20;
  const [,top]=speechVertex('mouth_cavity',u,0,shape,1);
  const [,bottom]=speechVertex('mouth_cavity',u,1,shape,1);
  assert(top<bottom);
 }
}
console.log('Speech shape checks passed');
