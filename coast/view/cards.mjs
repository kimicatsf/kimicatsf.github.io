// Reflectors for the parked single-seater alone. Card coordinates are measured
// from the middle of the car on the road plane. The strip boxes beside
// the sills use narrower diffusers than the large one above the cockpit.
export const boxes = /* glsl */ `
uniform vec4 wheels;
uniform float showroom;
float card(vec3 p,vec3 v,float distance,vec2 center,vec2 radius,float feather) {
 if(v.z<.08)return 0.;
 float t=(distance-p.z)/v.z;
 vec2 x=p.xy+v.xy*t-center;
 vec2 w=radius-abs(x);
 float rim=(.026+feather*t)*1.432;
 vec2 edges=smoothstep(vec2(-rim),vec2(rim),w);
 float face=1.-.23*min(1.,abs(x.y/radius.y));
 return edges.x*edges.y*face;
}
void bounce(inout vec3 skyImage,inout vec3 fill,vec3 n,vec3 r,vec3 p,float ao,float rough,float metal){
 vec3 up=groundPlane.xyz;
 vec3 across=normalize(cross(vec3(wheels.z,0.,wheels.w),up));
 vec3 along=cross(up,across);
 mat3 local=transpose(mat3(across,up,along));
 vec3 base=vec3(wheels.x,0.,wheels.y);
 base.y=-dot(groundPlane,vec4(base,1.))/up.y;
 vec3 o=local*(p-base),d=local*r,b=local*n;
 float w=rough*rough*.72;
 float side=d.x<0.?-1.:1.;
 vec3 face=vec3(d.zy,d.x*side),a=vec3(o.zy,o.x*side);
 float shoulder=card(a,face,3.82,vec2(-.5,2.37),vec2(5.18,.51),w);
 float line=card(a,face,3.06,vec2(.731,.89),vec2(4.53,.16),w);
 float high=card(o.xzy,d.xzy,4.67,vec2(-1.,.36),vec2(3.19,4.5),w+.145);
 float front=card(o,d,4.3,vec2(.16,1.91),vec2(2.86,.69),w+.075);
 float back=card(-o,-d,4.57,vec2(.68,-2.21),vec2(2.28,1.14),w);
 vec3 soft=vec3(.912,.974,1.065);
 vec3 white=vec3(1.,.937,.819);
 // The shaded lower portions of the sidepods retain contrast, as though
 // the light stands had a black skirt below the bottom of the boxes.
 float skirt=card(a,face,3.54,vec2(-.86,.348),vec2(5.2,.27),w+.038);
 vec3 glint=(.561*line+1.23*shoulder+.613*high)*soft+(.836*front+.927*back)*white;
 float top=sat(.55+b.y*.71);
 float sideFill=abs(b.x);
 float faceFill=abs(b.z);
 vec3 light=soft*(.071*top+.102*sideFill)+white*(.12*faceFill+.029);
 skyImage+=showroom*ao*(glint*(1.-.89*rough)-.6*skirt*skyImage);
 fill+=light*(1.-metal*.53)*ao*showroom;
}
`;
