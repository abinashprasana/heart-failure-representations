"""Deterministic software preview of the authored GLB, with smooth vertex normals.
Uses the same orthographic framing, orientation and light directions as HeartScene.
The runtime uses PBR; this offline fallback approximates its lighting without WebGL.

Requires: pip install numpy pillow
  python scripts/render-heart.py                      -> public/models/heart-poster.webp
  python scripts/render-heart.py --atrial 1 --ventricular 0 --out frame.webp
Morph weights let the relaxed, atrial and ventricular frames be inspected offline.
"""
import argparse, json, struct
from pathlib import Path
import numpy as np
from PIL import Image
root=Path(__file__).resolve().parents[1]/'public/models'
parser=argparse.ArgumentParser()
parser.add_argument('--atrial',type=float,default=0);parser.add_argument('--ventricular',type=float,default=0)
parser.add_argument('--out',type=Path,default=root/'heart-poster.webp')
args=parser.parse_args()
b=(root/'heart-anatomical.glb').read_bytes();n=struct.unpack_from('<I',b,12)[0]
j=json.loads(b[20:20+n]);data=b[28+n:]
def accessor(i):
 a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];dtype={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']];size={'SCALAR':1,'VEC3':3,'VEC2':2,'VEC4':4}[a['type']]
 return np.ndarray((a['count'],size),dtype=dtype,buffer=data,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',np.dtype(dtype).itemsize*size),np.dtype(dtype).itemsize)).copy()
size=800; colour=np.zeros((size,size,4),dtype=np.uint8);depth=np.full((size,size),-1e9)
a=-.13;rotation=np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]])
light=np.array([-3,4,5]);light=light/np.linalg.norm(light);rim=np.array([4,1,-2]);rim=rim/np.linalg.norm(rim)
half=(light+np.array([0,0,1]));half/=np.linalg.norm(half)
for mesh in j['meshes']:
 for p in mesh['primitives']:
  vertices=accessor(p['attributes']['POSITION']);normals=accessor(p['attributes']['NORMAL'])
  for weight,target in zip((args.atrial,args.ventricular),p.get('targets',[])):
   if weight:vertices+=accessor(target['POSITION'])*weight;normals+=accessor(target['NORMAL'])*weight
  vertices[:,1]-=.19;vertices=vertices@rotation.T;normals=normals@rotation.T
  indices=accessor(p['indices']).reshape(-1,3)
  material=j['materials'][p['material']]
  base=np.array(material['pbrMetallicRoughness'].get('baseColorFactor',[1,1,1,1])[:3])
  tint=accessor(p['attributes']['COLOR_0'])[:,:3] if 'COLOR_0' in p['attributes'] else np.ones((len(vertices),3))
  roughness=material['pbrMetallicRoughness'].get('roughnessFactor',1)
  coat=material.get('extensions',{}).get('KHR_materials_clearcoat',{}).get('clearcoatFactor',0)
  uv=vertices[:,:2]*size/3.4;uv[:,1]*=-1;uv+=size/2
  for ids in indices:
   tri=uv[ids];x0,y0=np.maximum(np.floor(tri.min(0)).astype(int),0);x1,y1=np.minimum(np.ceil(tri.max(0)).astype(int)+1,size)
   if x0>=x1 or y0>=y1:continue
   xx,yy=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5)
   denom=(tri[1,1]-tri[2,1])*(tri[0,0]-tri[2,0])+(tri[2,0]-tri[1,0])*(tri[0,1]-tri[2,1])
   if abs(denom)<1e-8:continue
   w0=((tri[1,1]-tri[2,1])*(xx-tri[2,0])+(tri[2,0]-tri[1,0])*(yy-tri[2,1]))/denom
   w1=((tri[2,1]-tri[0,1])*(xx-tri[2,0])+(tri[0,0]-tri[2,0])*(yy-tri[2,1]))/denom;w2=1-w0-w1
   z=w0*vertices[ids[0],2]+w1*vertices[ids[1],2]+w2*vertices[ids[2],2]
   mask=(w0>=0)&(w1>=0)&(w2>=0)&(z>depth[y0:y1,x0:x1])
   if not mask.any():continue
   bary=(w0[:,:,None],w1[:,:,None],w2[:,:,None])
   nn=sum(w*normals[i] for w,i in zip(bary,ids));nn/=np.maximum(np.linalg.norm(nn,axis=2)[:,:,None],1e-9)
   albedo=base*sum(w*tint[i] for w,i in zip(bary,ids))
   diffuse=.36+.78*np.maximum(0,nn@light)+.22*np.maximum(0,nn@rim)
   nh=np.maximum(0,nn@half)
   # Broad base-layer highlight from the muscle roughness, plus a tighter clearcoat lobe.
   spec=.09*(1-roughness)*nh**(8/max(roughness,.05)**2*.35)+.11*coat*nh**60
   rgb=np.clip(albedo*diffuse[:,:,None]+spec[:,:,None],0,1)
   rgb=np.where(rgb<=.0031308,12.92*rgb,1.055*rgb**(1/2.4)-.055)
   target=colour[y0:y1,x0:x1];target[mask,:3]=(rgb[mask]*255).astype(np.uint8);target[mask,3]=255;depth[y0:y1,x0:x1][mask]=z[mask]
Image.fromarray(colour).resize((640,640),Image.Resampling.LANCZOS).save(args.out,quality=88)
print(args.out,args.out.stat().st_size)
