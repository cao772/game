# 倒潮与灯谱

这是 v2.2 玩家端独立出来的 Three.js 与 Jolt 技术模块。页面、剧情、历史作品和打包产物保留在原工程。依赖为 three 0.187.0 与 jolt-physics 1.1.2，使用浏览器、WebGL 2 和 ES 模块打包器。

## 接入

从宿主引入 Jolt 的单线程 wasm-compat 构建。也可让宿主在 /three/jolt-1.1.2.js 发布同版本浏览器模块，或将其字节用 base64 内嵌到 cargo-wasm 节点，再调用 jolt.js 的 loadJolt。发布时附带相应开源许可。移动倾斜必须由用户点击后选择开启。

```js
import initJolt from 'jolt-physics/wasm-compat'
import { charts } from './charts.js'
import { crossing } from './motion.js'
import { createStage } from './stage.js'
import { makeLights } from './lights.js'

const Jolt = await initJolt()
const level = charts[0]
const stage = createStage({ level, low: false })
const sim = crossing(Jolt, level, (type, side, x, z) => {
  if (type === 'catch') effects.burst(side, x, z)
})
const effects = makeLights(stage.deck, sim, level, false)
// 输入 x 向右，y 向上。按住 rewind 回退最近四秒，再松开接管。
sim.update(1 / 60, { x: 0, y: 1, brake: false, rewind: false })
```

每次绘制前按 sim.state 的 angleX、angleZ 更新甲板旋转，把两井计数除以 level.goal 作为 ratios 传给 stage.update。effects.update(time, dt, pixelsPerMetre) 更新实例与粒子。切换航程时按 effects、sim、stage 顺序释放资源。

- motion 按 60 Hz 记录位置、四元数、线速度和角速度，循环保存 240 个快照。回退时同步在场珠子、积分和连击。计时继续，求解器内部接触缓存不在快照内。
- 最终接住的珠子用一个四位整数记录左右岸与量化间隔。每两颗生成一道空中风门，首音控制主偏向，次音参与高度和距离。飞行时单独跟踪进度。
- lock 校验行囊内的小型进度对象。倾斜传感器原始值、物理快照、账号和浏览路径不写入记录。
- 正式部署验证覆盖发布资源的字节和模块类型，未运行玩法或手机手感验收。
