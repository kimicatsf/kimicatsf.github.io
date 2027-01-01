// The skyline is far enough away that a window can be narrower than a
// pixel. Integrate the repeating glass and spandrel bands over the pixel
// footprint. The towers themselves, setbacks and silhouettes are meshes.
import * as T from '../vendor/engine.mjs';
import { air } from '../view/light.mjs';
import { unit, V } from '../view/stage.mjs';

const skyline = /* glsl */ `
${air}
uniform highp sampler2DShadow bulk;
uniform mat4 cover;
uniform float stepSize;
uniform float lightPass;
varying vec3 wp;
varying vec4 plane;
varying vec4 albedo;
varying vec4 props;
varying vec2 st;
vec2 integral(vec2 x,vec2 w) {
  return floor(x)*w+min(fract(x),w);
}
float panes(vec2 x,vec2 dc,vec2 width){
  vec2 a=x+.5*width;
  vec2 b=(integral(a+.5*dc,width)-integral(a-.5*dc,width))/dc;
  return b.x*b.y;
}
float screenSun(vec3 n) {
  vec3 p=wp+stepSize*(.96*n+.67*sun);
  vec3 coord=(cover*vec4(p,1.)).xyz*.5+.5;
  vec2 edge=min(coord.xy,1.-coord.xy);
  return mix(1.,texture(bulk,coord),smoothstep(0.,.04,min(edge.x,edge.y)));
}

// Integrate one linear repeating course, or a single moulding on the
// cornice. The derivative belongs to the unwrapped face coordinates.
float area(float x,float w){return floor(x)*w+min(fract(x),w);}
float stripe(float s,float d,float w){
  float a=s+.5*w;
  return sat((area(a+.5*d,w)-area(a-.5*d,w))/d);
}
float band(float s,float d,float w){
  return sat((clamp(s+.5*d+.5*w,0.,w)-clamp(s-.5*d+.5*w,0.,w))/d);
}
uniform sampler2D weather;
// A corner of the same road wear texture gives a weathered vertical
// streak. Filter over the projected pixel to keep it still in motion.
vec2 weathering(vec2 uv,vec2 dx,vec2 dy){
  return textureGrad(weather,uv,dx,dy).rg-vec2(.735,.643);
}
vec3 slope(vec3 wall,vec2 p,vec2 dx,vec2 dy){
  vec2 earth=weathering(p*.013,dx*.013,dy*.013);
  vec2 detail=weathering(p*.057,dx*.057,dy*.057);
  float cut=earth.x*2.92+earth.y*.88+detail.x*2.17;
  vec3 ochre=vec3(1.41,1.11,1.02);
  vec3 scrub=vec3(.54,.73,.67);
  return wall*mix(scrub,ochre,smoothstep(-.41,.26,cut))*clamp(.67+.84*cut+.91*detail.y,.21,1.37);
}
// Distant windows: correlated office illumination, blind height,
// sun on a reveal, and broad reflections of neighbouring towers.
// When the pattern is subpixel, reduce it to its integrated energy.
vec3 fenestration(vec3 n,vec3 v,float shade,float ao,float layer,
                  vec2 grid,vec2 freq,vec2 size, vec3 wall, float seed,float type){
  float face=sat(dot(n,v));
  vec2 cell=floor(grid+.5);
  float rand=noise12(cell+seed*13.711);
  float detail=1.-smoothstep(.41,1.57,max(freq.x,freq.y));
  float floorDetail=1.-smoothstep(.63,2.,freq.y);
  float office=mix(.49,rand,detail);
  float row=mix(.5,noise12(vec2(seed*39.72,cell.y)),floorDetail);
  float tenancy=noise12(floor(cell*vec2(.25,.34)+seed*14.));
  float block=mix(.5,tenancy,1.-smoothstep(.54,2.,max(freq.x*.25,freq.y*.34)));
  vec3 r=reflect(-v,n);
  vec3 skyColor=skyRadiance(r,2.37);
  float ground=mix(.16,.94,smoothstep(2.,201.,wp.y));
  float blank=mix(.49,noise12(vec2(seed*12.12,cell.x)),1.-smoothstep(.53,2.,freq.x));
  // Broad vertical forms are reflected below the skyline. A dark tower
  // crossing the pane breaks the reflection of the open air.
  float floorShadow=smoothstep(.11,.67,block+blank*.33)*.73+.21;
  float trans=pow5(1.-face);
  vec3 shadowGlass=vec3(.014,.019,.024)*skyFill;
  float skyPart=sat(.23+.63*layer+.51*trans);
  vec3 glass=mix(shadowGlass,skyColor*vec3(.212,.303,.413),skyPart);
  glass*=ao*mix(floorShadow*.7+.13,1.,ground)*(.53+office*.44+row*.27+blank*.13);
  float lobe=max(0.,dot(r,sun));
  glass+=vec3(1.,.786,.629)*shade*skyLight.z*ground*(3.5*pow(lobe,298.)+.67*pow(lobe,35.))*(.48+.98*office);
  float zone=noise12(vec2(floor(cell.x*.192),cell.y)+seed*18.);
  float people=mix(.51,zone,1.-smoothstep(.52,1.7,max(freq.x*.19,freq.y)));
  float onDuty=.42*people+.371*row+.209*block;
  float light=mix(.028, .051+.401*smoothstep(.41,.759,onDuty),skyLight.y);
  float litRoom=mix(light*.361,smoothstep(1.0-light*1.28,1.0-light*.14,rand),detail);
  litRoom+=skyLight.y*.16*smoothstep(.61,.83,onDuty);
  litRoom*=.59+.51*blank;
  vec3 bulb=mix(vec3(1.,.57,.246),vec3(1.,.928,.807),smoothstep(.34,.875,block));
  glass+=bulb*litRoom*(.12+.38*row)*(.598+.54*skyLight.y);
  float depth=.068+.072*(1.-layer);
  float offset=clamp(dot(sun.xz,vec2(n.z,-n.x))*.108,-.12,.12);
  float opening=panes(grid,freq,size);
  float edge=panes(grid,freq,min(size+depth,vec2(1.)));
  float frame=panes(grid,freq,max(size-vec2(.06,.046),vec2(.061)));
  float jamb=panes(grid+vec2(offset*.46,.03),freq,min(size+.049,vec2(1.)));
  float top=sat((.72*office+.46*row-.447)*1.38);
  float blinds=panes(grid-vec2(0.,size.y*(.5-.5*top)),freq,vec2(size.x,top*size.y));
  // A meeting rail or sash remains visible only in a close-in shot.
  float bar=stripe(grid.x,freq.x,.041);
  float rails=type>19.5 && type<24.5 ?
    stripe(grid.y-.133,freq.y,.045) : 0.;
  float reveal=sat((edge-opening)*2.);
  vec3 faceColor=wall*(1.-.47*reveal);
  vec3 surround=wall*(.19+.49*seed)+shadowGlass*1.8;
  glass+=wall*(.051+.29*blinds*detail+.15*(1.-detail));
  glass+=wall*max(0.,jamb-opening)*.37;
  vec3 result=faceColor*(1.-opening)+surround*max(0.,opening-frame)+glass*frame;
  result+=surround*frame*sat((bar+rails)*.62);
  return result;
}


// A tiny nocturnal visitor to the tower. Display the site's original
// small face on the curved screen, leaving a full margin around it.
// Use the angular coordinate of the glass rather than the panel index.
uniform sampler2D printSheet;
vec3 watchtower(vec3 wall,vec2 footprint) {
  vec2 v=wp.xz-vec2(1043.,2022.);
  float a=atan(v.y,v.x);
  vec2 uv=vec2((-1.703-a)*.849,(wp.y-315.5)/17.7)+.5;
  float keep=step(max(abs(uv.x-.5),abs(uv.y-.5)),.5);
  vec2 p=(vec2(1620.,140.)+vec2(310.,174.)*clamp(uv,0.,1.))/vec2(2048.,1024.);
  float cells=max(footprint.x*.71,footprint.y);
  vec4 art=textureLod(printSheet,p,clamp(log2(max(.5,6.1*cells)),0.,3.43));
  vec3 lamp=mix(vec3(.68,.502,.309),vec3(.67,.812,.871),smoothstep(.15,.97,uv.y));
  vec3 image=mix(lamp,pow(art.rgb,vec3(2.2))*.834,art.a*keep);
  float rib=stripe(wp.y*.623,footprint.y*.623,.173);
  return wall*.042+image*(.674-.184*rib);
}

void main(){
  if(lightPass>2.5 && wp.y<0.)discard;
  vec3 n=normalize(plane.xyz), v=normalize(cameraPosition-wp);
  float nl=sat(dot(n,sun));
  float ao=plane.w, style=floor(props.x+.5);
  float shade=screenSun(n)*overhead(wp,sun);
  float high=smoothstep(0.,147.,wp.y);
  vec3 bounce=mix(vec3(.163,.162,.194),vec3(.304,.39,.583),.48*high+.37*sat(n.y+.21));
  vec3 beam=sunColor*nl*shade;
  vec3 wall=albedo.rgb*(ao*bounce*skyFill+beam);
  vec2 d = max(fwidth(st),vec2(.0001));
  vec2 hill=wp.xz+wp.y*vec2(.366,.724);
  vec2 dx=dFdx(hill),dy=dFdy(hill);
  vec2 sx=dFdx(st),sy=dFdy(st);
  vec3 c=wall;
  if(style==10.)c=slope(wall,hill,dx,dy);
  else if(style==30.){
    float shaft=sat((wp.y-105.)/58.);
    vec3 cone=vec3(1.,.696,.395)*mix(.593,.109,shaft);
    c+=albedo.rgb*cone*(.669+.32*nl)*skyLight.y;
  }else if(style==31.) {
    float peak=smoothstep(197.,260.,wp.y);
    c+=vec3(.677,.771,.896)*(.067+.612*peak)*skyLight.y;
  }else if(style>25.5){
    vec2 wear=weathering(st*.062,sx*.062,sy*.062);
    float weathered=clamp(.79+.91*wear.x+.38*wear.y,.32,1.07);
    float height=wp.y;
    if(style==26.){
      // The apron overhangs a row of piles with deep water behind.
      float uprights=stripe(st.x*.32,d.x*.32,.44);
      float rail=band(height-2.71,d.y,.63);
      c=wall*weathered*(.32+.27*uprights+.85*rail);
      if(n.y>.5)c=wall*weathered;
    }else if(style==27.){
      float post=stripe(st.x*.173,d.x*.173,.127);
      float joist=stripe(st.x*.25,d.x*.25,.035);
      float upper=band(height-8.11,d.y,2.);
      float base=band(height-3.72,d.y,1.56);
      float frame=stripe(st.x*.452,d.x*.452,.102);
      float glass=upper*(1.-sat(post+frame));
      float board=stripe(st.x*1.54,d.x*1.54,.133);
      float wet=1.-.563*base-.207*joist+.226*post-.141*board;
      c=mix(wall*weathered*wet,vec3(.034,.043,.056)*skyFill,glass*.882);
      c*=1.-.21*band(height-7.1,d.y,.52);
    }else if(style==28.){
      c=wall*weathered*(.47+.26*stripe(st.y*2.2,d.y*2.2,.82));
      c*=1.-.56*band(height-3.76,d.y,1.68);
    }else{
      float seam=stripe(st.x,d.x,.14);
      c=wall*(weathered*1.13-.18*seam);
    }
  }
  else if(style>10.5 && abs(n.y)<.66){
    vec2 size=vec2(.816,.65);
    vec2 grid,freq;
    float layer=.25;
    float seed=albedo.w;
    float cornice=0.;
    if(style>18.5){
      vec2 span=floor(props.yz*255.+.5);
      grid=st-.5;
      freq=d;
      vec2 edge=min(st,span-st);
      float parapet=span.y-st.y;
      float corner=min(edge.x,300.);
      float upper=1.-smoothstep(.82,1.14,parapet);
      float down=1.-smoothstep(.76,1.25,st.y);
      float ground=sat((st.y+.68)*.356);
      float projected=0.;
      // Casements in stucco, paired bow windows, cast-stone bays,
      // ribbon windows, Deco ribs and loft windows, then narrow flats.
      if(style==19.){size=vec2(.47+seed*.131,.602);layer=.17;}
      else if(style==20.){size=vec2(.729,.58);layer=.257;}
      else if(style==21.){size=vec2(.641,.74);layer=.235;}
      else if(style==22.){size=vec2(.969,.596);layer=.57;}
      else if(style==23.){size=vec2(.619,.848);layer=.53;}
      else if(style==24.){size=vec2(.752,.611);layer=.243;}
      else {size=vec2(.625,.556);layer=.275;}
      float sill=stripe(st.y-.112,d.y,.084);
      float shadeLine=stripe(st.y-.041,d.y,.113);
      float head=band(parapet-.157,d.y,.168);
      float brow=band(parapet-.276,d.y,.086);
      float end=band(corner,d.x,.508);
      float pier=stripe(st.x*.333,d.x*.333,.115);
      if(style==21.||style==23.||style==24.){
        float rhythm=stripe((st.x+.125)*.333,d.x*.333,.116);
        projected=pier-rhythm;
        size.x-=.119*pier;
        wall*=1.-.198*rhythm;
      }
      if(style==20.||style==25.){
        // Staggered balconies and recessed returns.
        float q=stripe(grid.x*.333,d.x*.333,.311);
        wall*=.952-.33*q-.226*shadeLine;
        size.y+=q*.151;
      }
      if(style==22.){
        wall*=.57+seed*.525+.24*upper+.18*sill-.261*shadeLine;
        wall=mix(wall,bounce*.262*skyFill,end*.94);
      }
      if(style==23.)size.y-=.245*upper;
      if(style==24.)wall*=.85+.248*pier+.18*upper;
      if(style==19.)wall+=vec3(.057,.041,.032)*sill*shade;
      size*=1.-.18*end;
      size.y*=1.+.134*down;
      size.x*=1.-.076*upper;
      vec2 tex=st*vec2(.088,.032);
      vec2 wear=weathering(tex,sx*vec2(.088,.032),sy*vec2(.088,.032));
      float aging=clamp(.945+.88*wear.x+.39*wear.y,.417,1.08);
      wall*=aging*(.628+.372*ground)*(.824+.176*ao);
      wall*=.979+.22*sill-.215*shadeLine+.143*end+.47*projected;
      cornice=(.39+.306*seed)*(head-.611*brow);
    }else{
      vec2 spacing=vec2(2.74,3.98);
      if(style==11.) {spacing=vec2(1.85,4.31);size=vec2(.938,.827);layer=.9;}
      else if(style==12.) {spacing=vec2(2.04,3.82);size=vec2(.583,.66);layer=.19;}
      else if(style==13.) {spacing=vec2(3.34,4.16);size=vec2(.646,.894);layer=.43;}
      else if(style==14.) {spacing=vec2(3.92,4.13);size=vec2(.83,.61);}
      else if(style==15.) {spacing=vec2(2.86,3.51);size=vec2(.636,.57);layer=.115;}
      else if(style==16.) {spacing=vec2(3.68,3.15);size=vec2(.477,.52);layer=.071;}
      else if(style==17.) {spacing=vec2(1.13,2.07);size=vec2(.826,.55);layer=.5;}
      else {spacing=vec2(1.48,4.27);size=vec2(.957,.862);layer=.84;}
      grid=st/spacing;
      freq=d/spacing;
      seed=dot(albedo.rg,vec2(.73,.27));
      if(style==12.)wall*=.969-.31*stripe(grid.y+.34,freq.y,.146);
      if(style==18.)wall*=.69+.334*stripe(grid.y-.464,freq.y,.07);
      if(style==11.)wall*=.73+.259*stripe(grid.x-.459,freq.x,.08);
      wall*=.716+.284*high;
    }
    c=fenestration(n,v,shade,ao,layer,grid,freq,size,wall,seed,style);
    c+=wall*cornice;
    if(style==17.){
      if(skyLight.y>.5)c=watchtower(c,d);
      else c+=vec3(.217,.203,.176)*(.71+.29*panes(grid,freq,size));
    }
    c=max(c,vec3(0.));
  }
  c+=albedo.rgb*props.w;
  vec3 col=atmosphere(c,wp);
  gl_FragColor=vec4(col,0.);
}
`;
export function cityAcrossBay(stage, vertexShader, sheet) {
  const layer = stage.backdrop(8, V(608, 101, 1874), 2400, 3150, stage.quality === 'lite' ? 1024 : 1536);
  return new T.ShaderMaterial({
    vertexShader,
    fragmentShader: skyline,
    uniforms: {
      ...stage.uniforms,
      weather: unit(stage.maps.wear),
      printSheet: unit(sheet ?? null),
      bulk: unit(layer.buffer.depthTexture),
      cover: unit(layer.matrix),
      stepSize: unit(layer.span / layer.buffer.width),
    },
  });
}
