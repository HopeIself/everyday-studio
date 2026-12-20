"""Build editable glTF 2.0 meshes, then bake orthographic sprites from the GLB files.

Run with Python 3, NumPy and Pillow. All model dimensions use a Y-up world.
"""
import json
import math
import random
import struct
from collections import defaultdict
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / "assets/models"
ATLAS = ROOT.parent / "web" / "assets/resources/models/shaft-atlas.png"
TAU = math.tau

# Material name, display sRGB, metallic, roughness, emission strength.
SURFACES = [
    ("Carbon textile", "#273439", .05, .88, 0), ("Pressure suit", "#62716d", .16, .65, 0),
    ("Hazard enamel", "#eb862d", .35, .40, 0), ("Edge highlight", "#ffbe62", .30, .40, 0),
    ("Black seals", "#172329", .12, .76, 0), ("Brushed alloy", "#9ba7a3", .67, .34, 0),
    ("Petrol steel", "#46616a", .65, .48, 0), ("Visor glass", "#29606a", .64, .15, .07),
    ("Radio phosphor", "#a4fff1", .08, .28, .8), ("Amber lamp", "#ffc46a", .12, .3, .68),
    ("Basalt", "#495263", .1, .85, 0), ("Slate", "#647180", .12, .83, 0),
    ("Basalt shadow", "#313848", .13, .9, 0), ("Mineral band", "#819092", .19, .62, 0),
    ("Aqua quartz", "#4bc6bb", .14, .22, .12), ("Quartz light", "#a4f9e6", .12, .18, .3),
    ("Quartz facet", "#319b9f", .21, .25, .08), ("Deep quartz", "#266873", .25, .3, .05),
    ("Gold lode", "#eaaa40", .6, .23, .14), ("Lode glint", "#ffe49a", .5, .2, .32),
    ("Dark ore", "#89683d", .34, .52, 0), ("Brick enamel", "#c75d36", .2, .61, 0),
]
CARBON,SUIT,ORANGE,EDGE,RUBBER,SILVER,STEEL,VISOR,ICE,LAMP,ROCK,SLATE,DARK,BAND,AQUA,PALE,FACET,DEEP,GOLD,GLINT,ORE,RED = range(len(SURFACES))


def vec(*v):
    return np.array(v, dtype=float)


def unit(v):
    return v / max(1e-10, np.linalg.norm(v))


class Model:
    def __init__(self, name):
        self.name = name
        self.parts = defaultdict(lambda: defaultdict(list))

    def face(self, name, mat, points, center):
        a = np.asarray(points[0], dtype=float)
        for i in range(1, len(points) - 1):
            b, c = np.asarray(points[i]), np.asarray(points[i + 1])
            n = np.cross(b-a, c-a)
            if np.linalg.norm(n) < 1e-9:
                continue
            if np.dot(n, (a+b+c)/3 - center) < 0:
                b,c,n = c,b,-n
            self.parts[name][mat].append((np.stack([a,b,c]), unit(n)))

    def rings(self, name, rings, mats):
        center = np.mean(np.concatenate(rings), axis=0)
        n = len(rings[0])
        material = mats if callable(mats) else lambda layer, index: mats
        for layer in range(len(rings)-1):
            for i in range(n):
                j = (i+1) % n
                self.face(name, material(layer,i), [rings[layer][i],rings[layer][j],rings[layer+1][j],rings[layer+1][i]],center)
        self.face(name, material(0,0), rings[0], center)
        self.face(name, material(len(rings)-2,0), rings[-1], center)

    def box(self, name, pos, size, mat, bevel=.10):
        x,y,z=pos
        w,h,d = np.array(size)/2
        b=min(bevel,min(w,h,d)*.55)
        rings=[]
        for yy, inset in [(-h,b),(-h+b,0),(h-b,0),(h,b)]:
            a,c=w-inset,d-inset
            k=min(b,max(.0001,min(a,c)*.48))
            rings.append([vec(x+xx,y+yy,z+zz) for xx,zz in [(-a+k,-c),(a-k,-c),(a,-c+k),(a,c-k),(a-k,c),(-a+k,c),(-a,c-k),(-a,-c+k)]])
        self.rings(name,rings,mat)

    def orb(self,name,pos,radii,mat,sides=12,bands=7):
        x,y,z=pos
        rx,ry,rz=radii
        rings=[]
        for k in range(bands+1):
            lat=-math.pi/2+.018+(math.pi-.036)*k/bands
            rings.append([vec(x+rx*math.cos(lat)*math.cos(i*TAU/sides),y+ry*math.sin(lat),z+rz*math.cos(lat)*math.sin(i*TAU/sides)) for i in range(sides)])
        self.rings(name,rings,mat)

    def tube(self,name,start,end,radius,mat,r2=None,n=10):
        a,b=np.array(start),np.array(end)
        axis=unit(b-a)
        ref=vec(0,1,0) if abs(axis[1])<.87 else vec(1,0,0)
        u=unit(np.cross(axis,ref))
        v=np.cross(axis,u)
        rings=[]
        for p,r in [(a,radius),(b,radius if r2 is None else r2)]:
            rings.append([p+r*(u*math.cos(TAU*i/n)+v*math.sin(TAU*i/n)) for i in range(n)])
        self.rings(name,rings,mat)


