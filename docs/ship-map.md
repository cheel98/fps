# 运输船

大厅「选择地图 → 运输船」现在直接使用网络资源转换后的模型和原始贴图，替换此前程序生成的远洋货轮。保留糖果小镇。支持单机 3v3、靶场、快速匹配、私人房间、重连和再来一局。前后端更新后须重启后端。

来源为 GameBanana 的 **CF Transport Ship** 社区移植版：<https://gamebanana.com/mods/111054>。原作者 SmileGate，移植 Riding crab snails，编译 ElysiumLeoSK。完整来源、授权声明及转换差异见 [SOURCE.md](../public/assets/transport-ship/SOURCE.md)。资源页未提供独立游戏商用许可。

- `public/assets/transport-ship/transport-ship.glb`：约 6.54 MB、22,515 三角面、54 组带贴图材质。
- 同目录六张 JPG：资源内的天空盒。
- `shared/transport-ship.json`：771 个 BSP 凸体碰撞、原地图出生点和小地图轮廓。
- `shared/transport-nav.json`：根据碰撞生成的 Bot 甲板通行网格。
- `src/Ship.ts`：通过 GLTF 加载并保留贴图，资源随项目本地提供。

原地图的主要几何、集装箱、船舱、隧道和贴图保留。小型 Source 静态灯具、时钟、排水管及可破坏玻璃实体未转换；Source 特效水面用普通水面代替，未复现 Source 灯光与动态实体。

重新生成资源（Python 需 numpy、Pillow，系统需可解 RAR 的 tar）：

```powershell
python scripts/import_transport_ship.py
node_modules/.bin/tsx.cmd scripts/build_ship_nav.ts
```

验证：`npm test`、`npm run test:ship`、`npm run smoke`、`npm run build`。联机专项 `npm run test:maps` 使用独立后端（默认 8790，或设置 `WS_URL`）。浏览器验证需要 Chrome，截图位于 `.test-artifacts/ship-*.png`。
