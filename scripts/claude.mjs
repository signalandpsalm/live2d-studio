import fs from 'node:fs';
import {PNG} from 'pngjs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const rig=JSON.parse(fs.readFileSync('public/model-gemini-v2/rig.json'));
rig.version='4.0.0-claude';
rig.modelName='Claude';
const dir='public/model-claude';
fs.mkdirSync(dir+'/parts',{recursive:true});

const [outfit,hair,parts]=['outfit','locks','parts'].map(key=>PNG.sync.read(fs.readFileSync('art/claude/'+key+'.png')));
const base=rig.parts;
rig.parts=[];
for(const p of base){
 if(!/^(face_base|nose|mouth_|brow_|eye_)/.test(p.id)||p.id.endsWith('_iris'))continue;
 const dest='./model-claude/parts/'+p.id+'.png';
 fs.copyFileSync('public/'+p.src,'public/'+dest);
 rig.parts.push({...p,src:dest});
}
function layer(id,source,img,[a,b,w,h],[x,y,width,height],z,flip=false,px=.5,py=.1){
 const p=structuredClone(base.find(q=>q.id===source));
 const tex=new PNG({width:w,height:h});
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  if(id==='back_hair' && a+i>=740 && j<510)continue;
  const k=((b+j)*img.width+a+i)*4;
  if(img.data[k+3]>12)tex.data.writeUInt32LE(img.data.readUInt32LE(k),4*(j*w+(flip?w-1-i:i)));
 }
 const src='./model-claude/parts/'+id+'.png';
 fs.writeFileSync('public/'+src,PNG.sync.write(tex));
 Object.assign(p,{id,src,name:id.replaceAll('_',' '),nameZh:id,bounds:{x,y,w:width,h:height},pivot:[(x+px*width)/864,(y+py*height)/1984],zIndex:z});
 if(id==='body_inner'){p.meshCols=32;p.meshRows=96}
 if(id.startsWith('arm_')) p.meshRows=112;
 rig.parts.push(p);
}

layer('body_inner','body_inner',outfit,[0,0,980,1605],[12,372,840,1565],6);
layer('back_hair','back_hair',hair,[0,0,848,1254],[77,144,710,1020],1);
layer('hair_bangs','hair_bangs',hair,[750,0,478,502],[288,130,348,336],42);
layer('waist_drop_0','ribbon_R',parts,[866,560,122,318],[475,717,41,121],9,false,.5,.1);
for(const left of [false,true]){
 const s=left?'_L':'_R';
 layer('arm'+s,'arm'+s,parts,[61,40,567,1214],[left?492:77,450,295,642],7,left,left?.21:.79,.07);
 layer('eye'+s+'_iris','eye'+s+'_iris',parts,[788,944,270,271],[left?460:368,315,36,36],16,left);
 layer('hair_side'+s,'hair_side'+s,hair,[967,504,129,737],[left?509:264,276,91,569],40,left);
 layer('waist_drop_'+(left?1:2),'ribbon_R',parts,[715,11,444,545],[left?554:178,1060,132,177],8,left,.5,.18);
}
rig.parts.sort((a,b)=>a.zIndex-b.zIndex);
fs.writeFileSync(dir+'/rig.json',JSON.stringify(rig,null,2)+'\n');
