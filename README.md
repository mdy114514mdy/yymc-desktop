# OpusMC Windows 单文件版

把 OpusMC 网页版（Minecraft 自研引擎镜像）打成一个 **Windows exe**：双击后只在本机 `127.0.0.1` 起静态文件服务并自动用默认浏览器打开游戏。游戏本体、区块 worker、4849 个音效全部内嵌，不需要安装 Node，也不需要任何外置文件。

> 本地构建：2026-12-24 已重新打包（含回访用户名提交修复）。内嵌最新 mirror（OpusMC 改名、存档兼容、涂蜡铜门图标补全、用户名登录 + PHP 信令 P2P 联机）。这是本地待测构建，未创建 GitHub Release；GitHub 上最新 Release 仍是旧的 v1.0.2。

## 运行

```bat
YYMC.exe                 :: 默认 127.0.0.1:8099，自动开浏览器
YYMC.exe --port=9000     :: 换端口（被占自动 +1）
YYMC.exe --no-open       :: 只起本机静态服务，不开浏览器
```

启动后命令行窗口显示：

```text
  OpusMC 单文件版已启动
  --------------------------------------------
  游戏入口:  http://127.0.0.1:8099/
  运行模式:  本地静态资源（无代理、无反代、无隧道）
  P2P 联机:  PHP 信令 + WebRTC 直连
  内嵌资源:  4854 个文件，148.4 MB
  --------------------------------------------
  关闭此窗口即退出游戏。
```

### 网络口径

- 本进程**只监听 `127.0.0.1`，只返回内嵌静态资源**；已删除旧版 `/rooms/*` HTTP 反代和 `/rooms/p2p` WebSocket 转发。请求 `/rooms/api/live`、`/rooms/p2p`、`/api/public` 都是 404；带 WebSocket Upgrade 请求 `/rooms/p2p` 也只得到 404，不会建隧道。
- 入口页不再自动注入 `rooms=` 参数，不再指向已下线的 `xz.honghemc.cn` / `login.mdy114514mdy.us.ci`。
- 单机完全本地。多人联机由客户端直连自建 PHP 信令 `https://si.mdy114514mdy.us.ci/signal.php` 匹配，再用 WebRTC DataChannel 玩家间直连；PHP 不承载游戏流量，EXE 也不中继任何联机数据。
- 若需调试其他信令地址：打开的游戏 URL 加 `?p2p=https://…/signal.php`。

## 从源码构建

环境（本次实测）：Windows 11 x64、Node.js **v24.20.0**（SEA 与该版本一致）、npm 依赖 `postject`（`npm install` 已装入 `node_modules`）、E 盘约 111 GB 可用。

```bat
cd /d E:\deepseek\_deploy\yymc-desktop
node build.mjs
```

`build.mjs` 收集 `site/`：`index.html`、`favicon.svg`、`game/OpusMC.v6.html`、`game/js/chunk_worker.js`、`game/favicon.ico`、`game/sounds/sfx/**/*.m4a`；过滤旧版/工具/脚本；打成 `dist/pack0..2.bin` + `dist/index.json`（约 438 KB），生成 `sea-prep.blob`，复制 `node.exe` 为 `YYMC.exe`，再用 `postject` 注入 `NODE_SEA_BLOB`。

本次产物实测：

- `YYMC.exe`：**249,526,784 字节（238.0 MB）**，SHA-256 `e1384b11fb5afc44da02f6c9baa82e0204adf1e840f5bcc21814cf3af6d033e0`
- 内嵌 4854 个文件 / 148.4 MB；`sea-prep.blob` 156,018,692 B；`dist/index.json` 448,243 B
- 构建日志会出现 `warning: The signature seems corrupted!`，随后 `Injection done!`，退出码 0；这是给已签名 node.exe 追加数据的正常现象。

## 验证（启动后的 true EXE 实测）

```bat
YYMC.exe --no-open --port=18099
curl -s -o NUL -w "%{http_code} %{size_download}\n" http://127.0.0.1:18099/
curl -s -o NUL -w "%{http_code} %{size_download}\n" http://127.0.0.1:18099/game/OpusMC.v6.html
curl -s -o NUL -w "%{http_code} %{size_download}\n" http://127.0.0.1:18099/game/js/chunk_worker.js
curl -s -o NUL -w "%{http_code}\n" http://127.0.0.1:18099/rooms/p2p
```

实测响应：

| 路径 | 结果 |
|---|---|
| `/`、`/index.html` | 200，8572 B，`<title>OpusMC 横屏版`，SHA-256 `db3940eb…` |
| `/game/OpusMC.v6.html` | 200，50,887,116 B，SHA-256 `e4b6215f…`（与 mirror 同文件一致） |
| `/game/js/chunk_worker.js` | 200，11,093,031 B，SHA-256 `0a5d9384…` |
| Range `bytes=1024` 读游戏本体 | 206，1024 B |
| `/rooms/api/live`、`/rooms/p2p`、`/api/public` | 全部 404，无代理响应 |
| `/rooms/p2p` 带 WebSocket Upgrade | 404 Not Found，无 101 隧道 |

## 已知问题

| 现象 | 说明 / 处理 |
|---|---|
| 构建提示 `Warning: The signature seems corrupted!` | 正常；注入后 node 原签名失效，首次运行可能触发 SmartScreen |
| 重新构建写不进去 | 先关闭正在运行的 `YYMC.exe` |
| 联机严格 NAT 下连不上 | 信令 PHP 默认 STUN-only 无 TURN，直连失败不会偷偷中转 |
| 旧 v1.0.2 回退 | 官方旧包备份在 `E:\deepseek\_deploy\_tmp\backup-before-exe-sync-20261223\YYMC.v1.0.2.official.exe` |
