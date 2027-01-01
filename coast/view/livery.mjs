// The vinyl is cut in vehicle coordinates. It wraps around each arch,
// continues over the break at the boot lid and follows the changing
// width of the centre stripe from the windscreen to the nose.
export const livery = /* glsl */ `
uniform sampler2D printSheet;
uniform vec2 pitCell;
uniform vec3 accent;
float inkEdge(float v,float aa) {
  return smoothstep(-aa,aa,v);
}
vec3 carPaint(vec3 p,float aa) {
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
`;
