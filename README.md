# ToonStrike · 糖果小镇

桌面浏览器第一人称团队竞技。大厅可旋转查看金发特勤角色。点击左上角昵称可编辑，右上角可调整音量、鼠标灵敏度并查看本次服务进程的单局前十名。设置保存在本机浏览器中。

## 两台电脑开始一局

主机安装 Docker Desktop 并运行 Linux 容器。在项目根目录执行 `docker compose up -d --build`。网页和 WebSocket 共用 8095 端口，后端只在 Compose 网络内监听。执行 `docker compose ps` 检查 game 为 healthy，打开 `http://localhost:8095/health` 可查看连接数、房间数和榜单。

1. 主机打开 `http://localhost:8095`，选择「联机对战 → 创建房间」，把 HUD 上的六位房间码告诉另一位玩家。私人房没有 Bot，第二人进入后开始计时。
2. 另一台电脑连接同一局域网，浏览器打开 `http://主机局域网IPv4:8095`。在 Windows 主机用 `ipconfig` 确认当前以太网或 WLAN 地址。访客 Wi-Fi 隔离和入站访问限制可能阻止连接。
3. 第二位玩家填不同昵称，选择「加入房间」，输入房间码。核对双方出现不同队色、相同时间和比分。沿广场侧路移动并交火，检查对方血量、击杀提示、双方比分、三秒复活。临时掉线时保留当前标签页，服务端检测到断线后保留席位 12 秒。主动返回大厅会释放席位。
4. 五分钟结束后双方应看到一致比分和个人数据。任一玩家点击「再来一局」会让同房玩家一起开始新一局，其他玩家点击「继续游戏」恢复鼠标锁定。私人房不足两人时等待玩家补齐。

快速匹配优先加入开放房，空位由带 BOT 标志的角色补至每队至少三人，真人可替换 Bot。每队最多五人。在线人数按连接计数。单机训练可选 3v3 或三个复活练习靶。每次击倒对手得一分，时间到时高分队获胜，同分为平局。

| 操作 | 按键 |
| --- | --- |
| 移动、冲刺、下蹲、跳跃 | WASD、Shift、按住 Ctrl、空格 |
| 转向、射击、换弹 | 鼠标移动、左键、R |
| 切换 AK47、M416、AWM | 1、2、3 |
| AWM 开镜 | 按住右键 |
| 菜单、释放鼠标 | Esc，单机暂停，联机继续计时 |

## 本地开发

使用 Node.js 24、npm 和支持 WebGL 2、Pointer Lock 的桌面浏览器。项目已带 GLB，无需安装 Blender 即可启动。

```sh
npm ci
npm run server
# 另一个终端
npm run dev
```

打开 `http://127.0.0.1:5173`。Vite 把 `/socket` 代理到 `127.0.0.1:8787`。开发服务器与 Docker 服务分别维护房间，两位玩家须连接同一套服务。`npm run build` 先做 TypeScript 检查再输出 `dist/`。只托管静态目录不提供联机。

## 部署 HTTPS 和 WSS

将匹配域名的证书链和私钥分别放入 `deploy/tls/fullchain.pem`、`deploy/tls/privkey.pem`。不要提交私钥。测试环境可安装 Python 的 cryptography 后执行 `python deploy/certificate.py 192.168.1.15`，地址按主机实际情况填写。脚本生成有效期 30 天的自签名证书，已有文件时退出。浏览器不会默认信任此证书。公开部署请换用受信任证书并配置域名与证书续期。

```sh
docker compose -f compose.yaml -f compose.tls.yaml up -d --build
docker compose -f compose.yaml -f compose.tls.yaml ps
# 停止本项目
docker compose -f compose.yaml -f compose.tls.yaml down
```

默认 `https://主机:8445` 使用同源 WSS，保留 HTTP 8095 方便内网测试。可通过 `.env` 配置 HTTP_PORT 和 HTTPS_PORT。公开使用时只对外开放 HTTPS 入口。当前为单实例内存房间，不支持跨服务实例分房，重启会清空房间和排行榜。没有账号认证，昵称非唯一。未部署到外部公网主机。

