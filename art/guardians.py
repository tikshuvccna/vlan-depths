"""Run from vlan-depths with blender -b --factory-startup -P art/guardians.py"""
import math
import os
from pathlib import Path
import bpy as b
from mathutils import Vector
from math import sin, cos, pi

root = Path(__file__).resolve().parents[1]
scene = b.context.scene
b.ops.object.select_all(action='SELECT')
b.ops.object.delete(use_global=False)
scene.render.engine = 'CYCLES'
scene.cycles.samples = 10
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.render.image_settings.color_mode = 'RGBA'
scene.render.resolution_percentage = 100
scene.world.color = (.17,.19,.32)
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
b.ops.object.camera_add(location=(0,-15,0),rotation=(pi/2,0,0))
cam=scene.camera=b.context.object
cam.data.type='ORTHO'
cam.data.ortho_scale=8

def light(pos, color, power, size):
    b.ops.object.light_add(type='AREA',location=pos)
    ob=b.context.object
    ob.rotation_euler=(-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    ob.data.energy=power
    ob.data.color=color
    ob.data.shape='DISK'
    ob.data.size=size

light((-4,-6,6),(1,.82,.66),1150,4)
light((5,-3,-1),(.26,.61,1),720,3)
light((-4,3,-2),(.33,.48,1),1250,3)
light((1,2,5),(1,.22,.54),1700,3)

def mat(name, color, metal=.5, glow=0):
    m=b.data.materials.new(name)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF').inputs
    p['Base Color'].default_value=(*color,1)
    p['Metallic'].default_value=metal
    p['Roughness'].default_value=.29
    if glow:
        p['Emission Color'].default_value=(*color,1)
        p['Emission Strength'].default_value=glow
    return m

ink=mat('Obsidian',(.012,.009,.045),.72)
indigo=mat('Iris',(.12,.046,.42))
brass=mat('Sun metal',(.98,.45,.06),.78)
pearl=mat('Enamel',(.77,.85,1),.38)
coral=mat('Lacquer',(.98,.035,.085))
purple=mat('Amethyst',(.51,.039,.92))
aqua=mat('Starlight',(.025,.83,1),.2,3)
rose=mat('Ember',(1,.015,.12),.2,3)
white=mat('Fire',(1,.86,.37),.2,6)

def finish(ob, material):
    ob.data.materials.append(material)
    return ob

def oval(pos, scale, material, angle=0):
    b.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=18, location=pos)
    ob=b.context.object
    ob.scale=scale
    ob.rotation_euler[1]=angle
    for p in ob.data.polygons:p.use_smooth=True
    return finish(ob,material)

def hoop(pos,r,t,m):
    b.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=t,major_segments=64,minor_segments=10,location=pos,rotation=(pi/2,0,0))
    finish(b.context.object,m)

def plate(points,y,m,side=1,depth=.28):
    # Faceted enamel with raised ridge and bevel
    pts=[(side*x,y,z) for x,z in points]
    ctr=sum((Vector(p) for p in pts),Vector())/len(pts)
    pts+=[ctr+Vector((0,-depth,0)),ctr+Vector((0,.15,0))]
    n=len(points)
    faces=[]
    for i in range(n):
        faces.extend([(i,(i+1)%n,n),(i,n+1,(i+1)%n)])
    mesh=b.data.meshes.new('facet')
    mesh.from_pydata(pts,[],faces)
    import bmesh
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    ob=b.data.objects.new('scale',mesh)
    scene.collection.objects.link(ob)
    bev=ob.modifiers.new('polished rim','BEVEL')
    bev.width=.038
    bev.segments=3
    finish(ob,m)

def gem(x,y,z,w,h,m):
    plate([(x,z+h),(x+w,z),(x,z-h),(x-w,z)],y,m,depth=w*.85)

def render(name,size=256):
    scene.render.resolution_x=scene.render.resolution_y=size
    scene.render.filepath=str(root/'public'/'sprites'/(name+'.png'))
    b.ops.render.render(write_still=True)
    for ob in list(scene.objects):
        if ob.type=='MESH':b.data.objects.remove(ob,do_unlink=True)

