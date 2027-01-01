"""Hand-painted dash ornament. Model the clay casting in millimetres.
The upper part rocks on the collar. Its centre of rotation is also
defined in coast/core/bobble.mjs in exported vehicle coordinates.
"""
from shape import *
from finish import *
from controls import print_layer, transfer, SIGIL, NUMBER77

BASE=V((.085,.351,.839))
HINGE=V((0,0,66))
EYES=100


def plinth():
    # The rubber wedge conforms to the rake of the flocked shelf.
    cylinder('Foot',SEAL,(0,0,-12),(0,0,10),38,24,1.2)
    cylinder('Gold edge',HONEY,(0,0,9),(0,0,13),38.4,28,1.2)
    cylinder('Lacquer',GLAZE,(0,0,10.8),(0,0,16),37.8,32,2)
    cylinder('Velvet',JADE,(0,0,15),(0,0,17.6),35.6,28,1.1)
    # Small haunches and a pair of paws planted on the velvet.
    ellipsoid('Chest',PORCELAIN,(0,3,39),(22.8,19.8,24),24,12)
    ellipsoid('Bib',SNOW,(0,-8,37),(16,10.2,18.5),16,9)
    for s in (-1,1):
        ellipsoid('Back foot',FAWN,(s*19,3,27),(11.2,12,11.5),14,9)
        ellipsoid('Foreleg',PORCELAIN,(s*12,-9,38),(7.5,9,16),14,10,
                  rotation=Matrix.Rotation(-.21,3,'X'))
        for r in (30,35):
            tube('Tabby cuff',FAWN,curve([(s*18,-10,r-2),(s*16.8,-16,r),
                 (s*13.2,-18.4,r+1),(s*9,-17,r+1.8)],3),1.3,6)
        ellipsoid('Mitten',SNOW,(s*11.6,-16,22.5),(9.6,10.4,7.25),16,9)
        for j in (-1,1):
            tube('Toe seam',FAWN,curve([(s*11.6+3*j,-25.1,19.4),(s*11.6+3*j,-25.93,22),
                 (s*11.6+3*j,-25.21,24.6),(s*11.6+3*j,-23.68,26)],2),.47,5)
    # Between the rear paws, curl the ringed tail around the right haunch.
    path=curve([(0,14,24),(12,19,25),(25,15,25),(31,0,24),(31,-8,27),
                (27,-11,34),(27,-9,41),(30,-5,44)],3)
    shank=tube('Tail',PORCELAIN,path,5,12)
    bands={CHESTNUT:[],FAWN:[],PORCELAIN:[]}
    for i,f in enumerate(shank.faces):
        row=i//12
        mat=CHESTNUT if row in (8,13,17) else FAWN if row>=19 else PORCELAIN
        bands[mat].append(f)
    shank.faces=bands[PORCELAIN]
    for mat in (CHESTNUT,FAWN):
        patch('Tail ring',mat,shank.vertices,bands[mat],shank.normals)
    ellipsoid('Tail tip',FAWN,path[-1],(5,5,5),12,6)
    # Two sevens on the little medallion.
    cylinder('Band edge',GLAZE,(0,1,51),(0,1,60),20.25,22,2)
    cylinder('Ribbon',JADE,(0,1,51.7),(0,1,59.3),20.56,24,1.1)
    tube('Bail',HONEY,[(2.2*cos(a),-20,52+3.7*sin(a)) for a in seq(16,0,tau)[:-1]],.9,6,True)
    cylinder('Tag',HONEY,(0,-20,44.5),(0,-23,44.5),8.5,20,1)
    circle('Inset',GLAZE,(0,-23.17,44.5),-Y,7,22)
    transfer('Birthday',NUMBER77,(0,-23.53,44.5),11.5,6.5)
    cylinder('Swivel',SEAL,(0,0,57),(0,0,72),8,12)
    tube('Spring',TI,[(9*cos(a),9*sin(a),59+.39*a) for a in seq(64,0,tau*5)],1.14,6)


def spot(x,z):
    return V((x,-33*sqrt(max(.001,1-(x/42)**2-((z-EYES)/31)**2)),z))


def cabochon(x,z,rx,rz,mat,pad,bulge=0,lift=0):
    # Nested curved glazes follow the cast face at equal depth, so
    # looking from the passenger seat never reveals a flat decal.
    def point(a,r):
        p=spot(x+rx*r*cos(a),z+rz*r*sin(a)+lift*r*cos(a))
        n=unit((p.x/42**2,p.y/33**2,(p.z-EYES)/31**2))
        return p+n*(pad+bulge*(1-r*r))
    return surface('Cameo',mat,point,seq(24 if rx>3 else 10,0,tau),
                   seq(4 if rx>3 else 2,.001,1),loop_u=True,face=-Y,occlude=False)


