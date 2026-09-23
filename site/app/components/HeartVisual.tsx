"use client";
import { useState, useEffect, useCallback, useRef, type ComponentType } from "react";
import type { HeartSceneProps } from "./HeartScene";
import styles from "./HeartVisual.module.css";
export default function HeartVisual(){
 const [Scene,setScene]=useState<ComponentType<HeartSceneProps>|null>(null);
 const [status,setStatus]=useState<'static'|'loading'|'ready'|'failed'>('static');
 const [reduce,setReduce]=useState(true),[playing,setPlaying]=useState(true),[angle,setAngle]=useState(0);
 const host=useRef<HTMLElement>(null),request=useRef(0),loaded=useRef(false);
 const ready=useCallback(()=>setStatus('ready'),[]);
 const failed=useCallback(()=>{request.current++;loaded.current=false;setStatus('failed');setScene(null);},[]);
 const load=useCallback(async()=>{
  if(loaded.current)return;loaded.current=true;const token=++request.current;setStatus('loading');
  try{const module=await import('./HeartScene');if(token===request.current)setScene(()=>module.default);}catch{if(token===request.current)failed();}
 },[failed]);
 useEffect(()=>{const p=matchMedia('(prefers-reduced-motion: reduce)');const change=()=>setReduce(p.matches);change();p.addEventListener('change',change);return()=>{request.current++;p.removeEventListener('change',change);};},[]);
 useEffect(()=>{
  if(reduce)return;
  // The poster covers start-up; the scene waits for page load and an idle slot so
  // WebGL set-up never competes with hydration.
  const whenIdle=window.requestIdleCallback??((cb:()=>void)=>setTimeout(cb,0) as unknown as number),cancelIdle=window.cancelIdleCallback??clearTimeout;
  let timer:ReturnType<typeof setTimeout>|undefined,idle=0,visible=false,settled=document.readyState==='complete';
  const start=()=>{if(!visible||!settled)return;clearTimeout(timer);timer=setTimeout(()=>{idle=whenIdle(()=>{void load();},{timeout:2000});},1500);};
  const onLoad=()=>{settled=true;start();};
  if(!settled)addEventListener('load',onLoad,{once:true});
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)start();else{clearTimeout(timer);cancelIdle(idle);}});
  if(host.current)observer.observe(host.current);
  return()=>{clearTimeout(timer);cancelIdle(idle);removeEventListener('load',onLoad);observer.disconnect();};
 },[reduce,load]);
 useEffect(()=>{if(status!=='loading')return;const timer=setTimeout(failed,20000);return()=>clearTimeout(timer);},[status,failed]);
 return <figure className={styles.figure} ref={host}>
  <div className={styles.stage}>
   <svg viewBox="0 0 600 600" className={styles.paths} aria-hidden="true"><g fill="none" stroke="currentColor"><ellipse cx="300" cy="300" rx="190" ry="255"/><path d="M95 300H160M445 300H510M445 300Q470 300 470 140H510M445 300Q470 300 470 460H510"/></g></svg>
   <div className={styles.history}><span>Patient history</span>{['Admission 1','Admission 2','Admission 3'].map(t=><div key={t}><b>{t}</b><i aria-hidden="true">▥ ━ ━</i></div>)}</div>
   <div className={styles.organ}>
    {/* Static-export poster remains mounted for reduced motion and failures. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src="/models/heart-poster.webp" fetchPriority="high" width="640" height="640" alt="Illustrative anatomical heart with a tapered apex, aortic arch, pulmonary trunk and coronary vessels" style={{opacity:status==='ready'&&!reduce?0:1}}/>
    {Scene&&!reduce&&<div className={styles.canvas} style={{opacity:status==='ready'?1:0}}><Scene angle={angle} playing={playing} onReady={ready} onFailure={failed}/></div>}
   </div>
   <div className={styles.outputs}>{['Aggregated','Sequential','Similarity graph'].map((t,i)=><a href="#representations" key={t}><span>0{i+1}</span>{t}</a>)}</div>
  </div>
  <div className={styles.controls}>
   {!reduce&&status!=='failed'&&<button onClick={()=>setPlaying(p=>!p)}>{playing?'Pause heartbeat':'Play heartbeat'}</button>}
   {!reduce&&status==='ready'&&<><button onClick={()=>setAngle(a=>a-.3)} aria-label="Rotate heart left">←</button><button onClick={()=>setAngle(a=>a+.3)} aria-label="Rotate heart right">→</button><button onClick={()=>setAngle(0)}>Reset heart</button></>}
   {!reduce&&status==='failed'&&<button onClick={load}>Retry 3D heart</button>}
  </div>
  <figcaption className={styles.caption}>Illustrative heartbeat · 72 bpm<span aria-live="polite">{reduce?'Still illustration / reduced motion':status==='failed'?'3D unavailable. The static heart remains visible.':status==='loading'?'Loading animated heart':!playing?'Heartbeat paused':'Anatomical illustration, not a patient measurement'}</span></figcaption>
 </figure>;
}
