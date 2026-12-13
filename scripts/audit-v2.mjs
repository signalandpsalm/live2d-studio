import fs from 'node:fs';
import {PNG} from 'pngjs';
import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';
const load=async file=>import('data:text/javascript;base64,'+Buffer.from(buildSync({entryPoints:[file],bundle:true,format:'esm',write:false}).outputFiles[0].text).toString('base64'));
const {Live2DWebGLRenderer:R}=await load('src/engine/webglRenderer.ts');
const {createDefaultParams}=await load('src/types/live2d.ts');
const renderer=Object.assign(Object.create(R.prototype),{feline:true,head:{},warpDx:new Float32Array(16),warpDy:new Float32Array(16)});
const rig=JSON.parse(fs.readFileSync('public/model-gemini-v2/rig.json'));
const parts=rig.parts.map(meta=>{
 const {x,y,w,h}=meta.bounds,basePositions=[],uvs=[];
 for(let j=0;j<=meta.meshRows;j++)for(let i=0;i<=meta.meshCols;i++){
  const u=i/meta.meshCols,v=j/meta.meshRows;
  basePositions.push(x+u*w,y+v*h);uvs.push(u,v);
 }
 return {meta,basePositions,uvs,deformedPositions:basePositions.slice(),tex:PNG.sync.read(fs.readFileSync('public/'+meta.src))};
});
// Rasterize the deformed mesh, including alpha masks, without requiring a GPU.
const W=rig.canvasWidth,H=rig.canvasHeight;
function frame(params){
 const out=new PNG({width:W,height:H}), masks=new Map();
 for(const part of parts){
  const {meta,tex,deformedPositions:xy,uvs}=part;
  const {opacity}=renderer.deformPart(part,params,rig,1);
  if(opacity<=0)continue;
  const mask=meta.clipBy?masks.get(meta.clipBy):null;
  const dst=parts.some(p=>p.meta.clipBy===meta.id)?new Uint8Array(W*H):null;
  if(dst)masks.set(meta.id,dst);
  function tri(a,b,c){
   const ax=xy[a],ay=xy[a+1],bx=xy[b]-ax,by=xy[b+1]-ay,cx=xy[c]-ax,cy=xy[c+1]-ay;
   const det=bx*cy-cx*by;
   if(Math.abs(det)<1e-6)return;
   const x0=Math.max(0,Math.floor(ax+Math.min(0,bx,cx))),x1=Math.min(W,Math.ceil(ax+Math.max(0,bx,cx)));
   const y0=Math.max(0,Math.floor(ay+Math.min(0,by,cy))),y1=Math.min(H,Math.ceil(ay+Math.max(0,by,cy)));
   for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const dx=x+.5-ax,dy=y+.5-ay,s=(dx*cy-dy*cx)/det,t=(dy*bx-dx*by)/det,r=1-s-t;
    if(s<0||t<0||r<0)continue;
    const index=y*W+x;
    if(mask&&!mask[index])continue;
    const u=Math.min(tex.width-1,Math.floor(tex.width*(uvs[a]*r+uvs[b]*s+uvs[c]*t)));
    const v=Math.min(tex.height-1,Math.floor(tex.height*(uvs[a+1]*r+uvs[b+1]*s+uvs[c+1]*t)));
    const k=4*(v*tex.width+u),i=4*index,alpha=tex.data[k+3]*opacity/255;
    if(alpha<.02)continue;
    if(dst && alpha>.1)dst[index]=1;
    const old=out.data[i+3]/255*(1-alpha);
    for(let ch=0;ch<3;ch++)out.data[i+ch]=(tex.data[k+ch]*alpha+out.data[i+ch]*old)/(alpha+old);
    out.data[i+3]=Math.round((alpha+old)*255);
   }
  }
  const n=(meta.meshCols+1)*2;
  for(let j=0;j<meta.meshRows;j++)for(let i=0;i<meta.meshCols;i++){
   const a=j*n+i*2;tri(a,a+2,a+n);tri(a+2,a+n+2,a+n);
  }
 }
 return out;
}
function components(img){
 const seen=new Uint8Array(W*H),queue=new Int32Array(W*H),list=[];
 for(let i=0;i<seen.length;i++){
  if(seen[i]||img.data[4*i+3]<65)continue;
  let n=1;queue[0]=i;seen[i]=1;
  for(let j=0;j<n;j++)for(const d of [-W-1,-W,-W+1,-1,1,W-1,W,W+1]){
   const k=queue[j]+d;
   if(k>=0 && k<seen.length&&!seen[k]&&img.data[4*k+3]>=65){queue[n++]=k;seen[k]=1;}
  }
  if(n>=14)list.push([n,i%W,Math.floor(i/W)]);
 }
 return list.sort((a,b)=>b[0]-a[0]);
}
let failures=0;
for(const t of [0,-1,1,-.5,.5]){
 const img=frame({...createDefaultParams(),ParamAngleX:30*t,ParamAngleY:-23*t,ParamAngleZ:25*t,ParamBodyAngleX:t*15,ParamBodyAngleY:t*10,ParamBodyAngleZ:t*10,ParamArmL:t,ParamArmR:-t,ParamHairSide1:t,ParamHairSide2:t,ParamHairBack1:-t,ParamHairBack2:-t,ParamHairFront:t,ParamAhoge:t,ParamEarL:t,ParamEarR:-t,ParamRibbonSway:t,ParamSkirtSway:-t,ParamTailTip:t,ParamTailMid:t,ParamTailBase:t});
 const islands=components(img);console.log(t,islands.slice(0,8));
 if(islands.length!==1)failures++;
 if(process.argv[2])fs.writeFileSync(process.argv[2]+'/pose'+t+'.png',PNG.sync.write(img));
}
assert.equal(failures,0,'detached components in rendered silhouettes');
