"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { heartbeatAt } from "../lib/heartbeat";
export type HeartSceneProps={angle:number;playing:boolean;onReady:()=>void;onFailure:()=>void};
export default function HeartScene({angle,playing,onReady,onFailure}:HeartSceneProps){
 const host=useRef<HTMLDivElement>(null);
 const controls=useRef<{rotate:(a:number)=>void;play:(v:boolean)=>void}|null>(null);
 const initial=useRef({angle,playing});
 useEffect(()=>{
  const element=host.current!;
  let renderer:THREE.WebGLRenderer;
  try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});}catch{onFailure();return;}
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1.7,1.7,1.7,-1.7,.1,20);camera.position.z=5;
  const mobile=matchMedia('(max-width: 767px)');
  renderer.setPixelRatio(Math.min(devicePixelRatio,mobile.matches?1.25:1.5));
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.setClearColor(0x000000,0);element.appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xffe8ed,0x263044,1.8));
  const key=new THREE.DirectionalLight(0xffeee7,2.5);key.position.set(-3,4,5);scene.add(key);
  const rim=new THREE.DirectionalLight(0x91b5d1,1.2);rim.position.set(4,1,-2);scene.add(rim);
  const group=new THREE.Group();group.rotation.y=-.13+initial.current.angle;scene.add(group);
  let disposed=false,visible=false,loaded=false,running=initial.current.playing,frame=0,last=0,painted=0,elapsed=0;
  let rotation:{start:number;target:number;elapsed:number}|null=null;
  const meshes:THREE.Mesh[]=[];
  const disposeObject=(object:THREE.Object3D)=>object.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose());}});
  const canRender=()=>loaded&&visible&&!document.hidden&&!disposed;
  function draw(){if(canRender())renderer.render(scene,camera);}
  function stop(){cancelAnimationFrame(frame);frame=0;last=0;painted=0;}
  function schedule(){if(canRender()&&(running||rotation)&&!frame)frame=requestAnimationFrame(tick);}
  function tick(now:number){
   frame=0;if(!canRender()){last=0;return;}
   const delta=last?Math.min((now-last)/1000,.05):0;last=now;if(running)elapsed+=delta;
   if(rotation){rotation.elapsed+=delta;const t=Math.min(1,rotation.elapsed/.2);group.rotation.y=rotation.start+(rotation.target-rotation.start)*(1-Math.pow(1-t,3));if(t===1)rotation=null;}
   if(now-painted>=1000/(mobile.matches?30:60)-.5){
    const values=heartbeatAt(elapsed);
    for(const mesh of meshes){const d=mesh.morphTargetDictionary!,w=mesh.morphTargetInfluences!;w[d.atrial]=values.atrial;w[d.ventricular]=values.ventricular;}
    draw();painted=now;
   }
   schedule();
  }
  const synchronize=()=>{stop();draw();schedule();};
  controls.current={rotate:a=>{rotation={start:group.rotation.y,target:-.13+a,elapsed:0};schedule();},play:value=>{running=value;synchronize();}};
  const resize=new ResizeObserver(()=>{const size=Math.min(element.clientWidth,element.clientHeight);renderer.setSize(size,size);draw();});resize.observe(element);
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;synchronize();});observer.observe(element);
  new GLTFLoader().load('/models/heart-anatomical.glb',gltf=>{
   if(disposed){disposeObject(gltf.scene);return;}
   gltf.scene.position.y=-.19;gltf.scene.traverse(o=>{if(o instanceof THREE.Mesh&&o.morphTargetInfluences)meshes.push(o);});
   group.add(gltf.scene);
   // Parallel shader compilation keeps the first heartbeat frame from blocking input.
   renderer.compileAsync(scene,camera).then(()=>{if(disposed)return;loaded=true;draw();onReady();schedule();},()=>{if(!disposed)onFailure();});
  },undefined,()=>{if(!disposed)onFailure();});
  document.addEventListener('visibilitychange',synchronize);
  const lost=(event:Event)=>{event.preventDefault();stop();onFailure();};renderer.domElement.addEventListener('webglcontextlost',lost);
  return()=>{disposed=true;stop();controls.current=null;resize.disconnect();observer.disconnect();document.removeEventListener('visibilitychange',synchronize);renderer.domElement.removeEventListener('webglcontextlost',lost);disposeObject(group);renderer.dispose();renderer.domElement.remove();};
 },[onReady,onFailure]);
 useEffect(()=>{controls.current?.rotate(angle);},[angle]);
 useEffect(()=>{controls.current?.play(playing);},[playing]);
 return <div ref={host} style={{width:'100%',height:'100%',display:'grid',placeItems:'center'}} aria-hidden="true"/>;
}
