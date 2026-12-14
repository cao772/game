// One deterministic score for the 3-D instruments, the light choreography
// and a stereo PCM keepsake. Only numbers enter the synthesizer.
const tau=2*Math.PI;
const pitches=[[0,4,7],[7,9,12],[4,7,14]];
export const bar=2.88;
export const songLength=bar*6;
export function toneEvents({melody,pulse,key,lead}){
  const out=[];
  for(let phrase=0;phrase<6;phrase++){
    const at=phrase*bar;
    out.push([at,4,phrase===3?key+7:key,.22,0,bar+.38]);
    if(phrase===0||phrase===4)out.push([at,5,key+12,.21,.15,bar*1.2]);
    for(const [ms,hand] of pulse){
      out.push([at+ms/1000,3,key+12+hand*5,.14,hand ? .36:-.36,.26]);
    }
    for(let i=0;i<3;i++){
      const channel=(lead+i)%3;
      if(phrase<i||(phrase===5&&i>0))continue;
      const notes=melody[channel];
      for(let k=0;k<notes.length;k++){
        const t=at+k*.72+i*.119;
        const note=notes[phrase===3?2-k:k];
        const pitch=key+24+pitches[channel][note]+(phrase===4&&i===0?12:0);
        out.push([t,channel,pitch,i===0 ? .19:.115,.48*(channel-1),channel===1 ? .75:1.13]);
      }
      if(phrase>=2&&phrase!==5)out.push([at+2.16+i*.094,channel,key+24+pitches[channel][1],.089,i*.24-.24,.97]);
    }
  }
  return out.sort((a,b)=>a[0]-b[0]);
}

export function renderSamples(events,duration,sampleRate=32000){
  const length=Math.ceil(duration*sampleRate);
  const left=new Float32Array(length),right=new Float32Array(length);
  for(const [at,voice,midi,amp,pan,life] of events){
    const f=440*2**((midi-69)/12),omega=tau*f;
    const begin=Math.round(at*sampleRate),end=Math.min(length,begin+Math.round(life*sampleRate));
    const l=amp*Math.sqrt(.5-pan*.5),r=amp*Math.sqrt(.5+pan*.5);
    for(let i=begin;i<end;i++){
      const t=(i-begin)/sampleRate,phase=t*omega,u=t/life;
      let wave,env;
      if(voice===0){
        wave=Math.sin(phase)+.26*Math.sin(phase*2.018)+.11*Math.sin(phase*3.936);
        env=Math.min(1,t*154)*Math.exp(-4.35*u);
      }else if(voice===1){
        const vibrato=.047*Math.sin(tau*t*4.8);
        wave=Math.sin(phase+vibrato)+.22*Math.sin(2*phase+vibrato);
        env=Math.sin(Math.PI*u)**.78*(1-.42*u);
      }else if(voice===2){
        wave=.85*Math.sin(phase)+.43*Math.sin(2*phase)+.18*Math.sin(3*phase)*Math.exp(-t*18);
        env=Math.min(t*230,1)*Math.exp(-3.4*u);
      }else if(voice===3){
        wave=Math.sin(phase*1.98+1.9*Math.sin(phase*2.31)*Math.exp(-t*58));
        env=Math.min(t*290,1)*Math.exp(-6*u);
      }else if(voice===4){
        wave=Math.sin(phase)+.29*Math.sin(phase*2.003);
        env=Math.sin(Math.PI*u)**.68;
      }else{
        const bend=phase*(.87+.43*u-.36*u*u)+.15*Math.sin(12*t);
        wave=Math.sin(bend)+.21*Math.sin(2*bend)+.085*Math.sin(3*bend);
        env=Math.sin(Math.PI*u)**1.7;
      }
      const v=wave*env*Math.min(1,(life-t)*80);
      left[i]+=v*l;right[i]+=v*r;
    }
  }
  const a=Math.floor(sampleRate*.271),b=Math.floor(sampleRate*.414);
  for(let i=0;i<length;i++){
    if(i>=a)left[i]+=right[i-a]*.213;
    if(i>=b)right[i]+=left[i-b]*.191;
    const tail=Math.min(1,(length-i)/(.16*sampleRate));
    left[i]=Math.tanh(1.43*left[i])*tail;right[i]=Math.tanh(1.43*right[i])*tail;
  }
  return {left,right,sampleRate};
}
export function asWave({left,right,sampleRate}){
  const bytes=left.length*4,buffer=new ArrayBuffer(44+bytes),v=new DataView(buffer);
  const mark=(i,text)=>{for(let k=0;k<text.length;k++)v.setUint8(i+k,text.charCodeAt(k));};
  const u16=(i,n)=>v.setUint16(i,n,true),u32=(i,n)=>v.setUint32(i,n,true);
  mark(0,'RIFF');u32(4,36+bytes);mark(8,'WAVE');mark(12,'fmt ');u32(16,16);
  u16(20,1);u16(22,2);u32(24,sampleRate);u32(28,sampleRate*4);u16(32,4);u16(34,16);
  mark(36,'data');u32(40,bytes);
  for(let i=0;i<left.length;i++){
    v.setInt16(44+i*4,Math.round(32767*left[i]),true);
    v.setInt16(46+i*4,Math.round(32767*right[i]),true);
  }
  return new Blob([buffer],{type:'audio/wav'});
}
export function keyStrike(key,voice,note){
  return renderSamples([[0,voice,key+24+pitches[voice][note],.3,.34*(voice-1),1.02]],1.5,24000);
}