# The colour keeper
hoop((0,1,.44),2.68,.07,brass)
hoop((0,1,.44),2.52,.035,aqua)
for i in range(16):
    a=i*pi/8
    gem(2.68*cos(a),.85,.44+2.68*sin(a),.1,.18,white if i%2==0 else brass)
oval((0,0,.26),(2.16,1.22,2.28),ink)
for s in (-1,1):
    for j in range(3):
        z=.68-j*.79
        plate([(1.5,z),(3.82-j*.27,z+1.94-j*.4),(3.38-j*.19,z+.05),(2.35,z-1.08)],-.28-j*.1,brass,s)
        plate([(1.77,z),(3.58-j*.27,z+1.55-j*.4),(3.19-j*.19,z+.09),(2.35,z-.78)],-.56-j*.1,indigo,s)
        gem(s*(2.92-.22*j),-.88,z+.34-.23*j,.113,.34,aqua)
    plate([(.1,1.3),(2.41,2.97),(2.09,.41),(1.69,-.32),(1.32,.38)],-1.02,brass,s)
    plate([(.29,1.27),(2.13,2.43),(1.92,.63),(1.7,.22)],-1.39,pearl,s)
    plate([(.18,.22),(1.47,.78),(1.21,.07),(.64,-.08)],-1.36,aqua,s)
    plate([(.31,-.97),(1.69,-.33),(2.14,-1.99),(1.45,-2.65)],-.83,brass,s)
    gem(1.58*s,-1.2,-1.7,.31,.6,indigo)
gem(0,-1,2.11,.94,1.82,brass)
gem(0,-1.81,2.21,.46,1.05,indigo)
gem(0,-2.26,2.21,.19,.61,white)
gem(0,-.6,-2.4,.77,1.43,brass)
gem(0,-1.31,-2.77,.26,.77,aqua)
oval((0,-1.2,-1.17),(1.16,.52,1.16),ink)
hoop((0,-1.56,-1.17),1,.14,brass)
hoop((0,-1.69,-1.17),.86,.04,white)
render('keeper',512)

for i in range(4):
    beat=sin(i*pi/2)
    for s in (-1,1):
        for j in range(2):
            x=s*(3.08-j*1.27+beat*s*.34)
            oval((x*.72,0,-1.07),(1.08,.5,.46),ink,s*.34)
            plate([(x-.72,-1.3),(x,-.56),(x+.61,-1.35),(x+.46,-2.66),(x,-2.14)],-.59,coral)
        plate([(1.28,.12),(3.43,2.55),(3.04,.11),(2,-1.12)],0,brass,s)
    oval((0,0,.16),(2.51,1.52,2.13),coral)
    oval((.28,-1.01,-.21),(2.22,.98,1.28),ink)
    oval((.78,-1.96,-.23),(1.18,.29,.78),rose)
    oval((1.04,-2.21,-.22),(.44,.18,.59),white)
    for s in (-1,1):
        plate([(.06,1.91),(2.19,1.65),(2.57,.39),(.29,.37)],-1.53,coral,s)
    gem(0,-1.49,1.73,.55,1,brass)
    render('beetle'+str(i),160)

    for s in (-1,1):
        for j in range(2):
            z=1.72+beat*1.56-j*1.5
            plate([(.36,.74-j),(3.84,z+.43),(3.15,z-1.18),(1.29,-1.39-j*.62)],.2-j*.34,purple if j==0 else indigo,s)
            plate([(1.18,.31-j),(3.54,z+.19),(2.72,z-.69)],-.22-j*.34,aqua if j==0 else rose,s)
        plate([(.46,.71),(1.31,2.98),(1.53,1.16)],0,brass,s)
    gem(0,0,0,1.83,3.24,brass)
    oval((0,-1.12,0),(1.61,1.03,1.81),indigo)
    oval((0,-1.98,0),(1.24,.6,1.29),ink)
    oval((.14,-2.51,.05),(.71,.32,.83),rose)
    oval((.28,-2.81,.1),(.29,.13,.59),white)
    gem(0,-2.02,-1.96,.39,.85,aqua)
    render('moth'+str(i),160)


