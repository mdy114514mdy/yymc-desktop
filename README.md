# OpusMC Windows 单文件版

把 OpusMC 网页版（Minecraft 自研引擎镜像）打成一个 **Windows exe**：双击后只在本机 `127.0.0.1` 起静态文件服务并自动用默认浏览器打开游戏。游戏本体、区块 worker、4849 个音效全部内嵌，不需要安装 Node，也不需要任何外置文件。

> **v1.1.3 已发布（2026-12-27）**：内嵌 mirror `de37757`。多世界云存档（一个存档码下多世界：向导/面板列表、选中下载、单世界上传、删除单个云端世界），以及删除整个存档码（账号页原「删除账号」按钮替换为「删除存档码」，二次确认后清空云端全部世界与本机登录态，不删本机世界）。
>
> 下载：[YYMC.exe](https://github.com/mdy114514mdy/yymc-desktop/releases/download/v1.1.3/YYMC.exe) · [Release 页面](https://github.com/mdy114514mdy/yymc-desktop/releases/tag/v1.1.3)。旧版 v1.0.0–v1.1.2 保留在 Releases。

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
- 单机完全本地。多人联机由客户端使用自建 PHP 信令匹配（当前 `https://si.mdy114514mdy.us.ci/signal.php`，经 Cloudflare 代理回源），再用 WebRTC DataChannel 玩家间直连；PHP 不承载游戏流量，EXE 也不中继任何联机数据。
- **信令地址动态读取**：每次启动/刷新页面，游戏会带时间戳重新请求 `https://mdy114514mdy.us.ci/yymc-mirror/serverip.txt`（`cache: no-store`），取第一个非空、非 `#` 开头的有效行作为信令地址；以后换主机只改这个文本并推送 Pages，不用重打包游戏或 EXE。一次页面会话只读一次，后续请求复用结果；读取失败时先回退上次成功地址（`localStorage 'opusmc-p2p-last'`），再回退到内置默认地址。
- 显式调试覆盖优先于 `serverip.txt`：打开的游戏 URL 加 `?p2p=https://…/signal.php`、设置 `window.OPUSMC_P2P_SERVER` 或 `localStorage['opusmc-p2p-server']`。传了覆盖地址时不会请求 `serverip.txt`。
- Cloudflare 免费线路从大陆直连时新建连接偶发超时：客户端对 `hello/lobby` 自动重试最多 6 次（单次 6 秒超时），`poll` 最多 3 次；`send` 不自动重发。登录页底部会显示当前解析到的信令地址、来源（serverip.txt / 调试指定 / 回退地址）或读取错误。

## 从源码构建

环境（本次实测）：Windows 11 x64、Node.js **v26.15.0**（SEA 与该版本一致；build.mjs 已改为直接用当前 Node 调 postject cli.js，避免 PATH 里其他版本 OOM）、npm 依赖 `postject`（`npm install` 已装入 `node_modules`）、E 盘约 111 GB 可用。

```bat
cd /d E:\deepseek\_deploy\yymc-desktop
node build.mjs
```

`build.mjs` 收集 `site/`：`index.html`、`favicon.svg`、`game/OpusMC.v6.html`、`game/js/chunk_worker.js`、`game/favicon.ico`、`game/sounds/sfx/**/*.m4a`；过滤旧版/工具/脚本；打成 `dist/pack0..2.bin` + `dist/index.json`（约 438 KB），生成 `sea-prep.blob`，复制 `node.exe` 为 `YYMC.exe`，再用 `postject` 注入 `NODE_SEA_BLOB`。

本次产物实测：

- `YYMC.exe`：**256,154,112 字节（244.3 MiB）**，SHA-256 `0085fac7170914e24b365d7bb97ae7fd64f0700a4979ca60e9c6e76f531a3193`
- 内嵌 4854 个文件 / 148.4 MB；`sea-prep.blob` 156,083,556 B；`dist/index.json` 448,243 B；`dist/pack0..2.bin` 62,861,384 / 62,907,707 / 29,861,030 B
- 内嵌 `site/game/OpusMC.v6.html`：**50,951,979 字节**，SHA-256 `fe76bb2dbd7e697556bf6000cae7fbd3204452c801802882f2e1875237909cca`（与 mirror `de37757` 逐字节一致）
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
| `/game/OpusMC.v6.html` | 200，50,951,979 B，SHA-256 `fe76bb2d…`（与 mirror 同文件一致） |
| `/game/js/chunk_worker.js` | 200，11,093,031 B，SHA-256 `0a5d9384…` |
| Range `bytes=1024` 读游戏本体 | 206，1024 B |
| `/rooms/api/live`、`/rooms/p2p`、`/api/public` | 全部 404，无代理响应 |
| `/rooms/p2p` 带 WebSocket Upgrade | 404 Not Found，无 101 隧道 |

### 动态信令地址实测（2026-12-24，true EXE 页面 + 无头 Chrome 159）

| 项 | 结果 |
|---|---|
| 首次启动 | 页面加载后自动请求 `serverip.txt?_=1798114696295`，HTTP/2 **200**，`text/plain`，约 **2.51 秒**；解析为 `https://si.mdy114514mdy.us.ci/signal.php` 并写入 `opusmc-p2p-last` |
| 真实 `new P2PSignalSocket()` | 经 Cloudflare 拿到 `hello` HTTP/2 **200** JSON（`sid/auth/poll_ms=350`）；首次连接前两次新建连接各等 6 秒超时，第 3 次成功，`onopen` 总耗时 **15,778 ms**；随后正常发出 `poll` |
| 刷新页面 | 带新的 `_=` 时间戳再次请求指针，第二个时间戳 `1798114717806` 仍 200 且 `fromDiskCache=false`，两次时间戳不同 |
| `?p2p=http://127.0.0.1:8091/signal.php` 覆盖 | 页面不再请求 `serverip.txt`（新增请求数 0），直接连本地 PHP 成功，`opusmc-p2p-last` 保持原值 |
| 指针被阻断且无缓存 | 回退内置默认地址（仍是当前 CF 信令），重试后 `onopen` 成功；耗时可达数十秒，错误信息含 `serverip.txt 读取失败` |
| 指针被阻断但有上次地址 | 回退 `opusmc-p2p-last` 指向的本地 PHP，`onopen` 40 ms |
| 合成指针内容（UTF-8 BOM + `#` 注释 + 空行 + `http://127.0.0.1:8091/` + 第二行干扰） | 取第一有效行并自动补 `/signal.php`，`onopen` 8 ms；第二行被忽略 |
| URL 规范化单测 | 11/11 通过（无协议补 https、裸主机补 /signal.php、保留端口与路径、拒绝 ftp/javascript/空地址） |
| 控制台/脚本 | `node --check` 通过；游戏 126 段脚本 `failures=0`；页面 `consoleErrors=[]`、`exceptions=[]` |

## 已知问题

| 现象 | 说明 / 处理 |
|---|---|
| 构建提示 `Warning: The signature seems corrupted!` | 正常；注入后 node 原签名失效，首次运行可能触发 SmartScreen |
| 重新构建写不进去 | 先关闭正在运行的 `YYMC.exe` |
| 首次联机/打开大厅较慢或提示重试 | Cloudflare 免费节点从大陆直连的新建连接可能丢包/卡住；客户端会自动重试 `hello/lobby`（最多 6 次 × 6 秒）。实测网络：8 次新建 curl 到 CF IP 约 6–7 次返回 200，但单次新建耗时 0.85–3.9 秒，个别连接超时；复用已建连接后连续 10 次 POST 多为 0.25–1.05 秒。直连质量不佳时可继续走 VPN，或把 `serverip.txt` 换成更稳的免费主机/节点 |
| 联机严格 NAT 下连不上 | 信令 PHP 默认 STUN-only 无 TURN，直连失败不会偷偷中转 |
| 旧 v1.0.2 回退 | 官方旧包备份在 `E:\deepseek\_deploy\_tmp\backup-before-exe-sync-20261223\YYMC.v1.0.2.official.exe` |
