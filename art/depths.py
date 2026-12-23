"""New foes, the first boss, machines and floor props.
Run from vlan-depths: blender -b --factory-startup -P art/depths.py
Add names after -- to render only some of them, for example: -- wasp crab
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from kit import *

only=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
scene.cycles.samples=24
jade=mat('Jade',(.01,.62,.48))
steel=mat('Steel',(.2,.27,.42),.8)
dark=mat('Iron',(.05,.06,.13),.8)
glass=mat('Glass',(.04,.42,.9),.15,.22)
lava=mat('Lava',(1,.11,.01),.1,1.5)
sun=mat('Sun',(1,.4,.03),.1,.9)
violet=mat('Violet',(.3,.03,.85),.1,.45)
leaf=mat('Leaf',(.01,.6,.3),.1,.6)
petal=mat('Petal',(1,.07,.24),.1,.22)
stone=mat('Stone',(.26,.3,.46),.15)
wood=mat('Wood',(.3,.1,.07),.1)

def want(name): return not only or name in only
def box(pos,size,m,angle=0,bev=.08):
    b.ops.mesh.primitive_cube_add(location=pos)
    ob=b.context.object
    ob.scale=[v/2 for v in size]
    ob.rotation_euler[1]=angle
    b.ops.object.transform_apply(location=False,rotation=False,scale=True)
    mod=ob.modifiers.new('edge','BEVEL'); mod.width=bev; mod.segments=3
    return finish(ob,m)
def rod(p,q,r,m,r2=None):
    p,q=Vector(p),Vector(q)
    b.ops.mesh.primitive_cone_add(vertices=20,radius1=r,radius2=r if r2 is None else r2,depth=(q-p).length,location=(p+q)/2)
    ob=b.context.object
    ob.rotation_euler=(q-p).to_track_quat('Z','Y').to_euler()
    for f in ob.data.polygons:f.use_smooth=len(f.vertices)==4
    return finish(ob,m)
def gear(x,y,z,r,m,n=12,t=.5):
    b.ops.mesh.primitive_cylinder_add(vertices=48,radius=r,depth=t,location=(x,y,z),rotation=(pi/2,0,0)); finish(b.context.object,m)
    for i in range(n):
        a=i*2*pi/n
        box((x+cos(a)*r,y,z+sin(a)*r),(r*.3,t*.9,r*.24),m,-a,.04)
def pane(pts,y,m,depth=.12):
    plate(pts,y,m,1,depth)

# ---------------------------------------------------------------- foes, four frames each, facing right
cam.data.ortho_scale=8.4
for i in range(4):
    beat=sin(i*pi/2); swing=cos(i*pi/2)
    if want('ram'):
        # Heavy siege beetle: layered steel shell, one long horn
        for s in (-1,1):
            for j in range(3):
                x=-1.9+j*1.65
                k=x+s*beat*.35*(1 if j%2 else -1)
                rod((x,-.4*s,-1.1),(k-.1,-.9*s,-2),.26,dark)
                rod((k-.1,-.9*s,-2),(k+.35,-.9*s,-3.05),.24,brass,.12)
        oval((-.7,0,-.1),(2.75,1.6,1.9),dark)
        for j in range(4):
            x=-2.7+j*1.12
            oval((x,-.1,.25+.12*j),(.92,1.72,1.85-.16*abs(j-2)),steel if j%2 else indigo,-.25)
            gem(x,-1.8,.55,.2,.5,coral if j%2 else sun)
        oval((2.1,-.3,-.45),(1.25,1.15,1.15),ink)
        plate([(1.35,.55),(2.6,.95),(3.3,.05),(2.2,-.05)],-1.1,brass)
        rod((2.5,-.5,.2),(3.7,-.6,1.35),.42,pearl,.24)
        rod((3.7,-.6,1.35),(3.62,-.6,2.95),.24,pearl,.03)
        rod((2.9,-.7,-.7),(4.05,-.8,-.1),.24,pearl,.03)
        oval((2.55,-1.35,-.4),(.42,.2,.2),lava,.35)
        render('ram'+str(i),192)
    if want('wasp'):
        # Flood wasp with four glass wings and a loaded stinger
        for s in (-1,1):
            tip=2.2+beat*.6*s
            plate([(-.4,.8),(-1.5,tip+.6),(-3.2,tip+.1),(-2.5,1.1),(-1,.35)],.6-s*.5,glass)
            plate([(.1,.8),(.7,tip+.95),(-.75,tip+.5),(-.55,1)],.3-s*.5,aqua)
        for j in range(5):
            r=1.15-.17*j
            oval((-1-.52*j,0,-.25-.42*j),(r*.72,r,r),sun if j%2==0 else ink,.7)
        rod((-3.2,0,-2.05),(-3.85,0,-3.3),.24,brass,.01)
        oval((-3.85,0,-3.3),(.22,.22,.22),rose)
        oval((.35,0,.25),(1.2,1.1,1.1),indigo)
        oval((1.75,-.1,.35),(1.05,1,1),ink)
        plate([(.9,1),(2,1.6),(2.6,.7),(1.6,.75)],-.8,brass)
        oval((2.15,-.85,.4),(.5,.25,.42),rose,-.3)
        oval((2.3,-1.05,.45),(.2,.12,.18),white)
        for s in (0,1):
            rod((2.1,-.2,1.05),(3+s*.4,-.3-s*.4,2.2-s*.3),.07,brass)
            oval((3+s*.4,-.3-s*.4,2.2-s*.3),(.16,.16,.16),aqua)
            rod((.3+s*.8,-.3,-.6),(.9+s*.7,-.6,-1.9+beat*.15),.1,brass,.03)
        render('wasp'+str(i),192)
    if want('turret'):
        # Broadcast tower: armoured base, twin horns that shout in every direction
        box((0,0,-2.75),(4.2,2.4,.75),dark)
        box((0,-.2,-2.25),(3.3,2.2,.5),brass)
        rod((0,0,-2.1),(0,0,-.3),1.05,steel,.72)
        for j in range(3): hoop((0,-.95,-1.8+j*.55),.5,.07,aqua if j!=i%3 else white)
        oval((0,0,.55),(1.5,1.35,1.35),indigo)
        a=.18*beat
        for s in (-1,1):
            rod((s*1,-.15,.6+a*s),(s*2.7,-.3,1.25+a*s*2),.36,brass,1.05)
            oval((s*2.75,-.32,1.27+a*s*2),(.26,.92,.92),ink)
            oval((s*2.86,-.36,1.31+a*s*2),(.14,.5,.5),lava)
        rod((0,0,1.7),(0,0,2.9),.12,pearl)
        gem(0,0,3.15,.3,.5,rose if i%2 else white)
        oval((0,-1.2,.62),(.78,.34,.52),ink)
        oval((0,-1.45,.62),(.5,.2,.2+.06*i),rose)
        render('turret'+str(i),192)
    if want('crab'):
        # Port crab: big plugs for claws. Frame 1 crouches, frame 2 and 3 are airborne
        drop=[0,-.55,.35,.15][i]; reach=[0,-.25,.6,.35][i]
        for s in (-1,1):
            for j in range(3):
                x=s*(1.1+j*.55)
                rod((x,.1,-.7+drop),(x+s*(.75+.15*j),0,-1.1+drop*.5-(i>1)*.5),.2,dark)
                rod((x+s*(.75+.15*j),0,-1.1+drop*.5-(i>1)*.5),(x+s*(.5+.3*j),-.2,-2.75-(i>1)*.45),.17,coral,.05)
            z=.35+drop+reach
            rod((s*1.6,-.4,0+drop),(s*2.75,-.8,z),.33,coral)
            box((s*3.05,-.9,z+.75),(1.35,1.1,1.25),coral,s*.12,.2)
            for k in (-1,1): box((s*3.05+k*.36,-.9,z+1.75),(.3,.55,.95),brass,s*.12,.05)
            box((s*3.05,-1.5,z+.75),(.7,.12,.3),sun,s*.12,.04)
        oval((0,0,-.35+drop),(2.15,1.5,1.2),coral)
        oval((0,-.35,.15+drop),(1.85,1.3,.95),indigo)
        plate([(-1.35,.35+drop),(0,1.5+drop),(1.35,.35+drop),(0,-.05+drop)],-1.35,brass)
        for s in (-1,1):
            rod((s*.65,-.6,.8+drop),(s*.85,-.9,1.75+drop),.12,dark)
            oval((s*.85,-1,1.95+drop),(.36,.32,.36),ink)
            oval((s*.85,-1.28,1.98+drop),(.2,.12,.24),lava)
        for k in range(4): gem(-.72+.48*k,-1.62,-.55+drop,.13,.26,white)
        render('crab'+str(i),192)
    if want('clone'):
        # Address thief: a slab of jelly wearing a stolen name plate
        wob=.18*beat
        box((0,0,-.6),(4.6+wob*2,2.4,4.2-wob*2),glass,0,.75)
        box((0,-.35,-.6),(3.9+wob*2,2.2,3.5-wob*2),violet,0,.6)
        for k in range(5): oval((-1.9+.95*k,-.3,1.65-wob+.22*sin(k*2+i)),(.5,.8,.55),violet)
        box((0,-1.55,-1.55),(3.5,.3,.95),ink)
        for k in range(6): box((-1.4+.56*k,-1.75,-1.55),(.36,.12,.5),[aqua,sun,rose][(k+i)%3],0,.03)
        plate([(-1.55,.95),(1.55,.95),(1.2,-.65),(0,-.95),(-1.2,-.65)],-1.35,pearl)
        for s in (-1,1): oval((s*.66,-1.85,.18),(.42,.14,.2),ink,s*.35)
        render('clone'+str(i),192)
    if want('phantom'):
        # Evil twin: hooded courier made of radio noise
        for j in range(4):
            pts=[]
            for n in range(18):
                t=n/17
                pts.append((-.5+j*.45-t*(1.9-.55*j)+.4*sin(t*5+i*pi/2+j)*t,.3-j*.1,-.6-t*(2.9-.25*abs(j-1.5))))
            ribbon(pts,.55-.05*j,indigo if j%2 else violet)
        oval((.1,0,-.6),(1.4,1,1.5),indigo)
        oval((.15,0,1.15),(1.75,1.3,1.75),dark)
        plate([(-1.3,1.2),(-.9,2.9),(.3,3.75),(1.7,2.7),(1.95,1.3),(.4,2.35)],-.7,purple)
        oval((.5,-.85,.95),(1.2,.75,1.15),ink)
        for x in (.2,1.1): oval((x,-1.62,1.05),(.2,.12,.42),rose,-.25)
        for k in range(3):
            r=.65+.42*k
            for a in (-.5,-.17,.17,.5): oval((2+r*cos(a),-.6,-.3+r*sin(a)*1.5),(.12,.12,.12),aqua if (k+i)%3 else white)
        plate([(.9,-.5),(3.3,.1+beat*.2),(2.6,-.6),(1.2,-1.05)],-.5,aqua)
        render('phantom'+str(i),192)

# ---------------------------------------------------------------- the first guardian: the Echo Flood
if want('flood'):
    cam.data.ortho_scale=9
    for k,(r,m) in enumerate([(3.55,steel),(3.1,indigo),(2.62,steel)]): hoop((0,.6-.2*k,0),r,.16,m)
    for i in range(12):
        a=i*pi/6
        rod((2.4*cos(a),.2,2.4*sin(a)),(3.75*cos(a),-.1,3.75*sin(a)),.2,pearl,.52)
        oval((3.8*cos(a),-.35,3.8*sin(a)),(.36,.2,.36),aqua if i%2 else rose)
    oval((0,0,0),(2.35,1.5,2.35),ink)
    for r,m in [(2,pearl),(1.62,steel),(1.24,pearl)]: hoop((0,-1.2,0),r,.12,m)
    oval((0,-1.35,-.35),(1.3,.6,.95),dark)
    for k in range(7): gem(-.9+.3*k,-1.95,-.35,.11,.75-.13*abs(k-3),white)
    for s in (-1,1):
        oval((s*.85,-1.75,.95),(.52,.2,.22),aqua,-s*.4)
        plate([(.3,1.45),(1.9,2.4),(1.5,1.2),(.7,1.1)],-1.5,steel,s)
    render('flood',384)

# ---------------------------------------------------------------- machines
if want('car'):
    # Moving tram platform, wide sprite with a flat roof line
    cam.data.ortho_scale=8
    box((0,0,1.02),(7.8,2.4,.34),brass)
    box((0,-.1,.62),(7.5,2.3,.55),steel)
    box((0,0,-.35),(6.9,2,1.5),indigo)
    for k in range(5): box((-2.6+1.3*k,-1.05,-.2),(.95,.12,.75),glass,0,.05)
    for k in range(8): gem(-3.4+.97*k,-1.35,.62,.16,.16,sun)
    for s in (-1,1):
        gear(s*2.2,-.4,-1.35,.5,dark,10,.6); oval((s*2.2,-.85,-1.35),(.2,.1,.2),aqua)
    box((0,-.9,-1),(6.2,.3,.22),brass)
    render('car',384)
if want('press'):
    # Crusher head
    cam.data.ortho_scale=6
    rod((0,.3,3),(0,.3,1.2),.62,steel); rod((-1.4,.4,3),(-1.4,.4,.8),.22,brass); rod((1.4,.4,3),(1.4,.4,.8),.22,brass)
    box((0,0,.4),(4.9,2.2,1.5),dark); box((0,-.3,.55),(4.3,2,.6),coral)
    for k in range(5): box((-1.8+.9*k,-1.35,.55),(.3,.1,.62),sun,.5,.03)
    box((0,0,-.75),(5.4,2.4,.85),steel)
    for k in range(6): rod((-2.2+.88*k,-.3,-1.15),(-2.2+.88*k,-.3,-2.4),.42,pearl,.02)
    render('press',256)
if want('heart'):
    cam.data.ortho_scale=6
    for s in (-1,1): oval((s*.82,0,.65),(1.12,.75,1.12),petal,s*.35)
    plate([(-1.85,.4),(0,-2.1),(1.85,.4),(0,1)],-.1,petal,1,.8)
    oval((-.95,-.75,1),(.3,.16,.38),white,-.5)
    render('heart',96)

# ---------------------------------------------------------------- floor props: feet at the bottom edge
cam.data.ortho_scale=8
F=-3.95
def base(w=2.6,m=None): box((0,0,F+.2),(w,1.8,.42),m or dark)
def props():
    if want('p-lamp'):
        base(1.8); rod((0,0,F+.3),(0,0,2.1),.16,brass)
        for s in (-1,1):
            for n in range(6):
                a=n*.5; rod((s*1.1-s*1.1*cos(a),0,2.1+.9*sin(a)),(s*1.1-s*1.1*cos(a+.5),0,2.1+.9*sin(a+.5)),.1,brass)
            oval((s*2.1,-.1,1.35),(.62,.55,.85),sun); box((s*2.1,-.1,2.2),(.9,.7,.2),brass); gem(s*2.1,-.2,.35,.16,.3,rose)
        gem(0,-.1,2.7,.35,.75,aqua); render('p-lamp',224)
    if want('p-tree'):
        rod((0,0,F),(.3,0,-.8),.42,wood,.24); rod((.2,0,-1.2),(-1.4,0,.5),.2,wood,.08); rod((.3,0,-.9),(1.6,0,.9),.2,wood,.08)
        for k,(x,z,r) in enumerate([(-1.7,.9,1.2),(1.8,1.2,1.25),(.1,1.9,1.6),(-.6,.7,1.1),(1,.5,1)]):
            oval((x,.3-.1*k,z),(r,r*.8,r*.8),[purple,coral,petal][k%3])
            for j in range(5): gem(x+r*.7*cos(j*1.3+k),-r*.9,z+r*.55*sin(j*1.3+k),.1,.16,white)
        base(2.6,stone); render('p-tree',256)
    if want('p-horns'):
        base(3,stone); box((0,.2,F+1.4),(2.2,1.6,2),dark); box((0,-.7,F+1.4),(1.8,.1,1.5),steel)
        for k,(x,z,s) in enumerate([(-1.1,.3,-1),(1.2,.9,1),(0,1.9,-1)]):
            rod((0,0,F+2.2),(x*.5,0,z),.14,steel); rod((x*.5,0,z),(x*.5+s*1.6,-.4,z+.5),.18,pearl,.85); oval((x*.5+s*1.62,-.42,z+.5),(.3,.7,.7),ink)
        for k in range(4): box((-.6+.4*k,-.8,F+1.1),(.22,.1,.22),rose if k==1 else ink,0,.02)
        render('p-horns',224)
    if want('p-rack'):
        box((0,.2,-.9),(3,1.9,6.1),dark); box((0,-.75,-.9),(2.6,.1,5.7),ink)
        for k in range(8):
            z=-3.3+.7*k; box((0,-.85,z),(2.4,.18,.5),steel,0,.03)
            for j in range(5): box((-.95+.3*j,-1,z),(.17,.08,.17),[aqua,leaf,sun,ink][(k*3+j*j)%4],0,.02)
        for j in range(3): rod((1.2-.1*j,-.9,-2.8+j*1.5),(1.9+.2*j,-.7,F),.07,coral)
        render('p-rack',256)
    if want('p-spool'):
        for y in (-.9,.7): gear(0,y,-1.9,1.9,wood,0,.25)
        b.ops.mesh.primitive_cylinder_add(vertices=48,radius=1.35,depth=1.4,location=(0,-.1,-1.9),rotation=(pi/2,0,0)); finish(b.context.object,steel)
        for k in range(4): hoop((0,-1.05,-1.9),.5+.32*k,.07,[aqua,coral,steel,sun][k])
        rod((1.4,-.6,-2.8),(3.2,-.6,F+.1),.12,aqua); oval((0,-1.1,-1.9),(.3,.2,.3),brass); render('p-spool',192)
    if want('p-crystal'):
        for k,(x,h,w,m) in enumerate([(-1.5,2.7,.5,aqua),(1.5,3.1,.55,petal),(.2,5.3,.85,glass),(-.7,3.9,.6,violet),(1,2.1,.4,leaf)]):
            plate([(x-w,F),(x-w*1.15,F+h*.62),(x,F+h),(x+w*1.15,F+h*.62),(x+w,F)],-.12*k,m)
        base(3.6,stone); render('p-crystal',256)
    if want('p-prism'):
        base(2.8); rod((-1,0,F+.3),(0,0,-1.2),.13,brass); rod((1,0,F+.3),(0,0,-1.2),.13,brass)
        hoop((0,0,.9),2.05,.14,brass); hoop((0,-.1,.9),1.75,.05,aqua)
        plate([(0,2.5),(1.35,.2),(-1.35,.2)],-.4,glass,1,.7)
        for k,m in enumerate([leaf,aqua,petal]): plate([(1,.9+.2*k),(3.7,1.9-.75*k),(3.7,1.45-.75*k)],.2,m,1,.05)
        render('p-prism',224)
    if want('p-signal'):
        base(2); rod((0,0,F+.3),(0,0,2.8),.17,steel); box((0,-.1,1.6),(1.5,.9,3.1),dark)
        for k,m in enumerate([rose,sun,leaf]): hoop((0,-.6,2.55-.95*k),.42,.08,brass); oval((0,-.6,2.55-.95*k),(.33,.2,.33),m)
        for s in (-1,1): plate([(.3,-.6),(2.6,-.25),(2.6,-.8),(.3,-1.05)],-.2,coral if s>0 else pearl,s)
        render('p-signal',224)
    if want('p-cargo'):
        for k,(x,z,m) in enumerate([(-1.35,F+1.15,indigo),(1.35,F+1.15,coral),(.1,F+3.4,jade)]):
            box((x,.1*k,z),(2.5,1.9,2.2),m)
            for j in range(4): box((x-.85+.57*j,.1*k-1,z),(.16,.12,1.9),dark,0,.03)
            box((x,.1*k-1.12,z+.35),(1.1,.1,.55),pearl,0,.03); gem(x,.1*k-1.25,z+.35,.2,.2,[leaf,aqua,petal][k])
        render('p-cargo',224)
    if want('p-globe'):
        base(3,brass); rod((0,0,F+.3),(0,0,-1.6),.3,brass,.16); oval((0,0,.5),(1.75,1.6,1.75),jade)
        for r,a in [(2.3,.4),(2.6,-.5)]:
            hoop((0,0,.5),r,.1,brass); b.context.object.rotation_euler[2]=a
        for k in range(9): gem(1.3*cos(k*2.4)*(.3+k*.08),-1.75,.5+1.3*sin(k*2.4)*(.3+k*.08),.12,.12,white if k%3 else sun)
        gem(0,0,3.2,.25,.6,aqua); render('p-globe',256)
    if want('p-clock'):
        gear(-.9,.3,-1.6,2.1,brass,14); gear(1.75,0,-2.4,1.2,jade,10); gear(.9,-.2,.9,1.35,steel,10)
        oval((-.9,-.3,-1.6),(.55,.3,.55),aqua); oval((1.75,-.4,-2.4),(.35,.2,.35),white); oval((.9,-.6,.9),(.38,.2,.38),sun)
        hoop((-.9,-.1,-1.6),1.4,.08,pearl); base(4.6); render('p-clock',256)
    if want('p-furnace'):
        base(4,dark); box((0,0,-1.8),(3.7,2.2,3.6),steel,0,.3); box((0,-1,-2.1),(2.4,.4,2.1),ink,0,.3); oval((0,-1.15,-2.3),(1,.2,.8),lava)
        for k in range(4): box((-.9+.6*k,-1.35,-2.1),(.12,.12,2),brass,0,.02)
        rod((-1,.2,0),(-1,.2,3.4),.55,dark); rod((1,.2,0),(1,.2,2.4),.42,dark)
        for x,z in ((-1,3.4),(1,2.4)): hoop((x,.2,z),.5,.12,coral); oval((x,.1,z+.05),(.42,.3,.16),lava)
        for k in range(6): oval((-1.6+.64*k,-1.15,-.25),(.11,.08,.11),brass)
        render('p-furnace',256)
    if want('p-chain'):
        base(2.6); rod((0,.2,F+.3),(0,.2,2.6),.3,steel); box((.95,.2,2.7),(2.8,.7,.55),coral)
        for k in range(6): hoop((2,-.05*(k%2),2.1-.48*k),.26,.09,brass)
        rod((2,0,-.8),(2,0,-1.9),.85,dark,.55); oval((2,-.1,-.8),(.7,.5,.12),lava); render('p-chain',224)
    if want('p-dish'):
        base(2.6); rod((0,.2,F+.3),(0,.2,.1),.24,steel); oval((.1,.2,1.1),(2.15,.6,2.15),pearl,.35); oval((.1,-.15,1.1),(1.85,.5,1.85),indigo,.35)
        rod((.1,-.3,1.1),(.7,-1.6,1.6),.08,brass); oval((.7,-1.65,1.6),(.28,.28,.28),rose)
        for k in range(3): hoop((.7,-1.7,1.6),.5+.32*k,.035,aqua)
        render('p-dish',224)
    if want('p-shroom'):
        for k,(x,h,r,m) in enumerate([(-1.6,2.5,1,violet),(1.5,3.1,1.2,petal),(0,4.7,1.75,aqua)]):
            rod((x,0,F),(x*.9,0,F+h),.24,pearl,.14); oval((x*.9,-.1*k,F+h),(r,r*.8,r*.5),m); oval((x*.9,-.1*k-.1,F+h-.12),(r*.85,r*.8,r*.18),ink)
            for j in range(3): oval((x*.9+r*(.55*j-.55),-r*.72,F+h+r*.18),(.12,.06,.1),white)
        base(3.6,stone); render('p-shroom',224)
    if want('p-sundial'):
        base(3,stone); rod((0,0,F+.4),(0,0,-1.3),.9,stone,.55); hoop((0,0,1),1.9,.2,brass); oval((0,0,1),(.95,.6,.95),sun)
        for k in range(12): gem(2.45*cos(k*pi/6),0,1+2.45*sin(k*pi/6),.2,.5 if k%3==0 else .28,brass if k%2 else white)
        render('p-sundial',256)
    if want('p-vent'):
        base(3.4); box((0,0,-2.3),(3,2,2.9),steel,0,.2)
        for k in range(5): box((0,-1.05,-3.2+.45*k),(2.3,.2,.2),ink,.0,.03)
        rod((0,0,-.9),(0,0,.4),.7,dark); rod((0,0,.4),(1,0,1.3),.7,dark); oval((1.25,-.1,1.5),(.6,.7,.75),brass,.8); oval((1.45,-.2,1.62),(.4,.5,.5),ink,.8)
        gem(-1,-1.2,-.55,.2,.35,leaf); render('p-vent',224)
    if want('p-flag'):
        box((-1.4,0,F+.2),(1.8,1.6,.42),stone); rod((-1.4,0,F),(-1.4,0,3.6),.13,brass); gem(-1.4,0,3.75,.22,.45,sun)
        for j in range(2):
            ribbon([(-1.3+n*.17,-.1-.1*j,2.6-1.5*j+.28*sin(n*.5+j)) for n in range(24)],1.05,[coral,indigo][j])
        gem(.4,-.7,2.45,.4,.6,sun); render('p-flag',224)
props()
