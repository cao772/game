// Sensor data is local to the current voyage. No permission request on load.
export function createTilt(){
  const Orientation=window.DeviceOrientationEvent;
  const supported=!!(window.isSecureContext&&Orientation);
  const rotation=window.screen?.orientation;
  const angle=()=>rotation?.angle??window.orientation??0;
  const rad=Math.PI/180;
  const signal={x:0,y:0};
  let active=false,requesting=false,session=0,waiting=null,timeout;
  let heading=0,settleUntil=0,last=0,neutral=null,current=null;
  let filteredX=0,filteredY=0;

  function centre(sample){
    neutral=sample;
    filteredX=filteredY=signal.x=signal.y=0;
  }
  function reset(){
    heading=angle();
    settleUntil=performance.now()+320;
    last=0;
    current=null;
    centre(null);
  }
  function reply(message){
    const finish=waiting;
    waiting=null;
    finish?.(message);
  }
  function stop(){
    session++;
    active=requesting=false;
    clearTimeout(timeout);
    window.removeEventListener('deviceorientation',receive);
    window.removeEventListener('orientationchange',reset);
    rotation?.removeEventListener?.('change',reset);
    window.removeEventListener('pagehide',stop);
    reset();
    reply('已关闭倾斜，可拖动操船');
  }
  function watchdog(){
    if(!active)return;
    const left=last?3000-(performance.now()-last):settleUntil?settleUntil+2200-performance.now():0;
    if(left>0){timeout=setTimeout(watchdog,left);return;}
    reply('没收到倾斜信号，请拖动操船');
    stop();
  }
  function receive({beta,gamma}){
    if(!active||!Number.isFinite(beta)||!Number.isFinite(gamma))return;
    if(heading!==angle())reset();
    const now=performance.now();
    if(now<settleUntil)return;

    // Gravity in the phone's natural axes, then in the visible screen axes.
    // Comparing pitch angles keeps fore/aft responsive even when held upright.
    const b=beta*rad,g=gamma*rad,h=heading*rad;
    const x=Math.cos(b)*Math.sin(g),y=-Math.sin(b),depth=Math.cos(b)*Math.cos(g);
    const across=x*Math.cos(h)-y*Math.sin(h),along=x*Math.sin(h)+y*Math.cos(h);
    if(Math.abs(across)>.98){centre(null);current=null;return;}
    current={roll:Math.asin(across),pitch:Math.atan2(along,depth)};
    const elapsed=now-last;
    last=now;
    if(!neutral||elapsed>500){
      centre(current);
      reply('倾斜已开，以当前握姿为准，轻轻倾斜操船');
      return;
    }
    const delta=current.pitch-neutral.pitch;
    const blend=1-Math.exp(-elapsed/73);
    filteredX+=(current.roll-neutral.roll-filteredX)*blend;
    filteredY+=(Math.atan2(Math.sin(delta),Math.cos(delta))-filteredY)*blend;
    const length=Math.hypot(filteredX,filteredY);
    // Circular dead zone, full stick at 21 degrees.
    const gain=length>2.5*rad?Math.min(1,(length/rad-2.5)/18.5)/length:0;
    signal.x=filteredX*gain;
    signal.y=filteredY*gain;
  }
  function calibrate(){
    if(!active)return '请先开启倾斜操船';
    if(!current||performance.now()-last>500){
      centre(null);
      return '请稳住手机，收到信号后自动归零';
    }
    centre(current);
    return '已按当前握姿归零';
  }
  async function toggle(){
    if(active||requesting){stop();return '已关闭倾斜，可拖动操船';}
    if(!supported)return window.isSecureContext?'此设备不支持倾斜，请拖动操船':'倾斜需要安全连接，请拖动操船';
    const id=++session;
    try{
      // Must run directly in the click handler, before any await or timer.
      if(typeof Orientation.requestPermission==='function'){
        requesting=true;
        const permission=await Orientation.requestPermission();
        if(id!==session)return '已取消倾斜操船';
        requesting=false;
        if(permission!=='granted')return '未获感应权限，请拖动操船';
      }
      if(id!==session||document.hidden)return '已取消倾斜操船';
      reset();
      settleUntil=0;
      active=true;
      window.addEventListener('deviceorientation',receive);
      window.addEventListener('orientationchange',reset);
      rotation?.addEventListener?.('change',reset);
      window.addEventListener('pagehide',stop);
      timeout=setTimeout(watchdog,2500);
      return new Promise(resolve=>{waiting=resolve;});
    }catch{
      if(id===session)stop();
      return '无法开启倾斜，请拖动操船';
    }
  }
  function read(){
    if(heading!==angle())reset();
    if(performance.now()-last>500)centre(null);
    return signal;
  }
  return {supported,get on(){return active&&!waiting;},toggle,calibrate,stop,read};
}