def eyes(s):
    # Slight rise towards the ear. Seafoam crescent under a dark pupil,
    # two glints, open pale bridge and a trio of much smaller freckles.
    x=s*19.48
    cabochon(x,99,8.91,8.42,GLAZE,.36,.62,1.32*s)
    cabochon(x,99,7.73,7.47,JADE,.89,.65,1.13*s)
    cabochon(x-s*1.58,100.26,5.3,6.23,GLAZE,1.54,.82,.62*s)
    cabochon(x-s*1.58-1.98,103.24,1.96,2.08,SNOW,2.45,.28)
    cabochon(x-s*1.58+2.53,99.87,.89,.97,SNOW,2.41,.19)
    for i,(xx,zz,r) in enumerate([(5.26,98.95,.78),(8.6,99.5,.91),(7.61,96.78,.84)]):
        cabochon(s*xx,zz+(i%2)*.42*s,r,r,CHESTNUT,.46,.27)
    # Fit the actual cheek graphic around the side of the cast.
    def flank(u,v):
        a=.813+u*.929
        b=.122-.671*v+.31*u
        return V((s*42.5*cos(b)*sin(a),-33.6*cos(b)*cos(a),EYES+31.54*sin(b)))
    print_layer('Joined stripes',SIGIL,flank,s*X,16,9,UNDERGLAZE)


def rounded_ear(s):
    outline=curve([(16,-4,124),(22,-9,131),(30,-12,138),(37,-13,141),
                   (41,-12,137),(41,-10,128),(40,-8,118),(36,-6,110),
                   (28,-8,112),(23,-7,117)],3,True)
    centre=V((32,-10,125))
    def shell(name,mat,values):
        def point(i,j):
            r,h=values[j]
            p=mix(centre,outline[i],r)+h*Y
            p.x*=s
            return p
        surface(name,mat,point,list(range(len(outline)+1)),list(range(len(values))),loop_u=True,flip=s==1)
    shell('Outer ear',FAWN,[(.001,16),(.63,13),(.88,9.7),(1.04,4.4),(1.066,.73),(.98,-1.92)])
    shell('Ear rim',PORCELAIN,[(.98,-1.92),(.89,-3.21),(.771,-3.51),(.67,-3.11),(.59,-1.85)])
    shell('Inner ear',BLUSH,[(.59,-1.85),(.521,.1),(.376,1.38),(.002,1.69)])


def face():
    ellipsoid('Casting',PORCELAIN,(0,0,EYES),(42,33,31),42,26)
    for s in (-1,1):
        eyes(s)
        rounded_ear(s)
        # Curve of the whisker pad, sculpted lip and two cheek rosettes.
        ellipsoid('Muzzle',SNOW,(s*6.2,-29.44,89.7),(10.1,4.89,6.68),20,11)
        path=curve([(0,-34.5,88.8),(s*3.8,-34.48,87.02),(s*7.37,-34.41,86.65),(s*10.25,-33,87.91)],4)
        tube('Lip',GLAZE,path,.62,6)
        ellipsoid('Smile',GLAZE,path[-1],(.7,.68,.71),8,5)
        for x,z,r in [(27.4,114.3,3.3),(32,109.8,2.16)]:
            cabochon(s*x,z,r,r*.73,FAWN,.32,.08,-1.12*s)
            cabochon(s*(x+.4),z-.7,r*.61,r*.45,CHESTNUT,.52,.09,-.81*s)
        # Forehead taper runs into the glaze on the back of the head.
        for i in (0,1):
            a0=1.91+.14*i
            def line(a,v):
                f=(a-a0)/(4.11-a0)
                x=.087+.279*i+.19*f
                x+=.094*sin(3*f+.41*i)*f+.066*(v*2-1)*sin(pi*f)**.56
                return V((42.4*s*sin(x),-33.52*cos(x)*sin(a),EYES-31.49*cos(x)*cos(a)))
            surface('Taper',FAWN if i else CHESTNUT,line,seq(25,a0,4.11),3,face=Z)
    tube('Philtrum',GLAZE,[(0,-34.9,91),(0,-34.5,88.8)],.62,7)
    # Heart nose with a rounded tip.
    ring=curve([(-4,0,94),(-2.6,0,95.6),(0,0,95.5),(2.6,0,95.6),(4,0,94),
                (2.4,0,91.8),(0,0,90),(-2.4,0,91.8)],3,True)
    def bridge(i,t):
        p=mix(V((0,0,93)),ring[i],t)
        p.y=-36.8+2.9*t**3
        return p
    surface('Nose',BLUSH,bridge,list(range(len(ring)+1)),seq(5,.002,1.135),face=-Y,loop_u=True)
    ellipsoid('Highlight',SNOW,(-1.43,-36.54,94.16),(1,.145,.59),10,6)


def lucky():
    start=len(parts)
    batch('Lucky')
    plinth()
    batch('Kitten')
    face()
    yaw=Matrix.Rotation(-.293,3,'Z')
    tilt=Matrix.Rotation(-.187,3,'X')
    pivot=V((0,0,EYES))
    for piece in parts[start:]:
        if piece.group=='Kitten':
            piece.vertices=[pivot+tilt@(p-pivot) for p in piece.vertices]
            piece.normals=[tilt@n for n in piece.normals]
        piece.vertices=[BASE+.001*(yaw@p) for p in piece.vertices]
        piece.normals=[yaw@n for n in piece.normals]
    batch('Body')
