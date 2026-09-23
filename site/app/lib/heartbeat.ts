/** Illustrative timing, not a measured waveform or patient signal. */
export const HEART_BPM = 72;
export const HEART_PERIOD = 60 / HEART_BPM;
const ease = (v: number) => v*v*(3-2*v);
function pulse(p:number,start:number,peak:number,end:number){
 if(p<=start||p>=end)return 0;
 return p<peak?ease((p-start)/(peak-start)):1-ease((p-peak)/(end-peak));
}
export function heartbeatAt(seconds:number){
 const phase=((seconds%HEART_PERIOD)+HEART_PERIOD)%HEART_PERIOD/HEART_PERIOD;
 return {atrial:pulse(phase,0,.12,.29),ventricular:pulse(phase,.16,.39,.84)};
}
