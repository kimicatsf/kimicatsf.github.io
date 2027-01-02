"""Small surfaced-part workbench for Blender. Dimensions are in metres.

X points to the right, Y to the nose, Z upwards. The static tire patch is
at Z=0. A part is kept editable, then batched by moving group for the game.
"""
from math import sin, cos, sqrt, pi, tau, atan2
from bisect import bisect_right
from dataclasses import dataclass
from mathutils import Vector, Matrix, Quaternion

V = Vector
X, Y, Z = V((1,0,0)), V((0,1,0)), V((0,0,1))


def clamp(t, a=0, b=1):
    return max(a, min(b, t))


def mix(a, b, t):
    return a + (b - a) * t


def smooth(a, b, x):
    t = clamp((x-a)/(b-a))
    return t*t*(3-2*t)


def seq(steps, low=0, high=1):
    return [mix(low, high, i/steps) for i in range(steps+1)]


def unit(v):
    v=V(v)
    v.normalize()
    return v


def profile(*points):
    """Shape-preserving Hermite interpolation with optional slope per station."""
    knots=[p[0] for p in points]
    heights=[p[1] for p in points]
    h=[b-a for a,b in zip(knots,knots[1:])]
    m=[(b-a)/step for a,b,step in zip(heights,heights[1:],h)]
    slope=[]
    for i,p in enumerate(points):
        if len(p)>2:
            slope.append(p[2])
        elif i==0 or i==len(points)-1:
            slope.append(m[0] if i==0 else m[-1])
        elif m[i-1]*m[i]<=0:
            slope.append(0)
        else:
            a,b=2*h[i]+h[i-1],2*h[i-1]+h[i]
            slope.append((a+b)/(a/m[i-1]+b/m[i]))
    def value(t):
        i=max(0,min(len(h)-1,bisect_right(knots,t)-1))
        u=clamp((t-knots[i])/h[i]);v=1-u
        return (2*u+1)*v*v*heights[i]+(1+2*v)*u*u*heights[i+1]+h[i]*u*v*(v*slope[i]-u*slope[i+1])
    return value


def curve(points, steps=6, loop=False):
    """Centripetal Catmull-Rom with a straight continuation at open ends."""
    p=list(map(V,points))
    p=[p[-1] if loop else 2*p[0]-p[1],*p]
    p+=p[1:3] if loop else [2*p[-1]-p[-2]]
    result=[]
    for i in range(1,len(p)-2):
        a,b,c,d=p[i-1:i+3]
        u=sqrt(max(1e-9,(b-a).length));v=sqrt(max(1e-9,(c-b).length));w=sqrt(max(1e-9,(d-c).length))
        slope0=v*((b-a)/u-(c-a)/(u+v)+(c-b)/v)
        slope1=v*((c-b)/v-(d-b)/(v+w)+(d-c)/w)
        for j in range(steps):
            t=j/steps;s=1-t
            result.append((2*t+1)*s*s*b+(1+2*s)*t*t*c+t*s*(s*slope0-t*slope1))
    if not loop:result.append(p[-2])
    return result


@dataclass
class Patch:
    name: str
    group: str
    finish: int
    vertices: list
    faces: list
    normals: list
    uv: list
    shade: float
    occluder: bool


parts=[]
group='Body'


def batch(name):
    global group
    group=name


def patch(name,finish,p,faces,n=None,uv=None,shade=1,occlude=True):
    points=[V(x) for x in p]
    if n is None:
        n=[V((0,0,0)) for _ in p]
        for face in faces:
            a,b,c=face[0],face[1],face[-1]
            axis=(points[b]-points[a]).cross(points[c]-points[a]).normalized()
            for i in face:n[i]+=axis
    normals=[unit(x) if V(x).length_squared>1e-12 else Z.copy() for x in n]
    texcoords=uv if uv is not None else [(0,0)]*len(p)
    result=Patch(name,group,finish,points,list(faces),normals,texcoords,shade,occlude)
    parts.append(result)
    return result


