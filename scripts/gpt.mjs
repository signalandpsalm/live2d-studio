import fs from 'node:fs';
import {PNG} from 'pngjs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const rig=JSON.parse(fs.readFileSync('public/model-gemini-v2/rig.json'));
rig.version='4.0.0-gpt-dragon';
rig.modelName='GPT · White Dragon';
const dir='public/model-gpt';
fs.mkdirSync(dir+'/parts',{recursive:true});
const [dress,hair,dragon,portrait,fringe,sleeves,jewels]=['gown','hair','dragon','portrait','fringe','sleeves','jewels'].map(key=>PNG.sync.read(fs.readFileSync('art/gpt/'+key+'.png')));
const base=rig.parts;
rig.parts=[];
for(const p of base){
 if(!/^(face_base|nose|mouth_|brow_|eye_)/.test(p.id)||/face_base|brow_|_iris|_lashes_upper|_closed$/.test(p.id) && !p.id.startsWith('mouth_'))continue;
 const dest='./model-gpt/parts/'+p.id+'.png';
 fs.copyFileSync('public/'+p.src,'public/'+dest);
 rig.parts.push({...p,src:dest});
}
function layer(id,source,img,[a,b,w,h],[x,y,width,height],z,flip=false,px=.5,py=.1){
 const p=structuredClone(base.find(q=>q.id===source));
 const tex=new PNG({width:w,height:h});
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  // Cut the shoulder seam along the two edges of the embroidered halter.
  if(id==='body_inner' && j>77 && j<160){
   const edge = j<101 ? 454-(j-77)*.54 : 441-(j-101)*.66;
   if(Math.abs(a+i-512)>512-edge)continue;
  }
  const k=((b+j)*img.width+a+i)*4;
  if(img.data[k+3]>12)tex.data.writeUInt32LE(img.data.readUInt32LE(k),4*(j*w+(flip?w-1-i:i)));
 }
 const src='./model-gpt/parts/'+id+'.png';
 fs.writeFileSync('public/'+src,PNG.sync.write(tex));
 Object.assign(p,{id,src,name:id.replaceAll('_',' '),nameZh:id,bounds:{x,y,w:width,h:height},pivot:[(x+px*width)/864,(y+py*height)/1984],zIndex:z});
 if(id==='body_inner'){p.meshCols=32;p.meshRows=96}
 if(id.startsWith('arm_')) p.meshRows=112;
 rig.parts.push(p);
}
layer('body_inner','body_inner',dress,[72,0,880,1536],[32,378,800,1560],6);
layer('back_hair','back_hair',hair,[20,0,723,1254],[187,165,490,930],1);
layer('face_base','face_base',portrait,[0,116,795,1056],[333,181,198,237],12);
layer('hair_bangs','hair_bangs',fringe,[152,0,950,1254],[255,108,354,414],42);
layer('dragon_tail','cat_tail',dragon,[664,0,565,645],[430,954,406,718],0,false,.04,.13);
for(const left of [false,true]){
 const s=left?'_L':'_R';
 layer('wing'+s,'back_hair',dragon,[8,48,636,570],[left?476:16,355,372,418],.5,left,left?.04:.96,.42);
 layer('horn'+s,'cat_ear'+s,dragon,[160,652,335,570],[left?486:286,68,92,175],10,left);
 layer('arm'+s,'arm'+s,sleeves,[198,28,432,1470],[left?464:113,452,287,1110],4,left,left?.18:.82,.052);
 layer('ear'+s,'cat_ear'+s,portrait,[828,52,375,443],[left?513:256,303,95,114],41,!left);
 layer('brow'+s,'brow'+s,portrait,[850,711,340,74],[left?452:356,291,56,12],38,!left);
 layer('eye'+s+'_lashes_upper','eye'+s+'_lashes_upper',portrait,[839,515,400,160],[left?453:346,313,65,19],26,!left);
 layer('eye'+s+'_closed','eye'+s+'_closed',portrait,[858,837,334,108],[left?454:353,326,57,15],30,!left);
 layer('eye'+s+'_iris','eye'+s+'_iris',portrait,[880,986,224,225],[left?460:368,315,36,36],16,left);
 layer('hair_side'+s,'hair_side'+s,hair,[885,540,219,710],[left?508:230,306,126,426],40,!left);
}
// Pin the chain endpoints beneath the waist knots. Each pendant owns a pivot.
layer('waist_chain','ribbon_R',jewels,[584,778,625,210],[318,811,228,87],7);
for(const [side,cx] of [['R',326],['L',538]]){
 layer('waist_knot_'+side,'ribbon_R',jewels,[180,156,253,266],[cx-32,786,64,66],9);
}
const drops=[
 [302,835,17,106],[324,842,17,66],[553,836,17,103],
 [478,0,19,74],[509,0,18,71],[530,0,27,168]
];
for(const [i,[cx,top,w,h]] of drops.entries()){
 const long=i===5;
 let y=top;
 if(!y){
  // Locate the actual links in the chain sprite, including its sloping end.
  const x=584+Math.round((cx-318)*625/228);
  const rows=[];
  for(let j=778;j<988;j++)if(jewels.data[4*(j*jewels.width+x)+3]>100)rows.push(j);
  if(!rows.length)throw Error('Missing chain link at '+cx);
  y=811+(rows[Math.floor(rows.length/2)]-778)*87/210;
 }
 const anchor=long?.033:.08;
 layer('waist_drop_'+i,'ribbon_R',jewels,long?[253,576,99,615]:[844,139,111,314],
  [cx-w/2,y-anchor*h,w,h],8,false,.5,anchor);
}
rig.parts.sort((a,b)=>a.zIndex-b.zIndex);
fs.writeFileSync(dir+'/rig.json',JSON.stringify(rig,null,2)+'\n');
