"""Prints registered on the body in tools/coast/graphics.mjs."""
from shape import *
from finish import *
from glasshouse import roof, window, screen
from shell import cap_at, side, normal_side
from rear import end, wing_surface
from nose import end as prow
from wheel import radial

# All bounds are in pixels, top left origin. Textures are loaded by Three,
# which flips the PNG rows. Geometry is parameterised left to right, top down.
WORD=(180,164,320,104)
TOW=(9,721,124,148)
PARTNERS=(148,718,365,94)
CLASS=(152,824,134,58)
TECH=(300,820,70,68)
LOCATION=(538,771,518,61)
MARK=(1071,710,264,169)
STRIPE=(1344,710,264,169)
HEAD=(1620,710,310,174)
BAND=(8,899,1020,116)
CUP=(1042,906,646,108)
TIRE_TYPE=(1716,906,316,108)
NO=(193,9,292,146)
SHOP=(181,276,146,65)
PLATE=(4,7,160,338)
NAME=(345,282,159,42)


def print_on(key,rect,pos,us,vs,normal,ink=DECAL):
    x,y,w,h=rect
    if rect==PLATE:
        uv=lambda t,v:((x+(1-v)*w)/2048,1-(y+t*h)/1024)
    else:
        uv=lambda t,v:((x+t*w)/2048,1-(y+v*h)/1024)
    return surface(key,ink,pos,us,vs,face=normal,uv=uv,occlude=False)


def entry(sign):
    # Reading direction stays the same on both doors.
    def door(y,z):
        p=side(y,z,.005)
        p.x*=sign
        return p
    def race_no(u,v):
        return door(.164+sign*.462*(u-.5),.707-.245*v)
    print_on('Competition number',NO,race_no,14,7,sign*X,NUMBER)
    def team(u,v):
        return door(-.347+sign*.472*(u-.5),.646-.158*v)
    print_on('Team',WORD,team,14,8,sign*X,ENTRY)
    def name(u,v):
        p=window(.235+sign*.182*(u-.5),.279-.126*v)
        p.x=sign*(p.x+.007)
        return p
    print_on('Driver',NAME,name,9,3,sign*X,ENTRY)
    def number(u,v):
        p=window(.232+sign*.163*(u-.5),.651-.246*v)
        p.x=sign*(p.x+.006)
        return p
    print_on('Quarter light number',NO,number,9,5,sign*X,NUMBER)
    # Small team sponsor.
    def table(u,v):
        return door(.164+.217*(u-.5)*sign,.434-.094*v)
    print_on('Sponsor',SHOP,table,7,4,sign*X,ENTRY)
    def sponsors(u,v):
        return door(-.321+.426*(u-.5)*sign,.452-.105*v)
    print_on('Partners',PARTNERS,sponsors,12,4,sign*X)
    def tech(u,v):
        # Behind the sliding window on the fixed pane.
        p=window(.302+sign*.040*(u-.5),.817-.146*v)
        p.x=sign*(p.x+.007)
        return p
    print_on('Inspection',TECH,tech,4,4,sign*X)


def livery():
    batch('Body')
    entry(-1)
    entry(1)
    # The nose and roof face oncoming spectators. The wing reads from behind.
    def hood(u,v):
        return cap_at((.5-u)*.382,1.69+.229*v)+.003*Z
    print_on('Nose number',NO,hood,20,8,Z,NUMBER)
    # Enameled nose badge over the intercooler.
    a=prow(0,.552,.008)
    block('Emblem bezel',TI,a,(.131,.017,.075),.007,2)
    block('Enamel ground',MILK,a+.006*Y,(.124,.012,.068),.005,2)
    print_on('Emblem',HEAD,lambda u,v:(.11*(.5-u),a.y+.0127,.583-.061*v),2,2,Y)
    def roof_no(u,v):
        return roof((u-.5)*1.023,.558-.285*v)+.0035*Z
    print_on('Roof number',NO,roof_no,22,12,Z,NUMBER)
    def plate(u,v):
        return ((u-.5)*.327,-2.1661,.58-.149*v)
    print_on('Plate',PLATE,plate,2,2,-Y,ENTRY)
    def script(u,v):
        return end((u-.5)*.356,.758-.118*v,.0225)
    print_on('Tail',WORD,script,12,4,-Y,ENTRY)
    def rear_no(u,v):
        return screen(.311+.387*u,.842-.212*v,False)+.008*unit((.04,-.44,1))
    print_on('Backlight number',NO,rear_no,13,7,Z-Y,NUMBER)
    def class_plate(u,v):
        return end(.214+.171*u,.538-.073*v,.057)
    print_on('Class sticker',CLASS,class_plate,7,3,-Y)
    def arrow(u,v):
        return end(-.334+.083*u,.515-.098*v,.057)
    print_on('Tow',TOW,arrow,6,4,-Y)
    def crest(u,v):
        return wing_surface(1.24*(u-.5),.862-.674*v)+Z*.0024
    print_on('Rear plane',LOCATION,crest,20,12,Z)
    def cap(u,v):
        return (.929,-1.961-.172*(u-.5),1.206-.111*v)
    # Reflect only the cheek, so both point back toward the trailing edge.
    twins(print_on,'Wing tip',MARK,cap,4,2,X)
    def brow(u,v):
        return screen((.5-u)*1.871,.956-v*.153)+.004*unit((.43*(.5-u),.68,1))
    print_on('Sun strip',BAND,brow,36,4,Y+Z)
    batch('Steering')
    print_on('Horn pad',MARK,lambda u,v:((u-.5)*.048,-.0228,.0153-.0306*v),2,2,-Y)
    batch('Wheel')
    for i in range(2):
        def writing(u,v):
            a=pi*(.5+i)-1.04*(u-.5)
            return radial(.297-.046*v,a,.122)
        print_on('Compound',CUP,writing,22,3,X,CHALK)
        def pressure(u,v):
            return radial(.292-.043*v,pi*i-.564*(u-.5),.122)
        print_on('Dimension',TIRE_TYPE,pressure,14,2,X,CHALK)


def racing_helmet():
    batch('Helmet')
    # Reuse the helmet ellipsoid so the graphics stay beneath the bridge
    # of the visor when the head moves.
    def shell(a,b,r=.0022):
        return V(((.143+r)*sin(a)*cos(b),(.169+r)*cos(a)*cos(b)-.01,(.167+r)*sin(b)))
    twins(print_on,'Cheek',STRIPE,lambda u,v:shell(2.68-1.2*u,.224-.675*v),14,10,X-Y)
    print_on('Helmet number',NO,lambda u,v:shell((.5-u)*.911,.89-.332*v,.005),10,5,Y+Z,DARK_NO)
    batch('Body')


def graphics():
    livery()
    racing_helmet()
