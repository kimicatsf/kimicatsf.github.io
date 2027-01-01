// The vinyl is cut in vehicle coordinates. It wraps around each arch,
// continues over the break at the boot lid and follows the changing
// width of the centre stripe from the windscreen to the nose.
export const livery = /* glsl */ `
uniform sampler2D printSheet;
uniform vec2 pitCell;
uniform vec3 accent;
uniform vec3 hubFinish;
uniform int entrant;
float inkEdge(float v,float aa) {
  return smoothstep(-aa,aa,v);
}
vec3 seventySeven(vec3 p,float aa) {
  float x=abs(p.x),y=p.y,fwd=-p.z;
  float nose=smoothstep(.98,1.94,fwd);
  float tail=1.-smoothstep(-1.98,-1.67,fwd);
  float band=.355-.096*nose+.124*tail;
  float stripe=x-band;
  vec3 main=mix(trim,enamel,inkEdge(stripe,aa));
  main=mix(main,contrast,inkEdge(.034-abs(stripe-.005),aa));
  main=mix(main,trim,inkEdge(.006-abs(stripe-.055),aa));
  float line=p.x+band*.76;
  main=mix(main,contrast,inkEdge(.019-abs(line),aa));
  main=mix(main,accent,inkEdge(.006-abs(line-.04),aa));
  // Paint on the rocker panels climbs over the rear fender like the
  // two brush strokes on the side of Kimi's single seater.
  float sweep=smoothstep(.06,1.29,-fwd);
  float shoulder=.733+.151*sweep-.222*smoothstep(.52,1.19,fwd)
    +.043*smoothstep(1.28,1.75,fwd);
  float edge=y-shoulder;
  float tip=smoothstep(-2.16,-1.39,fwd)*(1.-smoothstep(.56,1.82,fwd));
  float ribbon=.061*tip+.071*max(0.,1.-abs(fwd+.81));
  vec3 side=mix(trim,enamel,inkEdge(edge,aa));
  side=mix(side,contrast,inkEdge(ribbon*.49-abs(edge-.016),aa));
  side=mix(side,trim,inkEdge(.006-abs(edge-ribbon*.52-.004),aa));
  float lower=y-(.277+.027*sweep+.13*smoothstep(.45,.88,fwd));
  side=mix(side,contrast,inkEdge(.012-abs(lower),aa));
  side=mix(side,accent,inkEdge(.005-abs(lower-.024),aa));
  side=mix(side,enamel,inkEdge(-.013-lower,aa)*.32);
  float flank=inkEdge(x-(.638+.045*smoothstep(-.36,1.62,fwd)+.18*(nose+tail)),aa);
  flank*=1.-smoothstep(.98,1.39,y);
  main=mix(main,side,flank);
  return main;
}

// Antialias in metres. The point of each mask is to create a shape
// that reads as one piece across the bonnet, roof, fender and boot.
float ribbon(float d,float halfWidth,float aa) {
  return inkEdge(halfWidth-abs(d),aa);
}
// Continue the side graphic smoothly over the crown of a wheel arch.
// h increases inboard once the outer edge of the fender turns convex.
float wrapHeight(vec3 p){
  float lip=.825-abs(p.x);
  return p.y+max(0.,lip)*smoothstep(.007,.068,lip)*1.92*smoothstep(.56,1.02,abs(p.z));
}
vec3 citrus(vec3 p,float aa){
  // A California sunset starts on the rear haunch. Three warm,
  // widening bands sweep aft into the golden part of the tailgate.
  float x=abs(p.x),z=p.z;
  float rear=smoothstep(1.25,1.975,z);
  float top=smoothstep(.071,1.357,z);
  float h=wrapHeight(p);
  float halfWidth=.047+.038*top;
  float sweep=h-.789-.178*top+.192*smoothstep(.538,1.09,-z)+.406*rear;
  float nose=smoothstep(1.35,1.99,-z);
  float capWidth=.323+.057*nose;
  vec3 cap=mix(trim,enamel,inkEdge(x-capWidth,aa));
  cap=mix(cap,accent,ribbon(x-capWidth-.028,.079,aa));
  cap=mix(cap,contrast,ribbon(x-capWidth-.151,.013,aa));
  cap=mix(cap,accent,ribbon(p.x+.033,.009,aa));
  vec3 base=mix(trim,enamel,inkEdge(sweep,aa));
  // Wrap the rocker into a wheel-centred orange disc.
  float arc=length(vec2((z-1.308)*.875,h-.288));
  base=mix(base,enamel,inkEdge(.493-arc,aa));
  base=mix(base,contrast,ribbon(arc-.509,.01,aa));
  base=mix(base,accent,ribbon(sweep,halfWidth,aa));
  base=mix(base,contrast,ribbon(sweep+halfWidth+.024,.009,aa));
  float rocker=.302+.161*rear-.083*nose;
  base=mix(base,accent,inkEdge(rocker-h,aa));
  base=mix(base,contrast,ribbon(h-rocker-.023,.007,aa));
  vec3 car=mix(cap,base,inkEdge(x-.582,aa));
  vec3 boot=mix(enamel,accent,inkEdge(.617-p.y,aa));
  float offset=p.x+.069;
  boot=mix(boot,trim,inkEdge(.337-abs(offset),aa));
  boot=mix(boot,contrast,ribbon(offset-.363,.012,aa));
  // One crisp division along the centre, no seam at the top of
  // either fender. The door bands close behind the lenses.
  return mix(car,boot,inkEdge(min(z-1.64,.782-x),aa));
}

vec3 flower(vec3 p,float aa) {
  float x=abs(p.x);
  float width=.341+.008*smoothstep(-1.45,-.23,p.z);
  float rear=smoothstep(1.053,2.104,p.z);
  float v=p.x-.028+.027*p.z;
  float edge=abs(v)-width;
  vec3 c=mix(trim,enamel,inkEdge(edge,aa));
  c=mix(c,contrast,ribbon(edge-.019,.039,aa));
  c=mix(c,accent,ribbon(edge-.106,.030,aa));
  // Two distinct tapered strokes on each hip. On the rear, two
  // painted coral loops break across the burgundy lamp panel.
  float h=wrapHeight(p);
  float hip=h-.737-.094*smoothstep(.03,.71,p.z);
  float cut=p.z-.49*h;
  float arc=length(vec2(cut-.855,.86*(h-.63)));
  vec3 side=mix(trim,enamel,inkEdge(hip,aa));
  side=mix(side,accent,inkEdge(.299-p.y,aa));
  side=mix(side,contrast,ribbon(hip-.018,.023,aa));
  side=mix(side,contrast,ribbon(p.y-.307,.011,aa));
  float taper=smoothstep(.36,.86,p.z);
  side=mix(side,enamel,inkEdge(cut-.481,aa));
  side=mix(side,trim,ribbon(arc-.451,.052*taper,aa)*taper);
  side=mix(side,contrast,ribbon(arc-.356,.033*taper,aa)*taper);
  side=mix(side,accent,ribbon(arc-.245,.063*taper,aa)*taper);
  float blossom=length(vec2(p.z+1.39,(h-.39)*1.67));
  side=mix(side,accent,ribbon(blossom-.789,.092,aa));
  side=mix(side,contrast,ribbon(blossom-.675,.021,aa));
  c=mix(c,side,inkEdge(min(1.168-p.y,x-.557),aa));
  v=p.x+rear*.504*(p.y-.718);
  vec3 tail=mix(enamel,contrast,ribbon(v,.202,aa));
  tail=mix(tail,trim,ribbon(abs(v)-.444,.088,aa));
  tail=mix(tail,accent,ribbon(abs(v)-.317,.029,aa));
  return mix(c,tail,inkEdge(min(p.z-1.56,.738-x+.117*rear),aa));
}

vec3 pacific(vec3 p,float aa){
  // No. 11. Two pinlines and a vermilion seal from the Tea House.
  // The white shore turns into a breaking wave just beyond the door.
  float x=abs(p.x);
  float h=wrapHeight(p);
  float ridge=.789+.119*smoothstep(.127,.963,p.z)-.269*smoothstep(1.47,2.11,p.z);
  float s=h-ridge+.141*smoothstep(.49,1.15,-p.z);
  float wake=smoothstep(.566,1.46,p.z);
  float foam=s+.073*(1.-wake)+.058*wake*sin(7.7*p.z-.45);
  vec3 side=mix(trim,enamel,inkEdge(s,aa));
  side=mix(side,contrast,ribbon(foam-.045,.021+.062*wake,aa));
  side=mix(side,accent,ribbon(foam-.106-.067*wake,.012,aa));
  side=mix(side,enamel,inkEdge(.274-p.y,aa));
  side=mix(side,contrast,ribbon(p.y-.301,.011,aa));
  float seal=length(vec2(p.z-1.268,h-.695))-.248;
  side=mix(side,accent,inkEdge(-seal,aa));
  side=mix(side,contrast,ribbon(seal,.014,aa));
  // Sky blue runs down the left, night blue down the right.
  float d=p.x-.251-.123*smoothstep(1.1,1.76,p.z);
  vec3 roof=mix(enamel,trim,inkEdge(d+.574,aa));
  roof=mix(roof,contrast,ribbon(d+.618,.022,aa));
  roof=mix(roof,accent,ribbon(d+.691,.022,aa));
  roof=mix(roof,contrast,ribbon(d-.135,.019,aa));
  roof=mix(roof,contrast,ribbon(d-.216,.019,aa));
  float flank=inkEdge(x-.593,aa);
  return mix(roof,side,flank);
}


vec3 bravo(vec3 p,float aa) {
  // Double chevron follows the hand-drawn slant of Bravo's word mark.
  float x=abs(p.x),rear=inkEdge(p.z-1.68,aa);
  float arrow=abs(wrapHeight(p)-.603)*.91;
  float turn=p.z-arrow-.334;
  float vent=p.z+1.219+arrow;
  vec3 side=mix(trim,enamel,inkEdge(turn-.428,aa));
  side=mix(side,contrast,ribbon(turn-.543,.08,aa));
  side=mix(side,trim,ribbon(turn-.81,.095,aa));
  side=mix(side,accent,ribbon(turn-1.062,.029,aa));
  side=mix(side,enamel,inkEdge(-vent,aa));
  side=mix(side,contrast,ribbon(vent-.219,.035,aa));
  side=mix(side,enamel,inkEdge(.33-p.y,aa));
  side=mix(side,enamel,inkEdge(wrapHeight(p)-.876-.088*smoothstep(.266,1.433,p.z),aa));
  side=mix(side,contrast,ribbon(p.y-.295,.011,aa));
  float centre=p.x-(.339+.101*smoothstep(-1.46,-.824,p.z));
  vec3 c=mix(trim,enamel,inkEdge(centre,aa));
  c=mix(c,contrast,ribbon(centre,.052,aa));
  c=mix(c,enamel,ribbon(centre+.109,.022,aa));
  c=mix(c,accent,ribbon(centre+.718,.013,aa));
  c=mix(c,side,inkEdge(min(1.03-p.y,x-.584),aa));
  // The V continues around the rear. Its asymmetric point is on the
  // left of the centreline viewed from the following car.
  float q=p.x+.166-.88*abs(p.y-.603);
  vec3 rearPaint=mix(enamel,trim,inkEdge(q-.013,aa));
  rearPaint=mix(rearPaint,contrast,ribbon(q+.08,.056,aa));
  rearPaint=mix(rearPaint,accent,ribbon(q+.238,.067,aa));
  rearPaint=mix(rearPaint,enamel,ribbon(q-.171,.032,aa));
  return mix(c,rearPaint,rear);
}
float diamond(vec2 v) {return abs(v.x)+abs(v.y);}
vec3 doubleDown(vec3 p,float aa) {
  float x=abs(p.x);
  float h=wrapHeight(p);
  float side=inkEdge(x-.587,aa);
  float roof=x-.416+.079*smoothstep(1.2,1.93,-p.z);
  float gold=ribbon(roof-.067,.016,aa);
  vec3 cap=mix(trim,enamel,inkEdge(roof,aa));
  cap=mix(cap,accent,gold);
  cap=mix(cap,contrast,ribbon(roof-.098,.007,aa));
  cap=mix(cap,enamel,ribbon(roof+.095,.021,aa));
  float wing=h-.766-.081*smoothstep(.153,1.1,p.z)+.19*smoothstep(1.42,1.812,p.z);
  vec3 body=mix(trim,enamel,inkEdge(wing,aa));
  body=mix(body,accent,ribbon(wing,.012,aa));
  body=mix(body,enamel,inkEdge(.304-p.y,aa));
  body=mix(body,accent,ribbon(p.y-.296,.008,aa));
  vec2 tile=vec2(.708*p.z,h-.601);
  float a=diamond(tile-vec2(.90,0.));
  float b=diamond(tile+vec2(.932,0.));
  float rhombus=min(a,b);
  body=mix(body,trim,inkEdge(.444-rhombus,aa));
  body=mix(body,contrast,ribbon(rhombus-.432,.022,aa));
  body=mix(body,accent,ribbon(rhombus-.382,.016,aa));
  body=mix(body,enamel,inkEdge(.318-rhombus,aa));
  body=mix(body,trim,ribbon(rhombus-.262,.031,aa));
  vec3 c=mix(cap,body,side);
  float stamp=diamond(vec2(p.y-.651,.469*p.x));
  vec3 dd=mix(enamel,trim,inkEdge(.343-stamp,aa));
  dd=mix(dd,accent,ribbon(stamp-.373,.023,aa));
  dd=mix(dd,contrast,ribbon(stamp-.276,.016,aa));
  return mix(c,dd,inkEdge(p.z-1.55,aa)*inkEdge(.761-x,aa));
}
vec3 violet(vec3 p,float aa) {
  // A sheared column of small reflective quadrangles picks up specular
  // light. At distance their accents disappear into a violet panel.
  float x=abs(p.x);
  float v=p.z-.816*p.y-.337;
  float leading=abs(p.z+.248-p.y*.37);
  float slash=smoothstep(.29,1.57,leading);
  vec3 side=mix(trim,enamel,inkEdge(v-.618,aa));
  side=mix(side,accent,ribbon(v-.463,.199,aa));
  side=mix(side,contrast,ribbon(v-.166,.016,aa));
  side=mix(side,accent,ribbon(v+.006,.026,aa));
  side=mix(side,enamel,inkEdge(p.y-.794-.03*slash,aa));
  side=mix(side,accent,inkEdge(.316-p.y,aa));
  side=mix(side,contrast,ribbon(p.y-.316,.008,aa));
  side=mix(side,enamel,inkEdge(-v-1.411,aa));
  side=mix(side,accent,ribbon(v+1.343,.058,aa));
  vec2 tile=vec2(v,p.y)*15.;
  float d=max(abs(fract(tile.x)-.5),abs(fract(tile.y)-.5));
  float fade=(1.-smoothstep(.004,.019,aa))*slash*(1.-smoothstep(1.32,1.98,abs(p.z)))*smoothstep(.658,.91,x);
  float cell=inkEdge(.317-d,aa*15.);
  side=mix(side,accent,cell*fade*.68);
  float edge=p.x+.423-.064*p.z;
  vec3 c=mix(enamel,trim,inkEdge(edge,aa));
  c=mix(c,accent,ribbon(edge+.012,.129,aa));
  c=mix(c,contrast,ribbon(edge-.166,.01,aa));
  c=mix(c,accent,ribbon(edge-.188,.016,aa));
  c=mix(c,side,inkEdge(min(x-.616,1.118-p.y),aa));
  float q=p.x+.821*(p.y-.715)+.061;
  vec3 bumper=mix(trim,enamel,inkEdge(q-.11,aa));
  bumper=mix(bumper,accent,ribbon(q-.044,.234,aa));
  bumper=mix(bumper,trim,ribbon(q-.133,.031,aa));
  bumper=mix(bumper,contrast,ribbon(q+.23,.008,aa));
  return mix(c,bumper,inkEdge(p.z-1.58,aa)*inkEdge(.827-x,aa));
}

vec3 carPaint(vec3 p,float aa) {
  if(entrant==0)return seventySeven(p,aa);
  if(entrant==1)return citrus(p,aa);
  if(entrant==2)return flower(p,aa);
  if(entrant==3)return pacific(p,aa);
  if(entrant==4)return bravo(p,aa);
  if(entrant==5)return doubleDown(p,aa);
  if(entrant==6)return violet(p,aa);
  // Oscar is the reverse of 77 in chrome and seafoam.
  vec3 c=seventySeven(vec3(-p.x,p.y,p.z),aa);
  return mix(c,accent,ribbon(abs(p.x)-.591,.041,aa));
}
vec3 bladePaint(vec3 p,float aa) {
  if(entrant==0)return trim;
  // Preserve the centre for the location sign. End plates identify
  // sides even against direct sun on the main body.
  float v=abs(p.x);
  vec3 signature=entrant==6||entrant==2||entrant==1?accent:enamel;
  vec3 c=mix(trim,signature,inkEdge(v-.638,aa));
  c=mix(c,contrast,ribbon(v-.683,.031,aa));
  c=mix(c,trim,ribbon(v-.742,.016,aa));
  c=mix(c,trim,inkEdge(min(v-.914,.068-abs(p.y-1.151)),aa)*.58);
  c=mix(c,signature,inkEdge(p.y-1.209+.021*(.83-v),aa));
  return c;
}
`;