def miner():
    m=Model("miner")
    m.box("Field radio",(-.09,1.62,-.36),(.69,.97,.36),STEEL)
    m.box("Radio lid",(-.09,2.08,-.36),(.69,.13,.38),ORANGE)
    m.tube("Radio aerial",(-.32,2.05,-.45),(-.42,2.82,-.45),.022,SILVER,.011)
    for sx in [-1,1]:
        x=.32*sx
        m.tube("Air cylinder", (x,1.19,-.32),(x,1.93,-.32),.148,STEEL)
        for y in [1.22,1.75,1.89]:
            m.tube("Cylinder clamp",(x,y,-.32),(x,y+.055,-.32),.15,EDGE if y==1.89 else SILVER)
    m.orb("Torso",(0,1.60,0),(.45,.49,.29),SUIT)
    m.box("Chest armor",(0,1.75,.17),(.67,.45,.25),ORANGE)
    for sx in [-1,1]:
        m.tube("Harness",(.26*sx,1.95,.19),(.19*sx,1.43,.29),.045,CARBON,n=6)
    m.box("Receiver block",(.01,1.69,.33),(.26,.20,.09),RUBBER,.03)
    m.box("Receiver screen",(.01,1.73,.38),(.15,.043,.02),ICE,.005)
    m.orb("Pelvis",(0,1.16,0),(.34,.24,.24),CARBON)
    m.box("Utility belt",(0,1.30,.02),(.70,.12,.47),RUBBER,.04)
    for i in [-1,0,1]:
        m.box("Belt pocket",(i*.23,1.26,.245),(.17,.15,.095),STEEL if i else SILVER,.02)
    m.tube("Collar",(0,1.99,0),(0,2.12,0),.275,RUBBER)
    m.orb("Helmet shell",(0,2.36,0),(.40,.39,.34),ORANGE,16,9)
    m.orb("Visor seal",(.018,2.37,.168),(.361,.246,.233),RUBBER,16,7)
    m.orb("Smoked visor",(.018,2.37,.210),(.332,.208,.219),VISOR,16,7)
    m.tube("Visor reflection",(-.18,2.47,.367),(.115,2.50,.36),.019,ICE,n=6)
    m.box("Head lamp housing",(0,2.66,.19),(.22,.17,.18),CARBON,.025)
    m.box("Head lamp",(.005,2.67,.291),(.145,.085,.022),LAMP,.008)
    for s in [-1,1]:
        m.tube("Helmet coupler",(s*.328,2.31,.022),(s*.423,2.31,.022),.116,STEEL,n=12)
        m.tube("Helmet clip",(s*.416,2.31,.022),(s*.439,2.31,.022),.067,EDGE,n=8)
    for s,elbow,hand,knee,ankle in [
        (-1,(-.66,1.56,.005),(-.83,1.72,.15),(-.30,.74,.14),(-.55,.39,.015)),
        (1,(.62,1.49,.19),(.81,1.57,.40),(.38,.73,.19),(.42,.28,.30))
    ]:
        shoulder=(s*.40,1.89,0)
        m.tube("Sleeve",shoulder,elbow,.144,SUIT,.128)
        m.orb("Pauldron",shoulder,(.19,.16,.20),ORANGE)
        m.orb("Elbow joint",elbow,(.13,.135,.13),RUBBER)
        m.tube("Gauntlet",elbow,hand,.123,STEEL,.09)
        m.orb("Glove",hand,(.115,.115,.103),ORANGE)
        m.tube("Trouser",(s*.19,1.15,0),knee,.178,SUIT,.155)
        m.orb("Knee pad",knee,(.175,.159,.17),ORANGE)
        m.tube("Greave",knee,ankle,.147,STEEL,.105)
        a,b,c=ankle
        m.box("Boot",(a,b-.04,c+.065),(.27,.20,.38),CARBON,.055)
        m.box("Tread",(a,b-.135,c+.075),(.28,.065,.39),SILVER,.018)
    return m


