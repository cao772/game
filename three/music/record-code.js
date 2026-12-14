// A versioned fragment, entirely numeric. Fixed-size fields prevent arbitrary
// JSON from entering the player. The checksum only detects copying errors.
function stamp(payload){
  let v=0x9e37;
  for(let i=0;i<payload.length;i++)v=((v*53)^payload.charCodeAt(i))&65535;
  return v.toString(16).padStart(4,'0');
}
export function packScore({lead,key,parts,pulse}){
  const events=pulse.map(([time,side])=>(time*2+side).toString(36).padStart(3,'0'));
  const payload='1'+lead+(key-35)+parts.map(v=>v.toString(36)).join('')+events.join('');
  return payload+stamp(payload);
}
export function unpackScore(token){
  if(typeof token!=='string'||token.length<13||token.length>106||
      (token.length-10)%3||!/^1[0-2][0-9][0-9a-q]{3}[a-z0-9]+$/.test(token))return null;
  const payload=token.slice(0,-4);
  if(stamp(payload)!==token.slice(-4))return null;
  const parts=payload.slice(3,6).split('').map(n=>parseInt(n,36)),pulse=[];
  let previous=-45;
  for(let i=6;i<payload.length;i+=3){
    const value=parseInt(payload.slice(i,i+3),36),time=Math.floor(value/2);
    if(time>2879||time-previous<45)return null;
    pulse.push([time,value%2]);previous=time;
  }
  return {lead:Number(payload[1]),key:35+Number(payload[2]),parts,pulse};
}
