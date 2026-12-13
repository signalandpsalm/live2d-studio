import fs from 'node:fs';
import {PNG} from 'pngjs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const rig=JSON.parse(fs.readFileSync('public/model-gemini-v2/rig.json'));
rig.version='4.0.0-grok';
rig.modelName='Grok';
const dir='public/model-grok';
fs.mkdirSync(dir+'/parts',{recursive:true});

const [outfit,hair,parts]=['outfit','locks','parts'].map(key=>PNG.sync.read(fs.readFileSync('art/grok/'+key+'.png')));
const base=rig.parts;
rig.parts=[];
for(const p of base){
 if(!/^(face_base|nose|mouth_|brow_|eye_)/.test(p.id)||p.id.endsWith('_iris'))continue;
 const dest='./model-grok/parts/'+p.id+'.png';
 fs.copyFileSync('public/'+p.src,'public/'+dest);
 rig.parts.push({...p,src:dest});
}
function layer(id,source,img,[a,b,w,h],[x,y,width,height],z,flip=false,px=.5,py=.1){
 const p=structuredClone(base.find(q=>q.id===source));
 const tex=new PNG({width:w,height:h});
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  if(id==='body_inner' && j>=137 && j<219 && Math.abs(i-490)>85+(j-137)*.72)continue;
  const k=((b+j)*img.width+a+i)*4;
  if(img.data[k+3]>12)tex.data.writeUInt32LE(img.data.readUInt32LE(k),4*(j*w+(flip?w-1-i:i)));
 }
 const src='./model-grok/parts/'+id+'.png';
 fs.writeFileSync('public/'+src,PNG.sync.write(tex));
 Object.assign(p,{id,src,name:id.replaceAll('_',' '),nameZh:id,bounds:{x,y,w:width,h:height},pivot:[(x+px*width)/864,(y+py*height)/1984],zIndex:z});
 if(id==='body_inner'){p.meshCols=32;p.meshRows=96}
 if(id.startsWith('arm_')) p.meshRows=112;
 rig.parts.push(p);
}


layer('body_inner','body_inner',outfit,[0,0,979,1606],[12,343,840,1615],6);
layer('back_hair','back_hair',hair,[674,749,509,459],[288,165,288,278],1);
layer('hair_bangs','hair_bangs',hair,[695,2,478,746],[266,63,332,461],42);
layer('waist_drop_0','ribbon_R',parts,[831,724,249,483],[483,744,68,133],9,false,.5,.08);
for(const left of [false,true]){
 const s=left?'_L':'_R';
 layer('arm'+s,'arm'+s,parts,[30,75,514,1165],[left?484:120,468,260,613],5,left,left?.18:.82,.055);
 layer('eye'+s+'_iris','eye'+s+'_iris',parts,[808,400,289,286],[left?460:368,315,36,36],16,left);
 layer('twintail'+s,'hair_side'+s,hair,[40,70,508,1184],[left?501:37,147,326,947],2,left,left?.12:.88,.105);
}
rig.parts.sort((a,b)=>a.zIndex-b.zIndex);
fs.writeFileSync(dir+'/rig.json',JSON.stringify(rig,null,2)+'\n');