def strata_segment(m,name,x0,x1,top,bottom,width,rows,rng,materials):
    # Uneven longitudinal rings expose the fractured fascia and its upper surface.
    rings=[]
    for i in range(rows+1):
        x=x0+(x1-x0)*i/rows
        y=top+rng.uniform(-.055,.055)
        low=bottom+rng.uniform(-.07,.07)
        back=-width/2+rng.uniform(-.035,.035)
        front=width/2+rng.uniform(-.04,.04)
        rings.append([vec(x,y-.08,back),vec(x,y,back+.18),vec(x,y+rng.uniform(-.035,.025),front-.15),
                      vec(x,y-.105,front+.02),vec(x,low+.09,front-.05),vec(x,low,front-.23),vec(x,low+.027,back+.14)])
    mats=[[rng.choice(materials[j]) for j in range(7)] for _ in range(rows)]
    m.rings(name,rings,lambda row,j:mats[row][j])


def spike(m,name,base,direction,radius,materials,seed):
    rng=random.Random(seed)
    a=np.array(base); d=np.array(direction); axis=unit(d)
    u=unit(np.cross(axis,vec(0,0,1) if abs(axis[2])<.90 else vec(1,0,0)))
    v=np.cross(axis,u); sides=5+seed%3
    offsets=[radius*rng.uniform(.82,1.13)*(math.cos((i+.23)*TAU/sides)*u+math.sin((i+.23)*TAU/sides)*v) for i in range(sides)]
    rings=[[a+o*.75 for o in offsets],[a+d*.13+o for o in offsets],[a+d*rng.uniform(.67,.77)+o*.85 for o in offsets],
           [a+d+o*.023 for o in offsets]]
    m.rings(name,rings,lambda layer,i:materials[(i if layer<2 else i+1)%len(materials)])


def platform(kind):
    m=Model(kind); rng=random.Random({"rock":53,"crystal":122,"gold":312}[kind])
    if kind=="rock":
        mats=[[DARK,ROCK],[SLATE,BAND,ROCK],[SLATE,ROCK],[ROCK,DARK,SLATE],[DARK,ROCK],[DARK],[ROCK,DARK]]
        strata_segment(m,"Basalt bench",-3.4,3.4,.18,-.42,1.32,11,rng,mats)
        for i in range(6):
            a=-3.38+i*1.13+rng.uniform(.015,.07)
            strata_segment(m,"Overlapping rock cap",a,a+1.08,.31,.11,1.40,2,rng,mats)
        for i in range(9):
            x=rng.uniform(-3.20,2.9); y=rng.uniform(-.29,.04)
            m.tube("Exposed mineral seam",(x,y,.65),(x+rng.uniform(.17,.66),y+rng.uniform(-.07,.06),.665),.013,BAND,n=4)
    else:
        ice=kind=="crystal"
        low,mid,high,flash=(DEEP,FACET,AQUA,PALE) if ice else (DARK,ORE,GOLD,GLINT)
        mats=[[mid,low],[mid,high],[high,flash,high],[mid,high],[low,mid],[low],[low,mid]]
        parts=7
        for i in range(parts):
            x=-3.38+i*(6.76/parts)
            tip=rng.uniform(-.12,.12)
            strata_segment(m,"Fracture plate "+str(i+1),x+.012,x+6.76/parts-.012,.26+tip*.5,-.25+tip,1.25,2,rng,mats)
            spike(m,"Splinter",(x+.6,-.06,.12),(rng.uniform(-.18,.2),-rng.uniform(.23,.45),.08),
                  .23,[mid,high,low],i+13)
        for i in range(3 if not ice else 2):
            z=-.38+i*(.37 if not ice else .78)
            for j in range(7):
                x=-3.34+j*.95
                m.tube("Mineral ridge",(x,.309,z),(x+.88,.319,z+.025*math.sin(j)),.042,flash if not ice else high,n=5)
    return m