## 代码和资产

- `src/` 包含 React、R3F、Drei、Three.js、Zustand、Tailwind、Web Audio、HUD、网络预测与平滑。大厅加载地图、角色和 AK47，其他 GLB 随战斗加载。重复静态物件用 InstancedMesh，其余按顶点色合并。Blender 使用纯色 PBR，浏览器切换为 Toon 材质，无大尺寸外部纹理。
- `shared/motion.ts` 与 `shared/map.json` 定义 Rapier 角色移动和静态碰撞。`shared/match.ts` 定义武器、Bot、伤害、助攻和计分。`server/index.ts` 接受按键与视角，服务端按 60 Hz 模拟，通过 20 Hz 的玩家字段差量与事件同步，断线后重新发送基线。命中使用地图射线与简化角色体积，历史位置回溯上限十个模拟步。客户端不能直接指定伤害或得分。
- `blender/` 含可编辑源工程和生成脚本。`public/assets/` 使用 town、agent、ak47、m416、awm、spark、bolt。旧版 mochi、soda、pop、comet 资源保留。角色蓝红两色共享骨架，七个基础动作由 `rig.py` 生成。重新生成会替换生成物，手工改过的工程应另存。地图按米建模，导出时同时写碰撞布局。

```powershell
# 本机 Blender MCP 扩展提供 9876 TCP 接口时，先查询，再启动独立构建
python blender/bridge.py
python blender/bridge.py --build
# 或直接使用 Blender 5.3.1 后台构建
& 'D:\Program Files\Blender Foundation\Blender 5.3\blender.exe' -b --factory-startup --python-exit-code 1 -P blender/build.py
```

仅重建新人物和三款枪械时，在命令后追加 `-- --models-only`。`cast.py` 生成外形，`rig.py` 绑定分段服装并生成七个基础动作。手臂保持持枪姿态；换弹为躯干示意动作。新模型源文件为 `blender/agent.blend`、`ak47.blend`、`m416.blend`、`awm.blend`，对应同名 GLB 已接入大厅和战斗。角色高约 1.67 米，红蓝队共用几何，命中体积已按新身形调整。AK 连射和移动时散布增大，停火后恢复；M4 的两种散布均低于 AK。AK 爆头造成 120 点伤害，可击杀满甲目标。M416 改为 30 发自动步枪、单发弹道，10 米内任意部位造成 120 点伤害，10 米外固定 80 点伤害（护甲优先吸收）。

模型预览见 [docs/models.jpg](docs/models.jpg)。运行 Blender 脚本 `blender/preview.py` 会重新导入 GLB、检查权重和动作，并把几何报告与各模型预览写入 `.test-artifacts/`；再用系统 Python 运行 `blender/compose_preview.py`（需要 Pillow）生成预览总图。

## 验证

运行自动化联机测试时请使用独立测试服务，避免测试房间进入其他人的快速匹配。浏览器脚本依赖本机 Chrome，双浏览器测试另需 Edge。截图位于 `.test-artifacts/`。

| 命令 | 条件与检查 |
| --- | --- |
| `npm test` | 单机判定、移动碰撞、完整模拟与比分 |
| `npm run smoke` | 开发页 5173，靶场、三种武器、暂停、加速结算和重开 |
| `npm run test:net` | 后端 8787 或 WS_URL，真实协议、断线恢复、5v5 容量 |
| `npm run test:duo` | Chrome 和 Edge 同房，默认开发页，可设置 BASE 指向部署页，测试允许本地自签证书 |
| `npm run test:cross` | Docker 服务 8095 和 node:24-alpine，主机与独立 Linux 容器跑五分钟，可在命令后加 `-- ws://主机地址:8095/socket` |
| `npm run test:perf` | Chrome 1280×720 单机 3v3，采样五秒，输出渲染器与帧率 |

本机测试记录见 [docs/acceptance.md](docs/acceptance.md)。
