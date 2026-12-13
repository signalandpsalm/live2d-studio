import { VOWEL_PRESETS } from '../types/live2d';

const clamp01 = (n:number) => Math.min(1,Math.max(0,n));
// Approximate spectral targets in Hz. These are soft weights, not a transcript.
const targets = [
  [760,1250,'A'], [300,2350,'I'], [350,1330,'U'],
  [520,1920,'E'], [490,870,'O']
] as const;
const vowels = targets.map(([, , id]) => VOWEL_PRESETS.find(p=>p.id===id)!.params);

export function estimateSpeech(db: Float32Array, hzPerBin: number, rms: number) {
  // Smooth across neighboring harmonics before locating the two resonances.
  const peak = (lo:number, hi:number, radius:number) => {
    let best = -Infinity, at = lo;
    const bins = Math.max(1,Math.round(radius/hzPerBin));
    for(let i=Math.ceil(lo/hzPerBin);i<=Math.floor(hi/hzPerBin);i++){
      let energy=0;
      for(let k=-bins;k<=bins;k++){
        const level = db[i+k] ?? -Infinity;
        energy += Math.max(0,level+85)*(1-Math.abs(k)/(bins+1));
      }
      if(energy>best){best=energy;at=i*hzPerBin;}
    }
    return {hz:at,level:best/(bins+1)};
  };
  const first=peak(250,830,170);
  const second=peak(Math.max(810,first.hz+320),2850,225);
  const hiss=peak(3700,7800,350);
  const noise=clamp01((hiss.level-Math.max(first.level,second.level)+10)/20);
  const voice=clamp01((rms-.007)/.028);
  const loudness=clamp01((rms-.007)*9);
  let total=0,open=0,form=0,funnel=0,pucker=0;
  targets.forEach(([a,b],i)=>{
    const w=Math.exp(-.5*(((first.hz-a)/125)**2+((second.hz-b)/270)**2));
    const v=vowels[i];
    total+=w;
    open+=w*v.ParamMouthOpenY!;
    form+=w*v.ParamMouthForm!;
    funnel+=w*v.ParamMouthFunnel!;
    pucker+=w*v.ParamMouthPucker!;
  });
  const blend=(voiced:number,unvoiced:number)=>voice*((1-noise)*voiced/total+noise*unvoiced);
  return {
    open:blend(open*(.55+.45*loudness),.15),
    form:blend(form,.52),
    funnel:blend(funnel,0),
    pucker:blend(pucker,0),
    voice,
  };
}