def fixture(kind):
    m=Model(kind)
    if kind=="seam":
        m.box("Chamber wall",(0,1.18,-.36),(2.43,2.35,.51),DARK,.19)
        m.box("Access cover",(0,1.08,-.015),(1.89,1.95,.26),STEEL,.13)
        m.box("Dark opening",(0,1.10,.163),(1.46,1.51,.12),RUBBER,.16)
        for s in [-1,1]:
            m.box("Steel doorpost",(s*.89,1.07,.24),(.24,2.10,.36),STEEL,.055)
            m.box("Entry lamp",(s*.88,1.23,.44),(.055,1.12,.055),ICE,.012)
            m.tube("Chevron tube",(s*.46,.80,.28),(0,1.26,.28),.054,AQUA,n=6)
            m.tube("Chevron tube",(s*.46,1.12,.28),(0,1.58,.28),.054,PALE,n=6)
        m.box("Lintel",(0,2.11,.19),(2.27,.26,.44),EDGE,.045)
        m.box("Threshold",(0,.06,.27),(2.45,.22,.84),STEEL,.05)
        m.box("Bay beacon",(0,2.34,.02),(.29,.23,.26),LAMP,.03)
    elif kind=="latch":
        m.box("Lock housing",(0,.92,-.22),(1.76,1.85,.65),STEEL,.20)
        m.box("Guard plate",(0,.99,.13),(1.46,1.53,.19),ORANGE,.17)
        m.tube("Valve collar",(0,.97,.19),(0,.97,.41),.59,RUBBER,n=16)
        m.tube("Valve rim",(0,.97,.39),(0,.97,.49),.50,EDGE,n=16)
        m.tube("Valve inset",(0,.97,.48),(0,.97,.51),.40,STEEL,n=16)
        for i in range(3):
            a=i*TAU/3+.3
            m.tube("Radial lever",(0,.97,.54),(.37*math.cos(a),.97+.37*math.sin(a),.54),.047,SILVER,n=7)
        m.tube("Lock core",(0,.97,.54),(0,.97,.62),.145,LAMP,n=12)
        for x in [-.65,.65]:
            for y in [.38,1.6]: m.tube("Bolt",(x,y,.24),(x,y,.31),.062,SILVER,n=6)
    elif kind=="station":
        m.box("Foundation",(0,.15,0),(3.46,.30,1.93),STEEL)
        m.box("Pressure cabin",(0,1.10,0),(2.97,1.85,1.49),STEEL,.21)
        m.box("Upper armor",(0,2.01,0),(3.34,.32,1.74),SUIT,.10)
        m.box("Safety fascia",(0,1.87,.86),(3.07,.105,.09),ORANGE,.018)
        m.box("Viewport frame",(-.09,1.28,.765),(2.10,.78,.17),RUBBER,.10)
        m.box("Viewport",(-.08,1.30,.858),(1.86,.53,.05),VISOR,.045)
        for x in [-.77,-.16,.46]:
            m.box("Illuminated window",(x,1.33,.896),(.41,.32,.027),ICE,.028)
        for x in [-1.23,1.23]:
            m.box("Corner armor",(x,.96,.77),(.25,1.35,.19),ORANGE,.06)
            m.box("Dock light",(x,1.57,.90),(.19,.15,.06),LAMP,.03)
        for i in range(7):
            m.box("Air return",(-.58+i*.195,.62,.827),(.105,.18,.08),CARBON,.015)
        m.box("Roof radio",(-.67,2.28,-.12),(.64,.27,.53),CARBON,.06)
        m.tube("Station mast",(-.73,2.36,-.13),(-.73,2.86,-.13),.045,SILVER)
        for length,y in [(.72,2.72),(.48,2.82)]:
            m.tube("Antenna crossarm",(-.73-length/2,y,-.13),(-.73+length/2,y,-.13),.025,STEEL)
        for i in range(3):
            m.box("Dock tread",(0,.09+i*.065,1.28-i*.17),(1.68,.13,.32),SILVER,.025)
    else:
        for i,(x,z,h,lean,r) in enumerate([(-.55,.03,.96,-.32,.29),(-.25,-.13,1.68,-.27,.30),
                (.15,-.15,2.16,.3,.38),(.48,.21,1.24,.51,.26),(-.09,.39,1.05,-.10,.24),(.60,-.22,.65,.39,.2)]):
            spike(m,"Quartz prism "+str(i+1),(x,0,z),(lean,h,.02),r,[AQUA,PALE,FACET,DEEP,AQUA],20+i)
    return m