def surface(name,mat,pos,us,vs,face=None,flip=False,norm=None,uv=None,loop_u=False,loop_v=False,**kw):
    """Tensor product patch. An outside normal chooses winding for the entire patch."""
    if isinstance(us,int):us=seq(us)
    if isinstance(vs,int):vs=seq(vs)
    if loop_u:us=us[:-1]
    if loop_v:vs=vs[:-1]
    nx,ny=len(us),len(vs)
    p=[V(pos(u,v)) for v in vs for u in us]
    if face is not None:
        ix,iy=(nx-1)//2,(ny-1)//2
        k=iy*nx+ix
        d=(p[k+1]-p[k]).cross(p[k+nx]-p[k])
        flip=d.dot(V(face))<0
    indices=[]
    for j in range(ny-1+int(loop_v)):
        for i in range(nx-1+int(loop_u)):
            a=j*nx+i;b=j*nx+(i+1)%nx
            c=((j+1)%ny)*nx+(i+1)%nx;d=((j+1)%ny)*nx+i
            indices.append((a,d,c,b) if flip else (a,b,c,d))
    n=[]
    for j,v in enumerate(vs):
        for i,u in enumerate(us):
            if norm is not None:
                n.append(norm(u,v))
                continue
            # Equal weight to adjacent tangents, even around narrow bevels.
            k=j*nx+i
            p0=p[j*nx+((i-1)%nx if loop_u else max(0,i-1))]
            p1=p[j*nx+((i+1)%nx if loop_u else min(nx-1,i+1))]
            q0=p[((j-1)%ny if loop_v else max(0,j-1))*nx+i]
            q1=p[((j+1)%ny if loop_v else min(ny-1,j+1))*nx+i]
            a=(p[k]-p0).normalized()+(p1-p[k]).normalized()
            b=(p[k]-q0).normalized()+(q1-p[k]).normalized()
            n.append(b.cross(a) if flip else a.cross(b))
    tex=[uv(u,v) for v in vs for u in us] if uv else None
    return patch(name,mat,p,indices,n,tex,**kw)


def block(name,mat,center,size,r=.001,steps=1,rotation=None,**kw):
    """Rounded billet with exact face, corner and edge normals."""
    corners=V(size)*.5
    r=max(1e-6,min(r,min(corners)*.98))
    inside=corners-V((r,r,r))
    center=V(center)
    def rot(v):
        return rotation@v if rotation is not None else v
    verts=[];norms=[];faces=[]
    axes=[X,Y,Z]
    for i in range(3):
        j,k=(i+1)%3,(i+2)%3
        for sign in [-1,1]:
            def edge(idx):
                vals=seq(steps,inside[idx],corners[idx])
                return [-v for v in reversed(vals)]+vals
            n=len(edge(j))
            start=len(verts)
            for l,v in enumerate(edge(k)):
                for m,u in enumerate(edge(j)):
                    p=axes[i]*(corners[i]*sign)+axes[j]*u+axes[k]*v
                    c=V(tuple(clamp(x,-b,b) for x,b in zip(p,inside)))
                    normal=(p-c).normalized()
                    verts.append(center+rot(c+r*normal));norms.append(rot(normal))
                    if l and m:
                        a=start+l*n+m
                        tri=(a-n-1,a-n,a,a-1)
                        faces.append(tri if sign>0 else tuple(reversed(tri)))
    return patch(name,mat,verts,faces,norms,**kw)


def axes(direction):
    n=unit(direction)
    b=(Z if abs(n.z)<.94 else X)
    u=b.cross(n).normalized()
    return u,n.cross(u),n


def circle(name,mat,center,direction,r,steps=16,**kw):
    u,v,n=axes(direction)
    points=[V(center)+(u*cos(a)+v*sin(a))*r for a in seq(steps,0,tau)[:-1]]
    return patch(name,mat,points,[tuple(range(steps))],[n]*steps,**kw)


def lathe(name,mat,origin,axis,profile,n=24,flip=False,**kw):
    """List of (radius, axial depth) samples. Increasing depth faces out."""
    a,b,c=axes(axis)
    o=V(origin)
    def position(theta,i):
        r,h=profile[i]
        return o+c*h+r*(a*cos(theta)+b*sin(theta))
    return surface(name,mat,position,seq(n,0,tau),list(range(len(profile))),flip=flip,loop_u=True,**kw)


def cylinder(name,mat,p0,p1,r,n=16,bevel=0,closed=True,**kw):
    a=V(p0);b=V(p1);h=(b-a).length
    r0=min(r*.8,h*.36,bevel)
    samples=[(r,0),(r,h)]
    if r0>0:
        samples=[(r-r0,0),(r-.28*r0,.28*r0),(r,r0),(r,h-r0),(r-.28*r0,h-.28*r0),(r-r0,h)]
    part=lathe(name,mat,a,b-a,samples,n,**kw)
    if closed:
        circle(name,mat,a,a-b,r-r0,n,**kw)
        circle(name,mat,b,b-a,r-r0,n,**kw)
    return part


