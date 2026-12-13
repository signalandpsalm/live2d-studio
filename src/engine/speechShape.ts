/** V2 mouth dimensions in model pixels. Upper lip stays near the resting line. */
export function speechShape(open: number, form: number, funnel: number, pucker: number) {
  const round = Math.min(1, funnel * 0.85 + pucker * 0.48);
  const spread = Math.max(0, form);
  const width = 30 + spread * 10 + open * 2 - round * 11 - pucker * 2;
  const height = 1.2 + open * (17.8 - spread * 4.2 + round * 1.7 - pucker * 7);
  const top = 384.6 - height * 0.31;
  const lift = form * (2.5 - round * 1.8);
  const alpha = Math.max(0, Math.min(1, (open - 0.022) / 0.082));
  return { round, width, height, top, lift, alpha };
}

export function speechVertex(
  id: string, u: number, v: number, shape: ReturnType<typeof speechShape>, shift: number
): [number,number] {
  const { round, width, height, top, lift } = shape;
  const t = 2*u-1;
  const edge = t*t;
  const cx = 432 + shift*5;
  const tilt = -shift*t*1.6;
  if (id === 'mouth_closed') {
    return [cx + width*t*.52, 384.8 + (v-.61)*6 - (lift-1.35)*edge + tilt];
  }
  if (id === 'mouth_teeth') {
    return [cx + width*t*.42, top - 1.7 + v*Math.min(5,height*.34+1.8) + edge*1.3 - lift*edge*.7 + tilt];
  }
  if (id === 'mouth_tongue') {
    return [cx + width*t*.42, top + height*(.66+.6*v) - lift*edge*.6 + tilt];
  }
  // Invert the shallow smile in the source UVs, then taper both corners
  // toward the lip seam. Rounded vowels also pull the upper corners inward.
  const z = (v - (id === 'mouth_lip_open' ? .145 : .115) + .07*edge)/.82;
  const x = cx + width*.52*t*(1-.05*(1-round)*(1-z));
  const arc = 1-Math.sqrt(Math.max(.002,1-edge*1.06));
  const relaxed = z*(1-.28*edge) + .34*edge;
  const rounded = z + .5*arc;
  const y = top + height*(relaxed+(rounded-relaxed)*round) - lift*edge + tilt;
  return [x,y];
}
