"""ToonStrike | meter units, helpers take engine (x, up, z), front is +Z."""
import bpy, bmesh, math, random, json
from mathutils import Vector, Matrix
from pathlib import Path
from math import sin, cos, pi
root=Path(__file__).resolve().parents[1]
out=root/'public/assets'
out.mkdir(parents=True,exist_ok=True)
bpy.context.preferences.filepaths.save_version=0
random.seed(117)
white='fff9ec'; navy='242158'; dark='151435'; blue='2460ee'; sky='37ceff'; ice='91ffff'; red='ff3261'; gold='ffb51c'; green='32cc89'; pink='ff7bb8'; cream='ffda97'; plum='743d66'; wood='ba6554'

def start():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system='METRIC'
    cache.clear()
cache={}
def mat(c):
    if c in cache:return cache[c]
    m=bpy.data.materials.new(c);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    m.diffuse_color=p.inputs['Base Color'].default_value=[(int(c[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
    p.inputs['Roughness'].default_value=.25 if c in (dark,ice,blue,red) else .65
    cache[c]=m
    return m

def v(p):return Vector((p[0],-p[2],p[1]))
def mesh(b,p,c,rot=(0,0,0),smooth=False,name='Candy'):
    data=bpy.data.meshes.new(name); b.normal_update(); b.to_mesh(data);b.free()
    if smooth:
        for f in data.polygons:f.use_smooth=True
    o=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(o)
    o.location=v(p);o.rotation_euler=(rot[0],-rot[2],rot[1]);data.materials.append(mat(c));return o

def box(p,size,c,r=0,rot=(0,0,0),name='Block'):
    b=bmesh.new();bmesh.ops.create_cube(b,size=1)
    bmesh.ops.scale(b,vec=(size[0],size[2],size[1]),verts=list(b.verts))
    if r:
        bmesh.ops.bevel(b,geom=list(b.edges),offset=min(r,min(size)*.49),segments=3 if r>.08 else 2,affect='EDGES')
    return mesh(b,p,c,rot,False,name)

def ball(p,s,c,rot=(0,0,0),n=16,name='Drop'):
    b=bmesh.new();bmesh.ops.create_uvsphere(b,u_segments=n,v_segments=max(5,n//2),radius=1)
    if type(s) in [float,int]:s=(s,s,s)
    bmesh.ops.scale(b,vec=(s[0],s[2],s[1]),verts=list(b.verts))
    return mesh(b,p,c,rot,True,name)

def tube(p,r,h,c,rot=(0,0,0),end=None,n=20):
    b=bmesh.new();bmesh.ops.create_cone(b,cap_ends=True,cap_tris=False,segments=n,radius1=r,radius2=r if end is None else end,depth=h)
    return mesh(b,p,c,rot)

def line(a,d,r,c,n=10):
    u=v(d)-v(a);o=tube(tuple((x+y)/2 for x,y in zip(a,d)),r,u.length,c,n=n)
    o.rotation_euler=u.to_track_quat('Z','Y').to_euler();return o

def ring(p,R,r,c,rot=(0,0,0),n=36):
    b=bmesh.new(); vv=[]
    for i in range(n):
        for j in range(10):
            a=i*2*pi/n;t=j*pi/5;d=R+r*cos(t);vv.append(b.verts.new((d*cos(a),d*sin(a),r*sin(t))))
    for i in range(n):
        for j in range(10):
            b.faces.new([vv[x%n*10+y%10] for x,y in [(i,j),(i+1,j),(i+1,j+1),(i,j+1)]])
    return mesh(b,p,c,rot,True)

def save(name):
    # Share identical geometry and materials in the exported static scene.
    if name=='town':
        library={}
        for o in bpy.context.scene.objects:
            key=(o.data.materials[0].name,tuple(tuple(round(c,5) for c in vert.co) for vert in o.data.vertices))
            if key in library:o.data=library[key]
            else:library[key]=o.data
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'blender'/(name+'.blend')),compress=True)
    result=bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),export_format='GLB',export_yup=True,export_texcoords=False,export_animations=False,export_extras=True)
    assert 'FINISHED' in result
    print('EXPORTED',name,len(bpy.context.scene.objects),(out/(name+'.glb')).stat().st_size)

front=(pi/2,0,0)
def town():
    start();blocks=[]
    def solid(x,z,w,d,h,c,r=.1,y=0):
        blocks.append([x,z,w,d,h,y]);box((x,y+h/2,z),(w,h,d),c,r)
    def shop(x,z,col,roof,h=4.6):
        solid(x,z,5.6,5,h,col,.22)
        box((x,h,z),(5.98,.46,5.43),roof,.21)
        box((x,h+.29,z),(6.05,.29,5.49),white,.14)
        for i in range(12):ball((x-2.65+i*.48,h+.12,z+2.61),(.32,.26+(i%3)*.1,.19),white,n=10)
        for s in [-1,1]:
            for i in (-1,0,1):
                X=x+1.74*i;Z=z+s*2.5
                for Y in (1.14,h-1.03):
                    box((X,Y,Z),(1.26,1.43,.19),white,.085)
                    box((X,Y,Z+s*.076),(1.02,1.22,.143),'4571ac',.07)
                    box((X,Y+.165,Z+s*.151),(.974,.72,.029),'74d9f9')
                    box((X,Y,Z+s*.166),(.07,1.22,.07),white)
                    box((X,Y+.1,Z+s*.17),(1.12,.083,.061),white)
                box((x+s*2.8,1.65,z+i*1.53),(.184,2.42,1.21),white,.09)
                box((x+s*2.89,1.65,z+i*1.53),(.102,2.16,.98),'639ddd',.05)
                box((x+s*2.94,1.76,z+i*1.53),(.076,.095,1.09),white)
            for i in range(11):
                C=roof if i%2==0 else white
                box((x+(i-5)*.48,2.5,z+s*2.9),(.49,.156,1.04),C,.049,(s*.3,0,0))
                ball((x+(i-5)*.48,2.34,z+s*3.37),(.252,.22,.102),C,n=10)
        # Giant frosted doughnut and rainbow sprinkles
        ring((x,h+1.32,z),1,.43,'e69653',front)
        ring((x,h+1.36,z+.105),1,.401,roof,front)
        for i in range(23):
            a=i*2.4;R=1+sin(i*6.7)*.22
            box((x+R*sin(a),h+1.36+R*cos(a),z+.487),(.194,.068,.089),[white,sky,gold,red][i%4],.031,(0,0,i*1.8))
    def tree(x,z,c):
        solid(x,z,.49,.49,2.4,wood,.21)
        for dx,h,r in [(0,3.46,1.24),(-.82,2.95,.76),(.72,3.1,.88)]:ball((x+dx,h,z),(r,r*1.13,r),c,n=12)
        for i in range(7):ball((x+sin(i*4),3.36+.68*cos(i*4),z+.83),.13,[gold,white,red][i%3],n=8)
    def candy(x,z,c):
        solid(x,z,.22,.22,3.29,white)
        tube((x,3.25,z),.925,.31,c,front,n=32)
        for s in (-1,1):
            for i in range(60):
                a=i*.24;r=.042+.0131*i
                ball((x+r*cos(a),3.25+r*sin(a),z+s*.145),.122,white,n=8)
    def crate(x,z,h):
        solid(x,z,1.65,1.65,h,'dd864e')
        for s in [-1,1]:
            for y in [.134,h-.134]:box((x,y,z),(1.74,.207,1.74),cream,.053)
            for t in [-1,1]:box((x+s*.763,h/2,z+t*.764),(.177,h,.177),cream,.042)
            box((x,h/2,z+s*.832),(1.51,.163,.082),cream,.03,(0,0,.55))
            box((x+s*.832,h/2,z),(.08,.163,1.51),cream,.03,(.55,0,0))
    box((0,-.29,0),(44,.54,48),'7fdf90')
    for i in range(-10,11):
        for j in range(-11,12):
            if abs(i) in (4,5) and abs(j)>6:continue
            box((i*2,-.079,j*2),(1.992,.156,1.992),random.choice(['ffdfb7','ffd9b3','ffe6c6','ffdeb2']) if abs(i)<4 or abs(j)<3 else 'f6baa7',.028)
    for s in [-1,1]:
        solid(s*20.5,0,1,46,2.5,'ff9bb0');solid(0,s*22.5,42,1,2.5,'ffc580')
        for i in range(-5,6):
            x=i*4
            ball((x,2,s*25),(3,random.uniform(4,10),2.7),random.choice([pink,'c8a4fc','8deaca','ffb991']),n=12)
            ball((s*24,2,x),(3,random.uniform(4,10),3),random.choice([sky,pink,'9dedc7']),n=12)
        shop(s*8,8*s,'ffad52',red);shop(-s*8,8*s,'69e7de','f75baf',5.3)
        shop(0,s*21,'73bbff' if s>0 else 'ff8894',blue if s>0 else red)
        shop(s*18,0,'ff94bd','7851db',5.4)
        for x,z in [(13,6),(-13,9),(10,16),(-11,15),(17,16),(-17,16),(5,20)]:tree(s*x,s*z,random.choice([green,'8ede47','ff83bc','36dfbb']))
        candy(s*4.38,s*6,red);candy(-s*4.36,s*9.45,'9a55ef');candy(14*s,-3*s,sky)
        for x,z,h in [(3.4,12,1.41),(-2.9,6.96,1.3),(-4.64,6.96,2.1),(8,1.8,1.46),(15,10,1.89),(-15,13,1.42)]:crate(x*s,z*s,h)
        for x,z in [(12,1.5),(-6,3.65),(1.4,16)]:
            solid(x*s,z*s,3.1,1.26,1.14,'aaa1cf',.31)
            box((x*s,1.05,z*s),(3.16,.31,1.31),'e5d6ff',.14)
        # Short elevated crossings on both side routes
        for i in range(-5,6):
            h=min(.8,(6-abs(i))*.2)
            solid(s*11,i*.6,3,.599,h,'e68c54',.028)
        for t in (-1,1):solid(s*11+t*1.46,0,.18,3.6,1.48,cream,.08)
        for i in range(44):
            x=random.uniform(7.3,10.65)*s;z=random.choice([-1,1])*random.uniform(13.15,20.9)
            ball((x,.045,z),(.188,.127,.17),random.choice([green,white,gold,pink]),n=8)
    # Fountain centerpiece
    blocks.append([0,0,4.25,4.25,1.03,0]);box((0,.49,0),(4.25,.98,4.25),'7bd7fe',.38)
    box((0,.93,0),(4.38,.24,4.38),white,.116);tube((0,1.06,0),1.92,.075,sky,n=48)
    blocks.append([0,0,1.84,1.84,3.75,1]);tube((0,1.85,0),.47,1.74,gold,end=.96)
    for i in range(8):ring((0,1.18+i*.2,0),.532+i*.056,.038,'e88c41')
    for i in range(3):ball((.6*sin(i*2.094),2.84,.6*cos(i*2.094)),.795,[pink,ice,white][i],n=20)
    ball((0,3.7,0),.94,'ff86ba',n=24);ball((0,4.62,0),.31,red);line((0,4.83,0),(.18,5.24,0),.047,green)
    for i in range(16):
        a=i*pi/8
        for r in [4.75,5.13]:box((r*cos(a),.006,r*sin(a)),(.217,.012,1.21),white if r<5 else gold,0,(0,-a,0))
    for z in [-11.4,11.4,-4.9,4.9]:
        for i in range(-10,11):
            x=i*.56;y=4.99+x*x*.034
            line((x-.28,y-.019*x,z),(x+.28,y+.019*x,z),.018,plum)
            tube((x,y-.216,z),.007,.453,[red,white,gold,sky][i%4],end=.24,n=3)
    for i in range(18):
        a=i*2.4
        for k in (-1,0,1):ball((42*cos(a)+k*2,9+i%5*2,42*sin(a)),(3,1.4 if k else 2.24,2.43),white,n=12)
    (root/'shared/map.json').write_text(json.dumps(blocks))
    save('town')
if __name__ == '__main__':
    import runpy, sys
    if '--models-only' not in sys.argv:
        town()
        start();ball((0,0,0),(.037,.037,.16),gold);save('bolt')
        start()
        for i in range(9):
            a=i*pi*2/9;line((0,0,0),(.22*sin(a),.22*cos(a),.12*sin(i*3)),.026,white if i%2 else gold,5)
        ball((0,0,0),.104,'fff772');save('spark')
    runpy.run_path(str(root/'blender/cast.py'), init_globals=globals())
    runpy.run_path(str(root/'blender/rig.py'))