def tube(name,mat,points,r,n=8,closed=False,caps=False,**kw):
    """Sweep a profile along a guide with a parallel-transport frame."""
    positions=list(map(V,points))
    axes0=[];axes1=[];vertices=[];faces=[];normals=[]
    previous=None
    for i,p in enumerate(positions):
        a=positions[i-1] if i>0 or closed else p
        b=positions[(i+1)%len(positions)] if i+1<len(positions) or closed else p
        tangent=((p-a).normalized()+(b-p).normalized()).normalized()
        if previous is None:
            u,v,_=axes(tangent)
        else:
            u=previous.rotation_difference(tangent)@u
            v=tangent.cross(u).normalized()
        previous=tangent
        axes0.append(u);axes1.append(v)
    if closed:
        axis=axes0[0].cross(axes1[0])
        offset=atan2(axis.dot(axes0[-1].cross(axes0[0])),axes0[-1].dot(axes0[0]))
    else:offset=0
    for i,(p,a,b) in enumerate(zip(positions,axes0,axes1)):
        radius=r[i] if isinstance(r,(tuple,list)) else r
        for j in range(n):
            theta=(j/n)*tau+offset*i/len(positions)
            normal=a*cos(theta)+b*sin(theta)
            vertices.append(p+radius*normal);normals.append(normal)
            if i>0 or closed:
                k=(i-1)%len(positions)
                l=(j+1)%n
                faces.append((k*n+j,k*n+l,i*n+l,i*n+j))
    if caps and not closed:
        # Duplicate the last ring so the ends retain a sharp cutoff.
        for ring,sign in [(0,-1),(len(positions)-1,1)]:
            tangent=axes0[ring].cross(axes1[ring])*sign
            start=len(vertices)
            vertices.extend(vertices[ring*n:(ring+1)*n])
            normals.extend([tangent]*n)
            row=tuple(range(start,start+n))
            faces.append(row if sign>0 else row[::-1])
    return patch(name,mat,vertices,faces,normals,**kw)


def ellipsoid(name,mat,center,size,n=16,rings=10,rotation=None,**kw):
    o=V(center)
    def apply(v):
        return rotation@v if rotation is not None else v
    def at(u,v):
        return V((cos(u)*cos(v),sin(u)*cos(v),sin(v)))
    def pos(u,v):
        return o+apply(V(tuple(a*b for a,b in zip(at(u,v),size))))
    def norm(u,v):
        return apply(V(tuple(a/b for a,b in zip(at(u,v),size))))
    return surface(name,mat,pos,seq(n,0,tau),seq(rings,-pi/2,pi/2),loop_u=True,norm=norm,**kw)


def mirror(part,axis=0):
    def neg(p):
        v=p.copy();v[axis]*=-1;return v
    result=Patch(part.name+' opposite',part.group,part.finish,[neg(p) for p in part.vertices],
                 [tuple(reversed(face)) for face in part.faces],[neg(n) for n in part.normals],
                 part.uv.copy(),part.shade,part.occluder)
    parts.append(result)
    return result


def twins(fn,*args,**kw):
    start=len(parts)
    fn(*args,**kw)
    for p in parts[start:]:mirror(p)


def profileTube(name,mat,pairs,n=8,**kw):
    return tube(name,mat,[p for p,r in pairs],[r for p,r in pairs],n=n,**kw)


def blade(name,mat,outline,axis,width,**kw):
    axis=unit(axis)
    pts=[V(p) for p in outline]
    if (pts[1]-pts[0]).cross(pts[2]-pts[1]).dot(axis)<0:pts.reverse()
    ring=pts+[pts[0]]
    surface(name,mat,lambda i,j:ring[i]+axis*((j-.5)*width),list(range(len(ring))),1,loop_u=True,**kw)
    for sign in (-1,1):
        cap=[p+axis*(sign*width*.5) for p in pts]
        if sign<0:cap.reverse()
        patch(name,mat,cap,[tuple(range(len(cap)))],[axis*sign]*len(cap),**kw)
