"""Shared Blender studio: camera, lights, materials and modelling helpers for the sprites."""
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
