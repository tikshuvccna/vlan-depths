"""Four surprising foes: a wall climber, a ceiling bat, a false coin and a burrowing worm.
Run from vlan-depths: blender -b --factory-startup -P art/lurkers.py   (names after -- render a subset)
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from kit import *

only=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
def want(name): return not only or name in only
scene.cycles.samples=24
cam.data.ortho_scale=8.4
dark=mat('Iron',(.03,.035,.1),.8)
steel=mat('Steel',(.2,.27,.42),.8)
glow_c=mat('Cold',(.02,.7,1),.1,1.2)
lava=mat('Lava',(1,.11,.01),.1,1.6)
gold=mat('Gold',(1,.52,.05),.75,.12)
moss=mat('Moss',(.02,.42,.33),.4)
wing=mat('Wing',(.2,.05,.5),.2,.18)
earth=mat('Earth',(.13,.14,.27),.2)
bone=mat('Bone',(.86,.9,1),.2)

def rod(p,q,r,m,r2=None):
    p,q=Vector(p),Vector(q)
    b.ops.mesh.primitive_cone_add(vertices=20,radius1=r,radius2=r if r2 is None else r2,depth=(q-p).length,location=(p+q)/2)
    ob=b.context.object
    ob.rotation_euler=(q-p).to_track_quat('Z','Y').to_euler()
    for f in ob.data.polygons:f.use_smooth=len(f.vertices)==4
    return finish(ob,m)

for i in range(4):
    beat=sin(i*pi/2); swing=cos(i*pi/2)
    if want('spider'):
        # Loop spider: cable legs with plug feet, a coil of wire for a belly. Feet stand on z=-3
        for s in (-1,1):
            for j in range(4):
                a=(-1.5+j)*.95
                step=.42*(swing if (j+(s>0))%2 else -swing)
                hip=(a*.55,-.35*s,.1); knee=(a*1.75+step*.5,-.7*s,1.75-.25*abs(a)); foot=(a*2.35+step,-.8*s,-2.75+max(0,step)*.6)
                rod(hip,knee,.2,dark,.15); oval(knee,(.24,.24,.24),coral); rod(knee,foot,.16,steel,.07)
                oval(foot,(.2,.2,.13),gold)
        oval((-1.15,.1,.55),(1.75,1.45,1.45),indigo)
        for k in range(5): hoop((-1.15,-.55-.17*k,.55),1.42-.27*k,.13,glow_c if k%2 else dark)
        oval((-1.15,-1.5,.55),(.24,.16,.24),white)
        oval((1.05,-.15,.15),(1.15,1,.95),ink)
        plate([(.2,.95),(1.2,1.5),(2.2,.6),(1.2,.5)],-.85,coral)
        for x,z,r in ((1.35,.2,.27),(1.85,.12,.2),(.9,.3,.17),(1.6,.52,.13)): oval((x,-1.05,z),(r,.14,r*1.15),lava)
        for s in (0,1): rod((1.7+s*.3,-.7,-.4),(2.3+s*.2,-.8,-1.25+beat*.1),.16,bone,.02)
        render('spider'+str(i),192)
    if want('bat'):
        # Sniffer bat. Frame 0 hangs head down in folded wings, the others fly
        if i==0:
            for s in (-1,1):
                rod((s*.4,0,2.6),(s*.42,0,3.6),.13,dark); oval((s*.42,-.1,3.55),(.3,.25,.16),gold)
                plate([(s*.05,2.7),(s*1.2,2.1),(s*1.45,.2),(s*.75,-1.7),(s*.08,-.9)],-.75,wing)
                plate([(s*.1,2.5),(s*.62,1.9),(s*.7,.2),(s*.3,-1.2)],-1.05,indigo)
            oval((0,0,.6),(1.15,.9,2),dark)
            oval((0,-.45,-1.65),(.85,.75,.75),ink)
            for s in (-1,1):
                plate([(s*.2,-2.05),(s*.85,-3.1),(s*.8,-1.75)],-.5,purple)
                oval((s*.32,-1.18,-1.65),(.13,.08,.07),lava)
        else:
            lift=[0,1.7,.1,-1.35][i]
            for s in (-1,1):
                e=(s*2.1,1.05+lift*.55); t=(s*3.9,.25+lift)
                plate([(s*.45,.75),e,t,(s*3.05,-.6+lift*.62),(s*2.25,-.25+lift*.4),(s*1.55,-.95+lift*.2),(s*.5,-.5)],.15,wing)
                rod((s*.45,-.1,.65),(e[0],-.15,e[1]),.13,dark,.1); rod((e[0],-.15,e[1]),(t[0],-.1,t[1]),.1,dark,.03)
                rod((e[0],-.15,e[1]),(s*2.25,-.1,-.25+lift*.4),.07,glow_c,.03)
                plate([(s*.25,1.35),(s*.95,2.9),(s*1.05,1.1)],-.4,purple)
                rod((s*.35,0,-1.1),(s*.45,-.2,-1.85),.1,gold,.02)
            oval((0,0,-.1),(1.05,.95,1.3),dark); oval((0,-.4,.95),(1,.85,.85),ink)
            for s in (-1,1): oval((s*.4,-1.2,1.05),(.25,.12,.2),lava,s*.35); 
            for s in (-1,1): rod((s*.22,-1.1,.5),(s*.24,-1.15,.05),.09,bone,.01)
            gem(0,-1.05,-.35,.25,.42,glow_c)
        render('bat'+str(i),192)
    if want('mimic'):
        # False bit: a coin at rest, all teeth when it opens
        def coin(cx,cz,r,ang):
            b.ops.mesh.primitive_cylinder_add(vertices=64,radius=r,depth=.6,location=(cx,0,cz),rotation=(pi/2,0,0))
            ob=b.context.object; bev=ob.modifiers.new('rim','BEVEL'); bev.width=.12; bev.segments=3; finish(ob,gold)
        if i==0:
            coin(0,-.6,2.35,0); hoop((0,-.38,-.6),1.95,.12,brass); gem(0,-.42,-.6,.72,1.05,white)
            rod((-1.55,-.5,-1.35),(1.55,-.5,-1.35),.035,dark)
        else:
            gape=[0,.75,1.35,.6][i]; hop=[0,.1,.55,-.1][i]
            import bmesh
            for s in (-1,1):
                b.ops.mesh.primitive_cylinder_add(vertices=64,radius=2.35,depth=.9,location=(0,0,0),rotation=(pi/2,0,0))
                ob=b.context.object; b.ops.object.transform_apply(rotation=True)
                bm=bmesh.new(); bm.from_mesh(ob.data)
                cut=bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,0),plane_no=(0,0,s),clear_inner=True)
                bmesh.ops.holes_fill(bm,edges=[e for e in bm.edges if e.is_boundary]); bm.to_mesh(ob.data); bm.free()
                ob.location=(-.2 if s>0 else 0,0,-.3+hop+s*gape*.6); ob.rotation_euler[1]=-s*gape*.2
                finish(ob,gold)
                for k in range(6):
                    x=-1.75+.7*k; z=-.3+hop+s*gape*.6
                    rod((x,-.55,z+s*.05),(x+.06,-.6,z-s*(.5+.12*(k%2))),.24,bone,.01)
            for k in range(7):
                q=.35+k*.4; up=-.3+hop+gape*.6
                rod((-.2-cos(q)*2.2,.1,up+sin(q)*2.2),(-.2-cos(q)*3,.1,up+sin(q)*3),.26,coral,.01)
            plate([(-.95,.75+hop+gape*.6),(-.55,1.5+hop+gape*.6),(-.15,.75+hop+gape*.6)],-.55,white,1,.1)
            hoop((-.1,-.5,-.3+hop-gape*.6),.01,.01,brass)
            oval((0,.15,-.3+hop),(1.8,.4,gape*.75),rose)
            for s in (-1,1): oval((.35+s*.62,-.75,1.05+hop+gape*.55),(.36,.18,.3),ink,s*.3); oval((.42+s*.62,-.92,1.05+hop+gape*.55),(.17,.08,.17),lava)
            for s in (-1,1):
                rod((s*.9,0,-2.3+hop),(s*1.1+beat*.3,-.1,-3.2),.2,dark,.13); oval((s*1.1+beat*.3+.15,-.2,-3.2),(.42,.35,.18),coral)
        render('mimic'+str(i),192)
    if want('worm'):
        # Net worm. Frame 0 is only a moving mound, the others leap out of the floor
        if i==0:
            for k in range(7): oval((-1.8+.6*k,-.1*(k%2),-3.25),(.62,.6,.42+.32*sin(pi*(k+.5)/7)),earth)
            for k in (-1,0,1): plate([(k*.8-.35,-2.9),(k*.8+.1,-1.95+.2*(k==0)),(k*.8+.4,-2.85)],-.5,moss)
            oval((1.55,-.6,-2.75),(.14,.1,.11),lava)
        else:
            curl=[0,.9,.2,-.6][i]
            pts=[]
            for k in range(8):
                t=k/7; pts.append((-.3+curl*sin(t*pi)*1.1-.35*t,0,2.1-5*t))
            for k in range(7,-1,-1):
                x,_,z=pts[k]; r=1.12-.09*k
                oval((x,0,z),(r,r*.92,.52),moss if k%2 else indigo); 
                if k%2==0: gem(x,-r*.95,z,.16,.3,glow_c)
                for s in (-1,1): rod((x+s*r*.8,-.1,z),(x+s*(r+.5),-.2,z-.35),.13,coral,.01)
            hx=pts[0][0]
            oval((hx,-.1,2.35),(1.2,1.05,.8),dark)
            for k in range(5):
                a=-1.1+k*.55
                rod((hx+sin(a)*.85,-.35,2.7),(hx+sin(a)*(1.35-.35*(i==2)),-.4,3.65-.35*abs(a)),.23,bone,.01)
            oval((hx,-.5,2.85),(.75,.5,.32),rose)
            for s in (-1,1): oval((hx+s*.55,-1.08,2.25),(.22,.12,.17),lava,s*.3)
        render('worm'+str(i),192)