def srgb_to_linear(rgb):
    return np.where(rgb<=.04045,rgb/12.92,((rgb+.055)/1.055)**2.4)


def linear_to_srgb(rgb):
    return np.where(rgb<=.0031308,12.92*rgb,1.055*np.maximum(0,rgb)**(1/2.4)-.055)


def make_glb(model):
    doc={"asset":{"version":"2.0","generator":"Deep Shaft mesh workshop"},"scene":0,
         "scenes":[{"name":model.name,"nodes":[]}],"nodes":[],"meshes":[],"materials":[],
         "accessors":[],"bufferViews":[],"buffers":[]}
    for name,code,metal,rough,emission in SURFACES:
        rgb=srgb_to_linear(np.array([int(code[i:i+2],16)/255 for i in (1,3,5)]))
        doc["materials"].append({"name":name,"pbrMetallicRoughness":{"baseColorFactor":[*rgb,1.],
            "metallicFactor":metal,"roughnessFactor":rough},"emissiveFactor":list(rgb*emission),"doubleSided":True})
    binary=bytearray()

    def add_accessor(data, bounds=False):
        floats=np.array(data,dtype="<f4").reshape(-1,3)
        content=floats.tobytes()
        view=len(doc["bufferViews"])
        doc["bufferViews"].append({"buffer":0,"byteOffset":len(binary),"byteLength":len(content),"target":34962})
        binary.extend(content)
        item={"bufferView":view,"componentType":5126,"count":len(floats),"type":"VEC3"}
        if bounds: item.update(min=floats.min(axis=0).tolist(),max=floats.max(axis=0).tolist())
        doc["accessors"].append(item)
        return len(doc["accessors"])-1

    for name,groups in model.parts.items():
        mesh={"name":name,"primitives":[]}
        for mat,faces in groups.items():
            pos=add_accessor(np.concatenate([f[0] for f in faces]),True)
            normal=add_accessor(np.repeat([f[1] for f in faces],3,axis=0))
            mesh["primitives"].append({"attributes":{"POSITION":pos,"NORMAL":normal},"material":mat,"mode":4})
        doc["scenes"][0]["nodes"].append(len(doc["nodes"]))
        doc["nodes"].append({"name":name,"mesh":len(doc["meshes"])})
        doc["meshes"].append(mesh)
    doc["buffers"].append({"byteLength":len(binary)})
    header=json.dumps(doc,separators=(",",":")).encode()
    header+=b" "*((-len(header))%4)
    return (struct.pack("<4sII",b"glTF",2,28+len(header)+len(binary))+
            struct.pack("<I4s",len(header),b"JSON")+header+struct.pack("<I4s",len(binary),b"BIN\0")+binary)


def load_faces(file):
    blob=file.read_bytes()
    magic,version,size=struct.unpack_from("<4sII",blob)
    assert magic==b"glTF" and version==2 and size==len(blob)
    json_len=struct.unpack_from("<I",blob,12)[0]
    doc=json.loads(blob[20:20+json_len])
    start=28+json_len

    def array(index):
        a=doc["accessors"][index]; v=doc["bufferViews"][a["bufferView"]]
        return np.frombuffer(blob,dtype="<f4",offset=start+v["byteOffset"],count=a["count"]*3).reshape(-1,3,3)

    faces=[]; normals=[]; materials=[]
    for mesh in doc["meshes"]:
        for part in mesh["primitives"]:
            p=array(part["attributes"]["POSITION"])
            faces.append(p); normals.append(array(part["attributes"]["NORMAL"])[:,0,:])
            materials.extend([part["material"]]*len(p))
    return np.concatenate(faces),np.concatenate(normals),np.array(materials),doc["materials"]


