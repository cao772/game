# 摇晃的甲板

用同一段 Three.js 货船场景比较 Jolt 和 Rapier。这个目录自带依赖清单、场景、构建和本机服务。玩家页面无需载入物理引擎或更改响应头。

## 打开

在此目录使用 Node.js 22 或更高版本。

```sh
npm ci
npm run build
npm start
```

打开终端给出的本机网址。macOS 上构建后也可双击 `启动多线程.command`。按 Control+C 结束本机服务。直接打开 [dist/index.html](dist/index.html) 可以离线查看已嵌入的记录，或重跑 Jolt 和 Rapier 的两个标准版。

- 选 128、512、2048 或 4096 箱，点「跑这一档」只跑所选数量和引擎。「全量双轮」覆盖所有可用引擎和四档数量，反向复测第二遍。
- 采样时保持前台。停止或切换到后台时，当前未完成的组会被放弃。
- 表格上方可筛选数量。浅绿色条仅在同档内比较。点击「导出 JSON」保留逐帧耗时。带基准的页面可以点「查看基准」切回原始记录。
- 多线程构建使用 SharedArrayBuffer。本机服务仅绑定 127.0.0.1，提供页面和线程模块，在这两个资源上启用 COOP 与 COEP。普通网页和文件模式不会尝试启动 MT。

## 复现四组

```sh
npm run build
npm run measure
```

采集器使用临时、独立的无头 Chrome 进程，macOS 默认使用标准安装路径，其他路径可设 `CHROME_PATH`。生成的文件位于 `runs/`。可用 `npm run build -- --report=runs/文件名.json` 将所选原始记录嵌回调校页。无参数构建得到空白调校页，不会删除原始记录。原始数据包含本机运行环境，仅供本地使用。

## 怎样理解数据

- 各组复用同一随机种子、货箱姿态、五个静态碰撞体、重力曲线、固定镜头和 960 × 540 绘制缓冲。海浪用甲板坐标系内的等效重力近似。所有箱子保持唤醒，摩擦系数 0.30，恢复系数 0.08，密度 1，无阻尼。不同引擎保留默认求解迭代数。接触轨迹和实际工作量会不同。
- 同一份 Jolt MT 模块分别将额外工作线程上限设为 0 和 3，硬件并行度仍可限制实际使用数量。用这两组比较并行收益。标准单线程版和 MT 版的构建参数有差异。
- 每次动画帧回调推进一次 1/60 秒，不补帧。预热 90 帧后记录 180 帧。预热末和采样末检查活动数量、姿态有限性与货箱中心边界。每组重建物理世界。物理与渲染共用一个时钟，分段记录步进、姿态回读、组装实例矩阵与绘制提交。主线程耗时以整段实测为准，包含等待时间。帧间隔取相邻回调开始时刻之差。
- 表格把同档同引擎的原始样本合并后取最近秩分位数。P95 是至少 95% 样本不超过的耗时。16.67 ms 是每秒 60 帧的单帧预算。另计帧间隔超过 20 ms 的次数，减少刷新节奏轻微波动的干扰。
- 本场景只评估刚体堆叠与渲染提交。没有测 GPU 完成、脚本资源首次下载、峰值内存、关节、角色控制、移动设备或游戏全场景。任务量小时优先观察帧间隔和实际交互需求。

## 资料和许可

[Jolt Physics](https://github.com/jrouwe/JoltPhysics) · [JoltPhysics.js 构建说明](https://github.com/jrouwe/JoltPhysics.js) · [Rapier JavaScript](https://rapier.rs/docs/user_guides/javascript/getting_started_js/) · [跨源隔离](https://developer.mozilla.org/en-US/docs/Web/API/Window/crossOriginIsolated)

依赖版本由 package-lock.json 固定。构建时把 Jolt、Rapier、Three.js 的许可随页面一同打包。

