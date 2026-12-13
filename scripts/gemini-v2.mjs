import fs from 'node:fs';
import {PNG} from 'pngjs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const src='art/gemini-v2', dst='public/model-gemini-v2';
const rig=JSON.parse(fs.readFileSync(src+'/template.json','utf8'));
fs.mkdirSync(dst+'/parts',{recursive:true});
const height=1984;
rig.modelName='Gemini V2 · Full Body';
rig.version='4.0.0-gemini-full';
const adjust=xy=>[xy[0],xy[1]*rig.canvasHeight/height];
for(const k of ['headPivot','neckPivot','eyeLCenter','eyeRCenter','mouthCenter']) rig[k]=adjust(rig[k]);
function slice(img,x,y,w,h,path){
 const out=new PNG({width:w,height:h});
 PNG.bitblt(img,out,x,y,w,h,0,0);
 fs.writeFileSync(path,PNG.sync.write(out));
}
for(const part of rig.parts){
 const file='/parts/'+part.id+'.png';
 part.pivot=adjust(part.pivot);
 part.src='./model-gemini-v2'+file;
 if(fs.existsSync(src+file)) fs.copyFileSync(src+file,dst+file);
}
rig.canvasHeight=height;
const lower=PNG.sync.read(fs.readFileSync('art/gemini-v2/lower.png'));
if(lower.width!==980||lower.height!==1605) throw Error('Check source atlas dimensions');
const Y=y=>Math.round(798+y*.72);
function add(id,name,x,y,w,end){
 const file='/parts/'+id+'.png';
 if(y>56) y-=2;
 if(end<1580) end+=2;
 slice(lower,x,y,w,end-y,dst+file);
 const left=432+Math.round((x-490)*.72),width=Math.round(w*.72);
 rig.parts.push({id,name,nameZh:name,group:'body',zIndex:5.1+rig.parts.length/100,
 pivot:[(left+width/2)/864,Y(y)/height],meshCols:10,meshRows:16,
 src:'./model-gemini-v2'+file,bounds:{x:left,y:Y(y),w:width,h:Y(end)-Y(y)},visible:true,opacity:1});
}
add('hip_shorts','Star shorts',240,56,500,360);
for(const [side,x] of [['R',240],['L',490]]){
 add('thigh_'+side,'Thigh '+side,x,360,250,676);
 add('calf_'+side,'Calf '+side,x,676,250,1340);
 add('shoe_'+side,'Platform '+side,x,1340,250,1580);
}
rig.parts.sort((a,b)=>a.zIndex-b.zIndex);
const sheet=name=>PNG.sync.read(fs.readFileSync('art/gemini-v2/'+name+'.png'));
const upper=PNG.sync.read(fs.readFileSync('art/gemini-v2/upper.png'));
const gold=PNG.sync.read(fs.readFileSync('art/gemini-v2/gold.png'));
function texture(id,img,rect,bounds){
 const part=rig.parts.find(p=>p.id===id);
 slice(img,...rect,dst+'/parts/'+id+'.png');
 const [x,y,w,h]=bounds;
 part.bounds={x,y,w,h};
}

texture('hair_bangs',upper,[632,12,618,524],[285,156,318,230]);
texture('body_inner',sheet('torso'),[0,0,1022,1539],[286,374,292,475]);
texture('eye_R_iris',upper,[56,694,502,506],[368,315,36,36]);
texture('eye_L_iris',gold,[70,64,1106,1120],[460,314,36,36]);

const skin=sheet('skin'),locks=sheet('locks'),eyes=sheet('eyes'),lips=sheet('lips');
texture('face_base',skin,[518,167,478,622],[339,181,186,240]);
texture('arm_R',skin,[10,78,496,875],[25,453,335,512]);
texture('arm_L',skin,[1017,78,504,875],[504,453,335,512]);
texture('hair_side_R',locks,[53,0,475,887],[145,173,249,543]);
texture('hair_side_L',locks,[1245,0,474,887],[470,173,249,543]);
texture('cat_tail',locks,[530,194,684,474],[430,871,347,250]);
// Mirror only the eyelid geometry. Both irises retain the same light direction.
const mirror=new PNG({width:eyes.width,height:eyes.height});
for(let y=0;y<eyes.height;y++)for(let x=0;x<eyes.width;x++){
 const i=(y*eyes.width+x)*4;
 mirror.data.writeUInt32LE(eyes.data.readUInt32LE(i),(y*eyes.width+eyes.width-1-x)*4);
}
for(const [id,[sx,sy,w,h],[x,y,bw,bh]] of [
 ['brow_R',[156,124,496,120],[356,288,55,13]],
 ['eye_R_crease',[908,135,466,97],[362,305,45,10]],
 ['eye_R_lashes_upper',[147,419,509,149],[350,311,60,19]],
 ['eye_R_sclera',[895,400,479,243],[359,314,51,35]],
 ['eye_R_lashes_lower',[196,831,428,92],[363,340,44,10]],
 ['eye_R_closed',[887,792,494,132],[356,328,55,14]]
]){
 texture(id,eyes,[sx,sy,w,h],[x,y,bw,bh]);
 texture(id.replace('_R','_L'),mirror,[eyes.width-sx-w,sy,w,h],[864-x-bw,y,bw,bh]);
}
for(const [id,roi,bounds] of [
 ['closed',[186,258,273,58],[414,381,36,8]],
 ['pout',[801,190,163,178],[422,375,20,22]],
 ['cavity',[163,598,326,182],[413,371,38,24]],
 ['lip_open',[720,594,337,186],[413,371,38,24]],
 ['tongue',[207,973,228,194],[417,380,30,18]],
 ['teeth',[726,1035,297,67],[416,371,32,7]]
])texture('mouth_'+id,lips,roi,bounds);


const ribbon=sheet('ribbon');
const opposite=new PNG({width:ribbon.width,height:ribbon.height});
for(let y=0;y<ribbon.height;y++)for(let x=0;x<ribbon.width;x++){
 const i=(y*ribbon.width+x)*4;
 opposite.data.writeUInt32LE(ribbon.data.readUInt32LE(i),(y*ribbon.width+ribbon.width-1-x)*4);
}
texture('ribbon_R',ribbon,[0,0,ribbon.width,ribbon.height],[153,836,101,285]);
texture('hip_pouch_ribbon_L',opposite,[0,0,ribbon.width,ribbon.height],[610,836,101,285]);
texture('back_hair',sheet('curtain'),[165,14,558,1748],[294,174,276,422]);
// Bury the base of the cowlick under the moving bangs.
for(const part of rig.parts.filter(p=>p.id.startsWith('mouth_'))){
 part.meshCols=20; part.meshRows=10;
}
const tuft=rig.parts.find(p=>p.id==='ahoge');
tuft.zIndex=41.5;
tuft.bounds.y+=14;
tuft.pivot[1]+=14/height;
for(const arm of rig.parts.filter(p=>p.id.startsWith('arm_'))){
 arm.meshCols=24; arm.meshRows=36;
}
rig.parts.sort((a,b)=>a.zIndex-b.zIndex);
fs.writeFileSync(dst+'/rig.json',JSON.stringify(rig,null,2)+'\n');