def bake(file):
    faces,normals,idx,mats=load_faces(file)
    name=file.stem
    scale=3
    w,h=256*scale,192*scale
    camera=unit(vec(.34,.24,1) if name=="miner" else vec(.14,.38,1) if name in ("rock","crystal","gold") else vec(.30,.23,1))
    right=unit(np.cross(vec(0,1,0),camera)); up=unit(np.cross(camera,right))
    projected=faces @ np.array([right,-up,camera]).T
    low=projected.min(axis=(0,1)); high=projected.max(axis=(0,1))
    target_width=235 if name in ("rock","crystal","gold") else 226
    target_height=169 if name=="miner" else 157
    zoom=min(target_width*scale/(high[0]-low[0]),target_height*scale/(high[1]-low[1]))
    projected=(projected-(low+high)/2)*zoom
    projected[:,:,0]+=w/2; projected[:,:,1]+=h/2
    material=np.array([m["pbrMetallicRoughness"]["baseColorFactor"][:3] for m in mats])[idx]
    emission=np.array([m["emissiveFactor"] for m in mats])[idx]
    metallic=np.array([m["pbrMetallicRoughness"]["metallicFactor"] for m in mats])[idx]
    rough=np.array([m["pbrMetallicRoughness"]["roughnessFactor"] for m in mats])[idx]
    key=unit(vec(-.58,.97,.64)); fill=unit(vec(.94,.38,.86)); rim=unit(vec(.25,.76,-.8))
    n=normals
    sun=np.maximum(0,n@key); cool=np.maximum(0,n@fill); edge=np.maximum(0,n@rim)
    light=(.28+.13*np.maximum(0,n[:,1]))[:,None]+sun[:,None]*[1.00,.91,.74]+cool[:,None]*[.15,.29,.34]+edge[:,None]*[.21,.38,.42]
    spec=np.maximum(0,n@unit(key+camera))**(12+62*(1-rough))
    spec2=np.maximum(0,n@unit(fill+camera))**(18+75*(1-rough))
    lit=material*light+emission*.55+(spec*(.035+.24*metallic))[:,None]*[1,.94,.78]+(spec2*.095)[:,None]*[.68,1,1]
    rgb=np.clip(linear_to_srgb(lit)*255,0,255)
    depth=np.full((h,w),-np.inf,np.float32)
    picture=np.zeros((h,w,4),np.uint8)
    for tri,color in zip(projected,rgb):
        xs,ys,zs=tri.T
        x0,x1=max(0,math.floor(xs.min())),min(w-1,math.ceil(xs.max()))
        y0,y1=max(0,math.floor(ys.min())),min(h-1,math.ceil(ys.max()))
        if x1<x0 or y1<y0: continue
        det=(ys[1]-ys[2])*(xs[0]-xs[2])+(xs[2]-xs[1])*(ys[0]-ys[2])
        if abs(det)<.00001: continue
        x=np.arange(x0,x1+1)[None,:]+.5; y=np.arange(y0,y1+1)[:,None]+.5
        a=((ys[1]-ys[2])*(x-xs[2])+(xs[2]-xs[1])*(y-ys[2]))/det
        b=((ys[2]-ys[0])*(x-xs[2])+(xs[0]-xs[2])*(y-ys[2]))/det
        c=1-a-b; z=a*zs[0]+b*zs[1]+c*zs[2]
        view=depth[y0:y1+1,x0:x1+1]
        inside=(a>=-1e-5)&(b>=-1e-5)&(c>=-1e-5)&(z>view)
        if not inside.any(): continue
        view[inside]=z[inside]
        crop=picture[y0:y1+1,x0:x1+1]; crop[inside,:3]=color; crop[inside,3]=255
    # Small contact shadows retain the shape of seams and hardware at game scale.
    solid=np.isfinite(depth); occlusion=np.zeros((h,w),np.float32)
    safe=np.where(solid,depth,-100000.)
    for dx,dy in [(-6,-4),(-3,-7),(5,-5),(7,2),(-6,3),(2,7)]:
        diff=np.roll(safe,(dy,dx),(0,1))-safe
        occlusion+=np.where((diff>4)&(diff<90),np.clip(diff/28,0,1),0)
    picture[:,:,:3]=(picture[:,:,:3]*(1-.030*occlusion[:,:,None])).astype(np.uint8)
    return Image.fromarray(picture).resize((256,192),Image.Resampling.LANCZOS),len(faces)


if __name__=="__main__":
    MODELS.mkdir(parents=True,exist_ok=True)
    ATLAS.parent.mkdir(parents=True,exist_ok=True)
    atlas=Image.new("RGBA",(1024,384))
    pieces=[miner(),platform("rock"),platform("crystal"),platform("gold"),
            fixture("seam"),fixture("latch"),fixture("station"),fixture("crystalSpire")]
    for i,piece in enumerate(pieces):
        file=MODELS/(piece.name+".glb")
        file.write_bytes(make_glb(piece))
        sprite,triangle_count=bake(file)
        atlas.paste(sprite,((i%4)*256,(i//4)*192))
        print(piece.name,triangle_count,"triangles",sprite.getbbox())
    atlas.save(ATLAS,optimize=True)