# The courier faces slightly toward the player so both eyes stay visible.
def ribbon(points, width, material):
    # Tapered fabric swept along the wake
    vertices=[]
    for i,(x,y,z) in enumerate(points):
        dy=width*(1-.84*(i/len(points))**2)
        vertices.extend([(x,y,z-dy),(x,y-.08,z+.02),(x,y,z+dy)])
    faces=[(i,i+1,i+4,i+3) for i in range(len(vertices)-3) if i%3!=2]
    mesh=b.data.meshes.new('silk')
    mesh.from_pydata(vertices,[],faces)
    ob=b.data.objects.new('scarf',mesh)
    scene.collection.objects.link(ob)
    ob.data.materials.append(material)
    ob.data.materials.append(brass)
    for n,p in enumerate(mesh.polygons):
        p.material_index=int(n//2 in [len(points)-5,len(points)-4])
    ob.modifiers.new('lining','SOLIDIFY').thickness=.04

cam.data.ortho_scale=12
for i in range(11):
    a=pi*i/4
    stride=.92*sin(a) if i<8 else [.65,-.41,.14][i-8]
    for s in [-1,1]:
        x=s*(.49+stride*.64)
        oval((x,-.32*s,-2.31),(.38,.39,.71),ink,-s*stride)
        oval((x+s*stride*.26+.13,-.32*s,-2.86+abs(stride)*.13),(.55,.47,.31),ink,-s*stride*.4)
        oval((x+s*stride*.26,-.32*s,-2.62+abs(stride)*.13),(.39,.46,.1),brass)
        plate([(0,.21),(.64,.28),(1.69,-2.14),(.51,-1.83)],0,indigo,s)
    oval((0,0,-.91),(1.09,.89,1.05),indigo)
    plate([(-1.21,-1.61),(.24,.16),(.95,-1.77),(.06,-2.22)],-.68,brass)
    plate([(-1.09,-1.54),(.22,.13),(.8,-1.69),(.05,-2.04)],-.86,indigo)
    oval((-.74,-.98,-.97),(.36,.27,.68),ink,.46)
    oval((1.2,-.5,-.84),(.73,.39,.36),ink,.25)
    oval((-.1,0,1.11),(1.85,1.45,1.83),pearl)
    for s in (-1,1):
        plate([(.28,2.45),(1.92,3.86),(1.41,1.52)],.12,pearl,s)
        plate([(.36,2.49),(1.71,3.51),(1.33,2.28)],-.15,brass,s)
    for j in range(3):
        plate([(-.87,1.58-j*.4),(-2.61+j*.18,1.94-j*.58),(-1.73,.87-j*.41),(-.72,.56-j*.18)],.02,pearl)
    oval((.42,-.91,.89),(1.49,.94,1.36),ink)
    for x in [.2,1.41]:
        y=-1.88 if x<1 else -1.64
        oval((x,y,.88),(.19,.14,.47),aqua)
        oval((x-.04,y-.113,1.06),(.07,.04,.17),white)
    gem(.66,-1.61,2.26,.28,.39,brass)
    gem(.66,-1.87,2.26,.12,.21,aqua)
    oval((0,-.51,-.27),(1.44,1.11,.43),coral,-.08)
    oval((-.73,-1.45,-.27),(.39,.22,.4),brass)
    gem(-.73,-1.71,-.27,.18,.24,white)
    for j in [0,1]:
        pts=[]
        for n in range(30):
            t=n/29
            wave=.49*sin(t*6.8-a+j*2.1)*t
            pts.append((-.72-t*(4.86-j*1.2),.47+j*.2,-.25+wave+t*(.6-j*1.31+(i==8)-(i==9))))
        ribbon(pts,.36-j*.14,coral)
    x=2.18
    z=-1.6+.13*cos(a)
    hoop((x,-.83,z+.61),.37,.078,brass)
    oval((x,-.85,z),(.46,.44,.61),white)
    for s in [-1,1]:
        oval((x,-.85,z+s*.58),(.61,.55,.18),brass)
        oval((x+.45*s,-.89,z),(.068,.08,.65),brass)
    render('courier'+str(i),768 if i==10 else 192)


# Keshet, keeper of the switch, asleep beneath two pairs of moth wings
cam.data.ortho_scale=9
for s in [-1,1]:
    for j in [0,1]:
        z=2.63-3.45*j
        oval((2.38*s,.5,z*.61),(1.01,.42,2.31),brass,s*(.63+j*1.1))
        oval((2.38*s,.16,z*.61),(.87,.26,2.04),purple,s*(.63+j*1.1))
        gem(2.58*s,-.21,z*.68,.43,.73,aqua)
    oval((1.32*s,-.29,-2.73),(1.24,.87,.78),indigo)
oval((0,0,-1.61),(2.07,1.21,1.68),coral)
oval((0,-.39,.71),(2.15,1.51,2.04),pearl)
oval((0,-1.31,.36),(1.86,1.41,1.39),ink)
for s in [-1,1]:
    oval((s*.73,-2.68,.27),(.48,.12,.079),white,-s*.14)
    oval((s*1.87,-1.07,.26),(.42,.71,.8),brass)
    plate([(.51,2.32),(1.53,4.08),(1.32,2.11)],0,brass,s)
    gem(1.51*s,0,3.73,.26,.45,aqua)
    oval((.8*s,-1.31,-1.97),(.84,.55,.43),brass,-s*.29)
gem(0,-2.14,1.98,.68,1.18,brass)
gem(0,-2.73,2.01,.31,.76,aqua)
gem(0,-1.63,-1.88,.52,.87,aqua)
render('keshet',256)

# Prism medusa. Its central lens is illuminated by the current VLAN in-game.
cam.data.ortho_scale=8
for frame in range(4):
    phase=pi*frame/2
    for j in range(5):
        x=(j-2)*.98
        pts=[]
        for n in range(16):
            t=n/15
            pts.append((x+sin(phase+t*5+j*.57)*.55*t,.2+.1*j, .6-t*(4.3-.53*abs(j-2))))
        ribbon(pts,.19,pearl if j%2 else indigo)
        gem(*pts[-1],.145,.29,aqua)
    oval((0,0,1),(2.66,1.53,2.16),indigo)
    oval((0,0,2.03),(2.32,1.26,1.39),pearl)
    for s in (-1,1):
        plate([(.46,1.66),(2.24,2.72),(3.48,-.42),(1.32,.04)],-1.19,brass,s)
        plate([(.72,1.54),(2.03,2.4),(2.92,.04),(1.34,.26)],-1.55,indigo,s)
        gem(2.01*s,-1.98,1.03,.31,.68,aqua)
    gem(0,-1.1,2.67,.68,1.32,brass)
    gem(0,-1.67,2.67,.34,.72,rose)
    oval((0,-1.61,.54),(1.31,.67,1.31),ink)
    hoop((0,-2.06,.54),1.16,.108,brass)
    render('medusa'+str(frame),192)

# The remaining guardians have different silhouettes and emissive cores.
cam.data.ortho_scale=8.6
teal=mat('Jade',(.01,.62,.48))
def eyes(light,y=-1.6,z=.5):
    for s in (-1,1):
        oval((s*.72,y,z),(.56,.22,.24),light,-s*.34)

# Trunk junction: monorail engine with a single light lance.
oval((0,0,.1),(1.98,1.35,2.26),indigo)
oval((0,-.89,.26),(1.61,.8,1.74),ink)
for s in [-1,1]:
    for j in range(3):
        a=2.1-j*1.36
        plate([(1.31,a),(3.89,a+.68),(3.48,a-.23),(1.67,a-1.11)],0,pearl if j==0 else indigo,s)
        plate([(1.54,a-.33),(3.51,a+.32),(3.12,a-.17)],-.37,aqua,s)
    plate([(.17,1.14),(1.91,2.8),(1.55,-.46),(.96,-2.65),(.29,-1.44)],-1.14,pearl,s)
gem(0,-1.65,1.84,.42,2.4,brass)
gem(0,-1.95,2.19,.23,1.66,aqua)
eyes(aqua,-1.91,.26)
gem(0,-1.14,-1.52,.68,1.68,indigo)
gem(0,-1.86,-1.49,.38,1,white)
render('rail',352)

# Router: two concentric navigation wheels and radial compass points.
for r,m in [(2.94,brass),(2.6,teal),(2.24,brass)]:hoop((0,.4,0),r,.14,m)
for i in range(8):
    a=i*pi/4
    gem(3.02*cos(a),-.2,3.02*sin(a),.52,.98,teal)
    gem(3.02*cos(a),-.72,3.02*sin(a),.23,.44,white)
oval((0,0,0),(1.94,1.26,1.94),teal)
hoop((0,-1.07,0),1.52,.21,brass)
oval((0,-1.03,0),(1.46,.86,1.46),ink)
for s in [-1,1]:
    plate([(.08,-1.64),(3.45,1.61),(2.32,.15),(.26,-1.97)],-1.5,brass,s)
gem(0,-1.85,.12,.78,1.36,aqua)
gem(0,-2.65,.12,.24,.94,ink)
render('compass',352)

# Port forge: sliding iron pincers and a furnace mouth.
oval((0,0,0),(2.22,1.4,2.03),coral)
for s in [-1,1]:
    for j in range(3):
        z=1.66-1.24*j
        plate([(1.21,z),(2.84,z+.03),(3.26,z-.93),(2.42,z-.58),(1.11,z-.58)],.25,brass,s)
    plate([(1.72,-1.35),(3.96,-2.47),(4.06,1.79),(2.98,2.86),(3.16,-.28)],-.88,coral,s)
    plate([(3.44,-1.18),(3.91,1.71),(3.44,1.99)],-1.22,white,s)
    plate([(.04,1.17),(2.08,3.59),(1.89,1.03),(.49,.36)],-1.21,ink,s)
oval((0,-.97,.06),(1.63,.81,1.44),ink)
eyes(rose,-1.86)
for k in range(-2,3):
    gem(.47*k,-1.8,-.65,.16,.8-.08*abs(k),white)
gem(0,-.64,-2.12,.88,1.33,brass)
gem(0,-1.48,-2.12,.42,.87,rose)
render('forge',352)

# Interference cloud: floating storm cells with dangling lightning.
for j in range(9):
    a=2*pi*j/9
    oval((2.42*cos(a),0,1+1.36*sin(a)),(1.45,1.16,1.3),purple if j%3 else indigo)
for s in [-1,1]:
    for j in range(2):
        x=.5+1.42*j
        z=-.8+j*.64
        plate([(x,z),(x+1.11,z),(x+.5,z-1.29),(x+1,z-1.2),(x-.46,z-3.27),(x,z-1.74),(x-.51,z-1.72)],-.31,aqua if j else rose,s)
oval((0,-1,1.04),(2.57,1.37,1.56),indigo)
oval((0,-1.91,.8),(2.02,.52,.88),ink)
for k in [-1,0,1]:
    gem(1.13*k,-2.46,.8,.44,.65,white if k==0 else aqua)
render('storm',352)

# The final eclipse: solar phoenix with six articulated pairs of feathers.
hoop((0,1,.41),3.06,.16,brass)
hoop((0,1,.41),2.78,.04,white)
for s in [-1,1]:
    for j in range(6):
        a=3.79-j*1.07
        plate([(.71,.95-j*.34),(4.13-j*.21,a),(3.57-j*.21,a-.98),(1.19,-1.86)],-.21*j,brass,s)
        plate([(1.17,.73-j*.32),(3.89-j*.21,a-.39),(3.42-j*.21,a-.83)],-.21*j-.35,[rose,coral,white,teal,aqua,purple][j],s)
    plate([(.1,1.61),(2.48,3.19),(1.57,.31),(.51,-.16)],-1.37,pearl,s)
    gem(s*.77,-1.41,-1.96,.49,1.64,coral)
oval((0,-1.71,.12),(1.51,1.09,1.71),ink)
eyes(white,-2.68,.41)
gem(0,-2.44,1.88,.74,2.15,brass)
gem(0,-3.18,1.88,.37,1.53,rose)
gem(0,-2.22,-1.76,.72,2.36,brass)
gem(0,-2.98,-1.89,.34,1.69,aqua)
render('eclipse',448)
