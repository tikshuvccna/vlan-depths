"""Seven guardians with five poses each, two sword-era faults and a few props.
Poses: 0 idle, 1 idle or run, 2 wind-up, 3 attack, 4 staggered. Guardians face right. Feet stand on z=-3.7
Run from vlan-depths: blender -b --factory-startup -P art/bosses.py   (names after -- render a subset)
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from kit import *

only=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
def want(name): return not only or name in only
scene.cycles.samples=22
dark=mat('Iron',(.022,.026,.075),.8)
steel=mat('Steel',(.23,.3,.46),.8)
bone=mat('Bone',(.88,.92,1),.15)
cold=mat('Cold',(.02,.7,1),.1,1.6)
lava=mat('Lava',(1,.13,.01),.1,2)
jade=mat('Jade',(.01,.6,.42))
jglow=mat('JadeGlow',(.05,1,.62),.1,1.8)
violet=mat('VioletGlow',(.62,.16,1),.1,1.8)
sun=mat('Sun',(1,.55,.08),.2,2.4)
rust=mat('Rust',(.5,.1,.035),.65)
cloth=mat('Cloth',(.05,.035,.16),.05)
red=mat('Velvet',(.55,.015,.07),.1)
FEET=-3.7

def rod(p,q,r,m,r2=None):
    p,q=Vector(p),Vector(q)
    b.ops.mesh.primitive_cone_add(vertices=20,radius1=r,radius2=r if r2 is None else r2,depth=max(.01,(q-p).length),location=(p+q)/2)
    ob=b.context.object
    ob.rotation_euler=(q-p).to_track_quat('Z','Y').to_euler()
    for f in ob.data.polygons:f.use_smooth=len(f.vertices)==4
    return finish(ob,m)
def limb(a,k,c,y,r,m,m2=None):
    """Two-part arm or leg with a round joint."""
    rod((a[0],y,a[1]),(k[0],y-.1,k[1]),r,m,r*.8); oval((k[0],y-.1,k[1]),(r*1.15,)*3,m2 or m); rod((k[0],y-.1,k[1]),(c[0],y-.15,c[1]),r*.85,m2 or m,r*.6)
def polar(o,a,d): return (o[0]+cos(a)*d,o[1]+sin(a)*d)
def eyes(x,z,y=-1.4,m=white,gap=.42,w=.15,h=.34,tilt=.15):
    for s in (-1,1): oval((x+s*gap,y,z),(w,.09,h),m,-s*tilt)
def blade(o,a,length,w,m,edge=None,y=-1.1,guard=brass):
    """A pointed sword from the hand along angle a."""
    d=(cos(a),sin(a)); n=(-d[1],d[0])
    P=lambda u,v:(o[0]+d[0]*u+n[0]*v,o[1]+d[1]*u+n[1]*v)
    plate([P(.3,w),P(length*.82,w*.8),P(length,0),P(length*.82,-w*.8),P(.3,-w)],y,m,depth=.16)
    if edge: plate([P(.45,w*.35),P(length*.86,w*.2),P(length*.86,-w*.2),P(.45,-w*.35)],y-.14,edge,depth=.08)
    if guard: rod((*[P(.3,w*2.1)[0]],y,P(.3,w*2.1)[1]),(P(.3,-w*2.1)[0],y,P(.3,-w*2.1)[1]),.13,guard); rod((P(-.5,0)[0],y,P(-.5,0)[1]),(P(.3,0)[0],y,P(.3,0)[1]),.12,dark)

# ---------- 1. The Echo Knight: a huge suit of armour shouting through a horn, with something small inside ----------
def flood(i):
    low=[0,.12,.15,-.35,-1.1][i]; lean=[0,.05,-.35,.55,.9][i]; z=.1+low
    for s in (-1,1):
        x=s*1.15-.1; limb((x*.8+lean*.2,z-1.5),(x*1.15+.2,-2.6),(x,FEET+.45),.25*s,.52,dark,steel); oval((x+.25,-.1+.25*s,FEET+.3),(.85,.65,.36),steel)
    oval((lean*.5,0,z-.1),(2.35,1.55,2.05),steel); oval((lean*.5+.1,-.5,z-.35),(2.05,1.25,1.5),dark)
    for k in range(4): hoop((lean*.5+.15,-1.62-.03*k,z-.35),.3+.27*k,.075,cold if k%2==0 else brass)
    for s in (-1,1):
        oval((lean*.6+s*1.95,-.2,z+.95),(.95,.95,.8),steel);
        for k in range(3): rod((lean*.6+s*(1.75+.3*k),-.35,z+1.45-.2*k),(lean*.6+s*(2.0+.45*k),-.4,z+2.15-.45*k),.17,brass,.02)
    hx,hz=lean*1.0+.2,z+1.95-(.35 if i==4 else 0)
    if i==4:
        # The visor is open and the frightened echo shows
        oval((hx+.5,-.7,hz-.25),(.95,.6,.72),ink); oval((hx+.55,-1.2,hz-.25),(.6,.4,.52),bone); eyes(hx+.62,hz-.22,-1.62,ink,.24,.12,.2)
        plate([(hx-1,hz+.2),(hx-.7,hz+1.4),(hx+.6,hz+1.55),(hx+.9,hz+.75)],-.6,steel)
    else:
        oval((hx,-.3,hz),(1.12,1,1.05),steel); oval((hx+.18,-.95,hz-.08),(.85,.5,.6),ink); eyes(hx+.32,hz-.05,-1.45,cold,.33,.13,.25)
    for s in (-1,1): rod((hx+s*.6,-.1,hz+.6),(hx+s*1.35,.1,hz+1.5),.26,brass,.16); rod((hx+s*1.3,.1,hz+1.45),(hx+s*2.05,.1,hz+2.05),.18,brass,.62)
    # Mace: a broadcast dish on a pole
    sh=(lean*.6+1.9,z+.8); ang=[-.75,-.65,2.25,-.35,-1.1][i]; hand=polar(sh,ang,1.45); mid=polar(sh,ang+.45,.8); limb(sh,mid,hand,-1,.36,dark,steel)
    pa=[.95,.9,2.45,-.38,-.1][i]; tip=polar(hand,pa,2.0 if i!=3 else 1.75); butt=polar(hand,pa,-.9)
    rod((butt[0],-1.35,butt[1]),(tip[0],-1.35,tip[1]),.17,brass); oval((tip[0],-1.35,tip[1]),(.95,.85,.95),dark)
    for k in range(8):
        q=k*pi/4+.2; e=polar(tip,q,1.35); st=polar(tip,q,.75); rod((st[0],-1.4,st[1]),(e[0],-1.4,e[1]),.24,steel,.02)
    oval((tip[0],-2.0,tip[1]),(.42,.25,.42),cold)
    sh2=(lean*.6-1.8,z+.7); limb(sh2,(sh2[0]-.55,sh2[1]-.95),(sh2[0]+.1+lean*.4,sh2[1]-1.8),-.7,.34,dark,steel)

# ---------- 2. The Colour Keeper: a floating judge with a wide collar and three prisms ----------
def keeper(i):
    z=[.2,.35,.6,0,-1.1][i]; lean=[0,0,-.2,.35,.4][i]; hem=[0,.35,-.3,.7,-.5][i]
    for j in range(5):
        x=-1.5+.75*j; plate([(x-.55,z-.4),(x+.55,z-.4),(x+.42-hem*.5,z-2.8-.35*(j%2)),(x-hem,z-3.4+.25*(j%2)),(x-.42-hem*.5,z-2.7)],-.3-.12*(j%2),indigo if j%2 else cloth)
    oval((lean*.4,0,z-.1),(1.75,1.1,1.25),indigo)
    for s in (-1,1):
        plate([(lean+s*.35,z+.55),(lean+s*2.9,z+2.0),(lean+s*2.5,z+.6),(lean+s*1.3,z-.45)],-.5,brass); plate([(lean+s*.5,z+.62),(lean+s*2.45,z+1.7),(lean+s*2.15,z+.7),(lean+s*1.3,z-.1)],-.85,purple)
    hx,hz=lean*1.4,z+1.55-(.5 if i==4 else 0)
    oval((hx,-.5,hz),(1.05,.95,1.2),bone); oval((hx+.12,-1.25,hz-.1),(.74,.35,.72),ink); eyes(hx+.18,hz-.08,-1.62,white if i!=4 else rose,.29,.13,.33 if i!=4 else .1)
    for s in (-1,1): plate([(hx+s*.3,hz+.8),(hx+s*.75,hz+2.4),(hx+s*1.2,hz+3.0),(hx+s*1.05,hz+.6)],-.35,brass);
    gem(hx,-1.2,hz+1.05,.32,.62,white)
    hoop((hx,.9,hz+.2),2.35,.07,brass); hoop((hx,.95,hz+.2),2.1,.035,cold)
    arms=[(-.35,-.2),(-.2,-.35),(1.2,1.2),(.15,.5),(-1.3,-1.2)][i]
    for s,a in zip((-1,1),arms):
        sh=(lean*.6+s*1.4,z+.3); el=(sh[0]+s*cos(a)*1.05,sh[1]+sin(a)*1.05-.2); ha=(el[0]+s*cos(a+.35)*1.05,el[1]+sin(a+.35)*1.05); limb(sh,el,ha,-.9,.27,cloth,purple); oval((ha[0],-1.1,ha[1]),(.3,.28,.3),bone)
        for k in (-1,0,1): t=polar(ha,(0 if s>0 else pi)+s*a+k*.5,.65); rod((ha[0],-1.15,ha[1]),(t[0],-1.2,t[1]),.1,bone,.02)
        if i in (2,3): oval((ha[0]+s*.25,-1.5,ha[1]+.6),(.42,.42,.42),cold)

# ---------- 3. The Trunk Lancer: thin, fast, all lance and cape ----------
def rail(i):
    run=i==1; low=[0,-.25,-.75,-.9,-1.35][i]; lean=[.1,.75,-.45,1.25,.8][i]; z=.2+low
    hip=(-.2,z-1.1)
    feet=[((-.75,FEET),(.7,FEET)),((-2.1,FEET+.7),(1.5,FEET+.15)),((-1.5,FEET),(1.0,FEET)),((-2.6,FEET+.35),(1.6,FEET+.1)),((-1.6,FEET),(.55,FEET))][i]
    for n,f in enumerate(feet): limb(hip,((hip[0]+f[0])/2+.45,(hip[1]+f[1])/2+.35),(f[0],f[1]+.2),.3-.5*n,.24,dark,indigo); plate([(f[0]-.35,f[1]),(f[0]+.1,f[1]+.55),(f[0]+.85,f[1])],-.4*n,steel)
    ch=(hip[0]+lean,z+.55)
    for j,(m,k) in enumerate(((red,0),(coral,1))):
        w=[.5,1.6,.9,2.2,.3][i]; pts=[(ch[0]-.2-t/14*(2.2+w-k*.5),.5-.2*k,ch[1]+.6-t/14*(2.9-w*.95+k*.35)+.28*sin(t*.75+i)*t/14) for t in range(15)]; ribbon(pts,.62-.2*k,m)
    plate([(hip[0]-.55,hip[1]),(ch[0]-.8,ch[1]+.6),(ch[0]+.75,ch[1]+.65),(hip[0]+.5,hip[1]-.1)],-.45,indigo); plate([(hip[0]-.25,hip[1]+.35),(ch[0]-.4,ch[1]+.45),(ch[0]+.5,ch[1]+.45)],-.85,pearl)
    hx,hz=ch[0]+.35+lean*.2,ch[1]+1.45
    oval((hx,-.3,hz),(.78,.72,.82),bone); oval((hx+.25,-.85,hz-.05),(.5,.3,.45),ink); eyes(hx+.33,hz,-1.15,cold,.18,.09,.24)
    plate([(hx-.1,hz+.5),(hx+.35,hz+.6),(hx+[1.6,1.9,1.1,2.2,1.4][i],hz+[2.3,1.7,2.4,1.1,1.0][i])],-.35,brass,depth=.3)
    for k in range(3): plate([(hx-.45,hz+.55-.3*k),(hx-1.9+.2*k,hz+1.15-.45*k),(hx-.5,hz+.1-.3*k)],.05,indigo if k%2 else pearl)
    sh=(ch[0]+.35,ch[1]+.35); ha=[(ch[0]+1.25,ch[1]-.75),(ch[0]+1.1,ch[1]-.55),(ch[0]-1.1,ch[1]+.25),(ch[0]+1.75,ch[1]+.1),(ch[0]+1.0,ch[1]-1.4)][i]; an=[.95,.18,.12,0,-.75][i]
    limb(sh,((sh[0]+ha[0])/2,(sh[1]+ha[1])/2-.4),ha,-.95,.2,dark,indigo)
    a0=polar(ha,an,-1.5); rod((a0[0],-1.3,a0[1]),(ha[0],-1.3,ha[1]),.12,brass); blade(ha,an,3.3 if i!=2 else 3.9,.3,steel,cold,-1.35)

# ---------- 4. The Interpreter: a tall mantis with a compass for a crown ----------
def compass(i):
    low=[0,.12,-.6,-.75,-1.3][i]; lean=[0,.05,-.5,1.05,.6][i]; z=.35+low; hip=(-.45,z-1.3)
    for n,f in enumerate([(-1.5,FEET),(-.2,FEET),(1.1,FEET)]):
        fx=f[0]+(lean*.7 if n==2 else -lean*.4); limb(hip,((hip[0]+fx)/2+(.5 if n else -.6),hip[1]-.2),(fx,FEET+.1),.35-.35*n,.17,jade,dark)
    ch=(hip[0]+.35+lean,z+.65)
    for k in range(6): t=k/5; oval((hip[0]*(1-t)+ch[0]*t,0,hip[1]*(1-t)+ch[1]*t),(.52+.1*sin(t*3.1),.55,.36),jade if k%2 else dark)
    for k in range(3): plate([(ch[0]-.2,ch[1]+.4-.2*k),(ch[0]-2.6+.3*k,ch[1]-.6-.75*k),(ch[0]-1.9+.3*k,ch[1]-1.5-.6*k),(ch[0]-.3,ch[1]-.5)],.5+.1*k,indigo if k%2 else jade)
    hx,hz=ch[0]+.45,ch[1]+1.35
    plate([(hx-.75,hz+.55),(hx+.7,hz+.65),(hx+.95,hz+.05),(hx+.3,hz-.95),(hx-.35,hz-.5)],-.4,bone); eyes(hx+.2,hz+.12,-.95,jglow if i!=4 else rose,.36,.13,.27,.4)
    for s in (-1,1): rod((hx+s*.35,-.1,hz+.5),(hx+s*1.05,.1,hz+1.75),.1,brass,.03)
    hoop((hx+.05,.35,hz+.9),1.35,.1,brass); hoop((hx+.05,.35,hz+.9),1.05,.04,jglow)
    for k in range(8): e=polar((hx+.05,hz+.9),k*pi/4+.2*i,1.35); gem(e[0],.2,e[1],.12 if k%2 else .18,.3 if k%2 else .5,brass)
    poses=[((.6,-.7),(-.9)),((.7,-.6),(-.8)),((-.9,1.1),(1.9)),((1.6,.1),(-.05)),((.8,-1.2),(-1.4))][i]
    for s in (0,1):
        sh=(ch[0]+.2-.2*s,ch[1]+.4); ha=(ch[0]+poses[0][0]+.25*s,ch[1]+poses[0][1]+.35*s); limb(sh,((sh[0]+ha[0])/2+.1,(sh[1]+ha[1])/2+.55),ha,-.7-.45*s,.17,dark,jade)
        a=poses[1]+.32*s; d=(cos(a),sin(a)); n=(-d[1],d[0]); P=lambda u,v:(ha[0]+d[0]*u+n[0]*v,ha[1]+d[1]*u+n[1]*v)
        plate([P(-.2,.2),P(1.4,.62),P(2.9,.45),P(3.6,-.35),P(2.5,-.05),P(1.2,-.02),P(0,-.25)],-1.05-.4*s,steel,depth=.18); plate([P(.7,.3),P(2.7,.36),P(3.3,-.12),P(2.2,.12)],-1.25-.4*s,jglow,depth=.06)

# ---------- 5. The Address Flooder: an iron beetle with a furnace for a mouth ----------
def forge(i):
    low=[0,.18,-.25,.1,-.65][i]; tilt=[0,0,-.12,.12,.2][i]; z=-.9+low
    for s in (-1,1):
        for j in range(3): x=-1.7+1.5*j; limb((x*.8,z-.7),(x*1.25,z-.4-.15*j),(x*1.35+.25*(i==1)*(1 if j%2 else -1),FEET+.05),.55*s,.24,rust,dark)
    oval((-.35,.1,z+.35),(2.75,1.75,2.0),rust,tilt); oval((-.35,-.25,z+.1),(2.6,1.5,1.55),dark,tilt)
    for k in range(5): x=-2.3+1.0*k; rod((x,-.35,z+1.45+.45*sin(pi*(k+.6)/5.4)),(x-.25,-.45,z+2.5+.7*sin(pi*(k+.6)/5.4)),.36,brass,.03)
    for k in range(4): oval((-1.95+.85*k,-1.6+.12*abs(k-1.5),z+.55),(.23,.14,.34),lava)
    hx,hz=1.7,z-.05+tilt
    oval((hx,-.65,hz),(1.3,1.15,1.15),steel); gape=[.32,.36,.62,.85,.2][i]
    oval((hx+.35,-1.45,hz-.3),(.72,.42,gape),lava);
    for k in range(5): x=hx-.2+.28*k; rod((x,-1.85,hz-.3+gape),(x,-1.95,hz-.3+gape*.25),.12,bone,.01); rod((x+.1,-1.85,hz-.3-gape),(x+.1,-1.95,hz-.3-gape*.3),.12,bone,.01)
    eyes(hx+.3,hz+.68,-1.55,white if i!=4 else rose,.4,.18,.17 if i!=4 else .06,.5)
    ang=[(.55,-.1),(.5,-.05),(1.6,1.25),(.1,-.35),(-.7,-.9)][i]
    for s,a in zip((0,1),ang):
        sh=(hx+.2-.7*s,hz+.45-.4*s); el=polar(sh,a+.5,1.25); ha=polar(el,a,1.05); limb(sh,el,ha,-1.1+1.6*s,.32,rust,dark)
        for k in (-1,1):
            d=a+k*.45; p1=polar(ha,d,.75); p2=polar(p1,a-k*.35,1.15); n=polar((0,0),a+pi/2,.36*k)
            plate([ha,(p1[0]+n[0],p1[1]+n[1]),p2,(p1[0]-n[0]*.4,p1[1]-n[1]*.4)],-1.7+1.6*s,brass if k>0 else coral,depth=.3)

# ---------- 6. The Noise Cloud: a mask in a storm with trailing antennas ----------
def storm(i):
    z=[.7,.85,1.1,.3,.1][i]; sq=[1,1.04,.86,1.16,1.1][i]; ph=i*1.3
    for j in range(7):
        x=(j-3)*.72; L=[3.4,3.4,2.4,3.0,2.2][i]*(1-.08*abs(j-3)); pts=[(x*(1+.35*t/13)+.4*sin(ph+t*.5+j*.8)*t/13-(i==3)*1.8*(t/13)**2,.3+.05*j,z-.5-L*t/13) for t in range(14)]
        ribbon(pts,.2,violet if j%2 else indigo); gem(pts[-1][0],-.1,pts[-1][2],.14,.3,cold)
    for j in range(10): a=2*pi*j/10+ph*.2; oval((2.05*sq*cos(a),.2,z+.75+1.05*sin(a)/sq),(1.1,1,1.0),purple if j%3 else indigo)
    for j in range(5): oval((-1.6+.8*j,.1,z+1.85+.25*(j%2)),(.75,.7,.62),indigo if j%2 else purple)
    plate([(-1.25,z+1.5),(1.25,z+1.5),(1.05,z+.1),(0,z-1.05),(-1.05,z+.1)],-1.1,bone,depth=.35); eyes(0,z+.62,-1.62,ink,.48,.3,.44,.5)
    eyes(0,z+.6,-1.78,violet if i!=4 else rose,.48,.13,.26 if i!=4 else .08,.5)
    if i in (2,3): oval((0,-1.7,z-.32),(.36,.12,.22 if i==2 else .4),violet)
    for s in (-1,1):
        rod((s*1.05,-.8,z+1.3),(s*1.9,-.6,z+2.9),.15,brass,.06); oval((s*1.9,-.6,z+2.95),(.24,.24,.24),cold)
        for k in range(3): hoop((s*1.9,-.6,z+2.95),.42+.24*k,.03,cold)
        a=[(-.2),(-.1),(1.0),(-.9),(-1.4)][i]; o=(s*2.5*sq,z+.4); q=[o]
        for k in range(4): l=q[-1]; q.append((l[0]+s*(.55*cos(a)+(.3 if k%2 else -.12)),l[1]+.6*sin(a)-.18*(k%2)))
        for u,v in zip(q,q[1:]): rod((u[0],-.7,u[1]),(v[0],-.7,v[1]),.13,cold,.07)

# ---------- 7. The Eclipse: a crowned knight with a greatsword of sunlight ----------
def eclipse(i):
    low=[0,.1,-.4,-.6,-1.5][i]; lean=[0,.05,-.45,.95,.6][i]; z=.25+low; hip=(-.1,z-1.35)
    for n,f in enumerate([(-.85-.5*(i==3),FEET),(.75+.7*(i==3),FEET)]): limb(hip,((hip[0]+f[0])/2+.35,(hip[1]+f[1])/2+.2),(f[0],f[1]+.25),.3-.5*n,.3,dark,steel); plate([(f[0]-.4,f[1]),(f[0],f[1]+.7),(f[0]+.95,f[1])],-.1-.4*n,brass)
    ch=(hip[0]+lean,z+.6)
    for s in (-1,1):
        for j in range(5):
            a=(1.15-j*.42)+(.35 if i in(2,3) else 0)-(.9 if i==4 else 0); r=3.9-.32*j; e=(ch[0]-.2+s*cos(a)*r,ch[1]+.5+sin(a)*r); n=polar((0,0),(a if s>0 else pi-a)+pi/2,.42)
            plate([(ch[0]+s*.35,ch[1]+.4),((ch[0]+e[0])/2+n[0],(ch[1]+e[1])/2+n[1]+.25),e,((ch[0]+e[0])/2-n[0],(ch[1]+e[1])/2-n[1])],.75+.12*j,cloth if j%2 else indigo); g=((ch[0]+3*e[0])/4,(ch[1]+3*e[1])/4); gem(g[0],.5+.12*j,g[1],.14,.42,sun)
    for j in range(4): x=ch[0]-.9+.6*j; plate([(x-.45,z-.3),(x+.45,z-.3),(x+.1-lean*.8,FEET+.7+.3*(j%2)),(x-.3-lean*.8,FEET+.9)],-.45,cloth if j%2 else red)
    oval((ch[0],-.1,ch[1]-.35),(1.2,.95,1.25),dark); plate([(ch[0]-1.1,ch[1]+.55),(ch[0],ch[1]+.85),(ch[0]+1.1,ch[1]+.55),(ch[0]+.2,ch[1]-1.1)],-.95,brass); gem(ch[0]+.05,-1.35,ch[1]+.05,.32,.62,sun)
    for s in (-1,1): oval((ch[0]+s*1.3,-.2,ch[1]+.55),(.68,.7,.55),steel); rod((ch[0]+s*1.4,-.3,ch[1]+.8),(ch[0]+s*2.2,-.3,ch[1]+1.6),.24,brass,.02)
    hx,hz=ch[0]+.2+lean*.15,ch[1]+1.75
    oval((hx,-.35,hz),(.88,.8,1),bone); plate([(hx-.1,hz-1.0),(hx+.45,hz-.8),(hx+.3,hz-1.75)],-.5,bone); oval((hx+.18,-.98,hz),(.55,.3,.5),ink); eyes(hx+.24,hz+.02,-1.3,sun,.23,.11,.3)
    for k in range(7): a=pi*(.08+.14*k); st=polar((hx,hz+.35),a,.75); e=polar((hx,hz+.35),a,1.9 if k%2 else 2.5); rod((st[0],-.2,st[1]),(e[0],.1,e[1]),.17,brass,.02)
    hoop((hx,.6,hz+.5),1.75,.1,sun)
    sh=(ch[0]+1.15,ch[1]+.35); ha=[(ch[0]+1.6,ch[1]-1.0),(ch[0]+1.65,ch[1]-.9),(ch[0]-.7,ch[1]+1.6),(ch[0]+2.0,ch[1]-.35),(ch[0]+1.5,ch[1]-.9)][i]; an=[-.95,-.9,2.5,-.18,-1.35][i]
    limb(sh,((sh[0]+ha[0])/2+.35,(sh[1]+ha[1])/2),ha,-1,.27,dark,steel); blade(ha,an,[3.1,3.1,3.6,3.9,2.4][i],.42,brass,sun,-1.5,steel)
    sh=(ch[0]-1.15,ch[1]+.35); limb(sh,(sh[0]-.35,sh[1]-.9),(sh[0]+.35+(i==2)*.5,sh[1]-1.5+(i==2)*1.4),-.6,.25,dark,steel)

BOSSES={'flood':flood,'keeper':keeper,'rail':rail,'compass':compass,'forge':forge,'storm':storm,'eclipse':eclipse}
for name,make in BOSSES.items():
    if want(name):
        # One wide frame for all of them, so a stretched weapon is never cut off.
        cam.data.ortho_scale=13.4
        for i in range(5): make(i); render('b-'+name+str(i),480)

# ---------- Firewall guard: tower shield in front, short sword behind ----------
if want('guard'):
    for i in range(4):
        cam.data.ortho_scale=8.4; step=[0,.45,-.2,.7][i]; dip=[0,.1,-.2,-.35][i]
        for s in (-1,1): limb((s*.4,-1.4+dip),(s*.6+.2,-2.4),(s*.55+s*step*.6,-3.3),.2*s,.3,dark,steel); oval((s*.55+s*step*.6+.2,.2*s,-3.35),(.55,.45,.25),steel)
        oval((0,0,-.4+dip),(1.25,1,1.3),rust); oval((.05,-.2,1.25+dip),(.95,.85,.9),steel); oval((.3,-.85,1.2+dip),(.6,.3,.25),ink); eyes(.42,1.2+dip,-1.15,lava,.22,.12,.12)
        rod((0,0,2+dip),(-.7,0,3.1+dip),.28,coral,.04)
        an=[2.2,2.2,2.6,.15][i]; ha=[(-1.0,.1),(-1.0,.1),(-.9,1.1),(1.5,.35)][i]; limb((-.4,.3+dip),(-.8,-.3+dip),(ha[0],ha[1]+dip),-.8 if i<3 else -1.9,.2,dark); blade((ha[0],ha[1]+dip),an,2.1,.24,steel,lava,-.9 if i<3 else -2.1)
        x=[1.35,1.4,1.0,.2][i]
        plate([(x-.5,2.0+dip),(x+.55,1.75+dip),(x+.75,-.4+dip),(x+.45,-2.9+dip),(x-.45,-2.7+dip),(x-.7,-.4+dip)],-1.35,brass,depth=.35); plate([(x-.3,1.6+dip),(x+.4,1.4+dip),(x+.5,-.4+dip),(x+.25,-2.4+dip),(x-.25,-2.2+dip),(x-.45,-.4+dip)],-1.6,coral,depth=.2)
        for k in range(3): plate([(x-.38,1.0-.9*k+dip),(x+.42,.95-.9*k+dip),(x+.42,.55-.9*k+dip),(x-.38,.6-.9*k+dip)],-1.8,bone,depth=.05)
        render('guard'+str(i),192)
# ---------- Broadcast bomb: a puffer that swells and bursts ----------
if want('puffer'):
    for i in range(4):
        cam.data.ortho_scale=8.4; r=[1.55,1.7,2.1,2.6][i]
        for k in range(16): a=k*pi/8+.1; st=polar((0,0),a,r*.9); e=polar((0,0),a,r+[.7,.75,.95,1.1][i]); rod((st[0],0,st[1]),(e[0],0,e[1]),.2,brass,.01)
        for k in range(6): a=k*pi/3; rod((cos(a)*r*.55,-r*.7,sin(a)*r*.55),(cos(a)*r*.8,-r*1.25,sin(a)*r*.8),.18,brass,.01)
        oval((0,0,0),(r,r*.9,r),purple if i<2 else coral); oval((0,-r*.35,-.15*r),(r*.8,r*.65,r*.72),ink)
        eyes(0,.18*r,-r-.05,lava if i>1 else cold,.36*r,.14*r,.2*r,.5); hoop((0,-r*.98,-.35*r),.22*r,.06*r,lava if i>1 else cold)
        for s in (-1,1): plate([(s*r*.8,.3),(s*(r+1.3),.95+.3*sin(i*pi/2)),(s*(r+1.0),-.6)],.2,violet)
        render('puffer'+str(i),192)
# ---------- Breakable lantern jars and the pogo lantern ----------
if want('jar'):
    for i in range(3):
        cam.data.ortho_scale=6; m=[brass,aqua,rose][i]
        for z in (-2.2,.95): hoop((0,0,z),.95,.16,dark); oval((0,0,z),(1.0,.9,.2),steel)
        oval((0,0,-.6),(1.15,1,1.5),indigo); oval((0,-.7,-.6),(.7,.5,1.0),m); rod((0,0,1),(0,0,1.6),.35,steel,.12); hoop((0,0,1.9),.35,.08,brass)
        for s in (-1,1): rod((s*1.05,-.3,-2.1),(s*1.05,-.3,.9),.1,brass)
        render('jar'+str(i),96)
if want('buoy'):
    cam.data.ortho_scale=7
    for k in range(8): a=k*pi/4; st=polar((0,0),a,1.3); e=polar((0,0),a,2.3 if k%2 else 2.8); rod((st[0],0,st[1]),(e[0],0,e[1]),.26,brass,.02)
    hoop((0,-.2,0),1.75,.16,brass); oval((0,0,0),(1.35,1.2,1.35),indigo); oval((0,-.75,0),(.85,.6,.85),cold); oval((0,-1.25,.1),(.4,.2,.4),white)
    render('buoy',128)
