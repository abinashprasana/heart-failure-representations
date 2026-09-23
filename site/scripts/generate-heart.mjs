// Original illustrative exterior. All coordinates are authored here, in metres-like
// drawing units; this is not a segmented patient scan or a physiological simulation.
import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const output = fileURLToPath(new URL('../public/models/', import.meta.url));
await mkdir(output,{recursive:true});
// GLTFExporter only needs these two FileReader operations in this texture-free build.
globalThis.FileReader = class {
  readAsArrayBuffer(blob){blob.arrayBuffer().then(value=>{this.result=value;this.onloadend?.();});}
  readAsDataURL(blob){blob.arrayBuffer().then(value=>{this.result=`data:${blob.type};base64,${Buffer.from(value).toString('base64')}`;this.onloadend?.();});}
};
const scene = new T.Scene();
// Ventricular colour is baked into vertex colours (tissue tone, fibre striation, groove
// fat), so that material stays white and adds only a thin moist clearcoat.
const tissue = {muscle:new T.Color('#a94358'),apex:new T.Color('#8f3149'),base:new T.Color('#b85468'),fat:new T.Color('#d9b77a')};
const materials = {
  muscle: new T.MeshPhysicalMaterial({color:'#ffffff',roughness:.42,metalness:0,clearcoat:.3,clearcoatRoughness:.5,vertexColors:true}),
  atrium: new T.MeshPhysicalMaterial({color:'#a94c60',roughness:.46,metalness:0,clearcoat:.25,clearcoatRoughness:.55,vertexColors:true}),
  artery: new T.MeshStandardMaterial({color:'#bd6970',roughness:.45,metalness:0,vertexColors:true}),
  vein: new T.MeshStandardMaterial({color:'#607e9d',roughness:.5,metalness:0,vertexColors:true}),
  coronary: new T.MeshStandardMaterial({color:'#d58c81',roughness:.5,metalness:0,vertexColors:true}),
  coronaryVein: new T.MeshStandardMaterial({color:'#70556c',roughness:.5,metalness:0,vertexColors:true}),
  lumen: new T.MeshStandardMaterial({color:'#351c2b',roughness:1,side:T.DoubleSide,vertexColors:true}),
};
const smooth = (a,b,x)=>T.MathUtils.smoothstep(x,a,b);
// A shared spatial deformation keeps coronary branches attached to their muscle.
function deform(x,y,z,phase,region){
  if(region==='fixed')return [x,y,z];
  if(phase==='atrial'){
    const w=region==='atrium'?1:region==='vessel'?.2:0;
    return [x*(1-.035*w),.38+(y-.38)*(1-.045*w),z*(1-.035*w)];
  }
  const w=(1-smooth(.15,.72,y))*(region==='atrium'?.18:1);
  const cx=.12, angle=.048*w, dx=(x-cx)*(1-.065*w), dz=z*(1-.06*w);
  return [cx+dx*Math.cos(angle)+dz*Math.sin(angle),y+(.35-y)*.045*w,dz*Math.cos(angle)-dx*Math.sin(angle)];
}
function add(name,geometry,material,region='ventricle',colours=null){
  geometry.deleteAttribute('uv');
  const p=geometry.attributes.position;
  if(!colours){
    colours=[];
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const shade=.93+.05*Math.sin(x*9+y*6)*Math.sin(z*11+y*4)+.025*Math.sin(x*23+z*17);
      colours.push(shade,shade,shade);
    }
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  geometry.computeVertexNormals();
  // Anchored branches never move; identity morph copies would only add bytes.
  if(region==='fixed'){const mesh=new T.Mesh(geometry,materials[material]);mesh.name=name;scene.add(mesh);return mesh;}
  geometry.morphAttributes.position=[];geometry.morphAttributes.normal=[];
  for(const phase of ['atrial','ventricular']){
    const values=[];
    for(let i=0;i<p.count;i++) values.push(...deform(p.getX(i),p.getY(i),p.getZ(i),phase,region));
    const positions=new T.Float32BufferAttribute(values,3); positions.name=phase;
    geometry.morphAttributes.position.push(positions);
    const temp=new T.BufferGeometry();temp.setIndex(geometry.index);temp.setAttribute('position',positions);temp.computeVertexNormals();
    geometry.morphAttributes.normal.push(temp.attributes.normal.clone());temp.dispose();
  }
  const mesh=new T.Mesh(geometry,materials[material]);mesh.name=name;scene.add(mesh);return mesh;
}
// Profile from the tapered left-ventricular apex to the broad base. The front
// interventricular groove is sculpted into the same continuous shell.
const rings=56,segments=96,positions=[],shellColours=[],indices=[];
function body(t,theta){
  const y=-1.24+t*1.85;
  const width=.82*Math.pow(Math.sin(Math.PI*t),.72)*(1-.12*t);
  const depth=.46*Math.pow(Math.sin(Math.PI*t),.65);
  const cx=.4*Math.pow(1-t,2)-.13*t;
  const grooveTheta=1.22+.30*t;
  const groove=.032*Math.exp(-Math.pow((theta-grooveTheta)/.10,2))*Math.sin(Math.PI*t);
  return [cx+width*Math.cos(theta),y,(depth-groove)*Math.sin(theta)];
}
// Coronary paths in shell coordinates [t, theta]. They drive both the surface vessels
// and the epicardial fat along the grooves, so the two always line up.
const coronaryPaths=[
  {name:'Anterior interventricular artery',samples:[[.88,1.45],[.73,1.40],[.56,1.35],[.38,1.3],[.2,1.26],[.055,1.23]],radius:.018,fat:.52},
  {name:'Great cardiac vein',samples:[[.84,1.56],[.67,1.51],[.48,1.46],[.28,1.42],[.1,1.35]],radius:.018,material:'coronaryVein',fat:.38},
  {name:'Diagonal branch 1',samples:[[.66,1.38],[.61,1.08],[.5,.86],[.36,.67]],radius:.013,fat:.14},
  {name:'Diagonal branch 2',samples:[[.46,1.32],[.4,1.02],[.28,.81],[.18,.72]],radius:.01,fat:.1},
  {name:'Right coronary artery',samples:[[.87,1.65],[.81,2.0],[.74,2.38],[.64,2.72]],radius:.021,fat:.52},
  {name:'Marginal artery',samples:[[.76,2.28],[.6,2.34],[.42,2.30],[.22,2.15]],radius:.014,fat:.16},
  {name:'Coronary branch',samples:[[.63,2.3],[.57,1.99],[.47,1.80]],radius:.01,fat:.1},
];
function fatAt(t,theta){
  let fat=.42*smooth(.88,.99,t); // atrioventricular groove at the base
  for(const {samples,fat:weight} of coronaryPaths)for(let i=0;i<samples.length-1;i++){
    const [t0,a0]=samples[i],[t1,a1]=samples[i+1];
    const dx=(t1-t0)*1.85,dy=(a1-a0)*.7,px=(t-t0)*1.85,py=(theta-a0)*.7;
    const u=Math.max(0,Math.min(1,(px*dx+py*dy)/(dx*dx+dy*dy))),d=Math.hypot(px-u*dx,py-u*dy);
    fat=Math.max(fat,weight*Math.exp(-((d/.07)**2)));
  }
  return fat;
}
function tissueColour(t,theta){
  const c=tissue.apex.clone().lerp(tissue.muscle,smooth(0,.45,t)).lerp(tissue.base,.55*smooth(.55,1,t));
  // Faint oblique striation along the direction of ventricular twist, plus broad mottling.
  const shade=1+.045*Math.sin(theta*9+t*10)+.035*Math.sin(theta*3.1-t*5.3)*Math.sin(t*7.7+1.3);
  return c.lerp(tissue.fat,fatAt(t,theta)).multiplyScalar(shade);
}
for(let i=0;i<=rings;i++)for(let k=0;k<=segments;k++){
  const t=i/rings,theta=k/segments*Math.PI*2,c=tissueColour(t,theta);
  positions.push(...body(t,theta));shellColours.push(c.r,c.g,c.b);
}
for(let i=0;i<rings;i++)for(let k=0;k<segments;k++){let a=i*(segments+1)+k,b=a+segments+1;indices.push(a,b,a+1,b,b+1,a+1);}
const shell=new T.BufferGeometry();shell.setAttribute('position',new T.Float32BufferAttribute(positions,3));shell.setIndex(indices);add('Ventricular exterior',shell,'muscle','ventricle',shellColours);
function lobe(name,center,scale,rotation=0){const g=new T.SphereGeometry(1,28,18);g.scale(...scale);g.rotateZ(rotation);g.translate(...center);return add(name,g,'atrium','atrium');}
lobe('Right atrium',[-.57,.35,-.04],[.32,.42,.31],-.18);
lobe('Left atrium',[.34,.48,-.17],[.32,.28,.27],.2);
lobe('Right auricle',[-.37,.52,.3],[.28,.15,.18],-.3);
lobe('Left auricle',[.47,.43,.24],[.26,.17,.19],.35);
function tube(name,points,radius,material,region='vessel',open=false){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  const g=new T.TubeGeometry(curve,Math.max(12,points.length*7),radius,12,false);
  add(name,g,material,region);
  if(open){
    const tip=curve.getPoint(1),normal=curve.getTangent(1),quaternion=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),normal);
    const rim=new T.TorusGeometry(radius*.86,radius*.14,6,16);rim.applyQuaternion(quaternion);rim.translate(tip.x,tip.y,tip.z);add(name+' lip',rim,material,region);
    const inside=new T.CircleGeometry(radius*.73,18);inside.applyQuaternion(quaternion);inside.translate(tip.x-normal.x*.024,tip.y-normal.y*.024,tip.z-normal.z*.024);add(name+' opening',inside,'lumen',region);
  }
}
// Aortic arch and the three branches; the pulmonary trunk crosses in front.
tube('Aortic arch',[[-.12,.34,-.02],[-.21,.8,-.03],[-.12,1.17,-.08],[.17,1.28,-.13],[.43,1.06,-.24],[.47,.64,-.32]],.17,'artery');
tube('Brachiocephalic trunk',[[-.16,.99,-.07],[-.32,1.31,-.06],[-.39,1.53,-.02]],.079,'artery','fixed',true);
tube('Left common carotid',[[.03,1.21,-.12],[.015,1.48,-.11],[.015,1.62,-.05]],.061,'artery','fixed',true);
tube('Left subclavian',[[.25,1.2,-.16],[.35,1.41,-.14],[.49,1.51,-.12]],.069,'artery','fixed',true);
tube('Pulmonary trunk',[[.05,.2,.24],[.02,.58,.30],[.13,.85,.27],[.42,.91,.14],[.69,.86,.06]],.145,'vein','vessel',true);
tube('Right pulmonary artery',[[.12,.83,.10],[-.19,.85,-.17],[-.56,.84,-.23],[-.79,.75,-.21]],.10,'vein','vessel',true);
tube('Superior vena cava',[[-.59,.22,-.09],[-.65,.63,-.1],[-.63,1.12,-.12]],.125,'vein','vessel',true);
tube('Inferior vena cava',[[-.57,.15,-.19],[-.69,-.15,-.22],[-.7,-.37,-.26]],.12,'vein','vessel',true);
tube('Left pulmonary veins',[[.28,.47,-.23],[.61,.55,-.24],[.84,.58,-.16]],.075,'artery','vessel',true);
// Surface vessels sit on points sampled from the shell, lifted along its outward normal
// so lateral branches stay half-embedded instead of sinking into the muscle.
function surface(t,theta,lift){
  const e=1e-3,at=(u,a)=>new T.Vector3(...body(u,a));
  const dt=at(Math.min(1,t+e),theta).sub(at(Math.max(0,t-e),theta)),da=at(t,theta+e).sub(at(t,theta-e));
  return at(t,theta).addScaledVector(dt.cross(da).normalize(),lift).toArray();
}
for(const {name,samples,radius,material='coronary'} of coronaryPaths)tube(name,samples.map(([t,a])=>surface(t,a,radius*.55)),radius,material,'ventricle');
scene.userData={illustration:true,cycleBpm:72,references:['Visual anatomy: Blausen Medical, "Blausen 0451 Heart Anterior", CC BY 3.0','Motion sequence: NHLBI, "How the Heart Beats"']};
const binary=await new GLTFExporter().parseAsync(scene,{binary:true,onlyVisible:true});
await writeFile(output+'heart-anatomical.glb',Buffer.from(binary));
console.log(`Exported ${scene.children.length} anatomical parts, ${binary.byteLength} bytes`);
