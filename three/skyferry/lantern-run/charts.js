export const radius = .27;
export const wells = [
  {x:-3.5, z:-6.15, r:1.38, color:0xffb34e, name:'渡棚'},
  {x: 3.5, z:-6.15, r:1.38, color:0x54fbe3, name:'夜校'}
];
const routes = [
  {
    name:'一船萤火', goal:8, count:32, split:false, current:0, target:24,
    pillars:[[0,-2.3,.85],[-3.85,.2,.49],[3.85,.2,.49]],
  },{
    name:'乱流分色', goal:12, count:44, split:true, current:1.7, target:38,
    pillars:[[-2.5,-3.1,.61],[2.5,-3.1,.61],[0,-.95,.78],[-4.2,1.05,.65],[4.2,1.05,.65],[-1.85,1.62,.48],[1.85,1.62,.48]],
  },{
    name:'鲸过回澜', goal:18, count:64, split:true, current:3.25, target:55,
    pillars:[[0,-4.5,.58],[-4.66,-2.54,.49],[4.66,-2.54,.49],[-2,-2.05,.65],[2,-2.05,.65],
      [0,.05,.75],[-3.72,.31,.68],[3.72,.31,.68],[-1.67,1.98,.45],[1.67,1.98,.45]],
  }
];
export const charts = routes.map((r,index)=>({
  ...r,index,sinks:wells,posts:r.pillars.map(([x,z,r])=>({x,z,r}))
}));
export function launchPoints(level) {
  return Array.from({length:level.count},(_,i)=>{
    const row=Math.floor(i/10), col=i%10, length=Math.min(level.count-row*10,10);
    return {
      x:(col-(length-1)*.5)*.99+Math.sin(i*17)*.07,
      z:3.07+row*.685+Math.sin(i*2.6)*.048, y:radius+.04,
      kind:level.split ? (i+row*2)%2 : 2
    };
  });
}
export const tideAt=(level,t)=>level.current * (.77*Math.sin(t*1.56)+.23*Math.sin(t*3.31));
export const seconds = n => n < 60 ? n.toFixed(1)+' 秒' : Math.floor(n/60)+' 分 '+Math.floor(n%60)+' 秒';

