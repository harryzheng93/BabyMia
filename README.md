# BabyMia 家庭育儿工作台

BabyMia 是一个面向家庭共同照护的手机优先育儿工作台。它把每天的喂养、睡眠、尿布、活动、成长健康、亲子互动和家庭影像集中在同一个时间轴中，让不同照护者随时知道宝宝刚刚发生了什么、当前正在做什么，以及接下来需要关注什么。

项目支持网页和 Android App，数据保存在自己的设备或 NAS 中，可通过 Docker 自托管运行。

## 包含什么功能

### 日常照护记录

- **瓶喂**：记录母乳、配方奶等类型与毫升数，汇总当天总奶量。
- **亲喂**：一个事件内分别记录左侧和右侧时长，支持开始、暂停、切换、继续和结束保存。
- **睡眠、玩耍、外出**：支持实时计时，首页入口直接显示当前活动和已持续时间。
- **尿布**：记录嘘嘘、便便和尿量，并统计当天次数与全天尿量。
- **补剂**：快速记录维生素、药物或其他补充剂。
- **时间轴**：按时间查看记录，支持修改、撤销、继续和结束进行中的活动。

### 今日状态与家庭交接

- 首页展示当日瓶喂、亲喂、睡眠和尿布统计。
- 显示上次喂养、上次醒来以及当前进行中的计时。
- 多位照护者共享同一份数据，记录保留创建人和修改人。
- 支持用户确认后生成 AI 交接摘要；发送前可以预览脱敏内容，AI 功能默认关闭。

### 成长与健康

- 记录体重、身长和头围，形成成长档案。
- 使用 WHO 0–730 日儿童生长标准，在性别和实际日龄适用时显示参考百分位。
- 记录疫苗预约、实际接种、品牌批号和接种后观察。
- 记录辅食尝试、质地、摄入量和反应观察，不自动作出过敏诊断。

### 陪伴与亲子互动

陪伴首页提供“一起玩、读故事、看视频、收藏夹”四个入口。当前设备会记住上次的故事段落或视频进度；首页的“继续上次”可直接恢复。AI 交接摘要位于概览页。

- 按宝宝月龄提供运动、感官、沟通和亲子互动建议，并标注练习能力、步骤和安全提醒。
- 内置中英逐段双语故事，支持浏览器朗读和共读提示。
- 可以新增、编辑、删除、导入和导出自己的故事。
- 可以收藏合法的外部育儿资源，并直接播放 NAS 中的 SSS MP4 视频。

### 家庭相册

- 支持批量上传普通照片和 MP4 视频，并为同一批内容添加一段共同描述。
- 相册按日期和上传批次组织，可查看原图，并在同批媒体之间左右切换。
- Android App 支持从 vivo MediaStore 读取 Live Photo 的 JPG 与 MP4 原件，上传后可动态预览和下载原件。
- 文件保存在 NAS 数据目录，SQLite 只保存索引、描述、批次和校验信息。

### 数据与部署

- 使用 SQLite 持久化记录，自动保留最近 7 份数据库快照。
- 支持 JSON 导出与恢复；恢复前会先保存当前数据库快照。
- 支持 Node.js 直接运行以及 Docker / NAS 部署，默认使用国内镜像代理。
- 提供固定签名的 Android Release APK 在线构建，并由 NAS 自动缓存最新版本；App 启动时检查更新并在用户确认后下载。
- 家庭口令使用 scrypt 加盐散列，并包含会话保护、写入幂等和编辑版本冲突检测。

## 本机运行

需要 Node.js 22.23.1 或更高版本；交付镜像固定使用 `node:22.23.1-bookworm-slim`：

```powershell
npm start
```

打开 <http://127.0.0.1:8185>。数据写入 `data/babymia.sqlite`，备份快照写入 `data/backups/` 并保留最近 7 份。更换端口可用 `$env:PORT=8285; npm start`，更换数据目录可用 `$env:DATA_DIR='D:\baby-data'; npm start`。Docker 部署仍显式使用容器端口 8095。

## SSS MP4 视频

“陪伴 → 看视频”中的 SSS 视频库直接播放 NAS 上的 MP4 文件。默认目录是 DATA_DIR/videos，本机运行时把文件放入 data/videos/，打开“陪伴 → 看视频”点击“刷新”即可。文件只通过网页按 Range 分段读取，不复制进 SQLite，也不需要 Emby；播放器支持拖动进度、全屏，并支持顺序播放、单曲循环和播完停止三种模式；当前设备会记住播放模式。

Docker / NAS 使用现有 ./data:/app/data 映射时，把 MP4 放入 NAS 数据目录的 videos/ 子目录。若希望把媒体单独放在另一个 NAS 共享目录，可设置 VIDEO_DIR=/app/videos，并增加 ./videos:/app/videos 映射。页面只列出目录顶层的 .mp4 文件；建议使用手机兼容性较好的 H.264 视频与 AAC 音频。视频文件不进入 JSON / SQLite 备份，NAS 需要另外备份媒体目录。

相册页的“Live Photo 兼容性检测”已默认隐藏，检测接口仍保留用于排查兼容性。普通浏览器选择动态照片后，页面会显示浏览器实际交出的文件数量、类型，以及是否检测到 Android Motion Photo 的 XMP 标记和内嵌视频。检测文件只进入服务进程内存，不写入磁盘；一次最多 6 个文件，单个不超过 128 MB。

`android-app/` 是统一的 BabyMia Android 应用：界面仍使用当前网页，原生层通过 MediaStore 找到 vivo Live Photo 的原始 JPG + MP4，携带当前登录会话上传。服务端再次核对双方 28 位 Live Photo ID 和 `vivoMediaExtInfo`，然后将原件保存到 `DATA_DIR/live-photos/`。相册页可以按住预览动态画面并分别下载未经转码的 JPG、MP4。媒体文件不进入 JSON 备份，应随整个 `DATA_DIR` 一起备份。构建和安装方法见 `android-app/README.md`。

Android 工作流成功后会创建 `android-v版本号` GitHub Release。服务端启动时及每 6 小时检查一次最新 Release，把 APK 缓存到 `DATA_DIR/app-updates/`；Android App 每次冷启动检查一次，发现更高 `versionCode` 后先显示版本提示，用户点击“立即更新”才开始下载。下载完成后由 Android 系统显示安装确认，不能静默安装。首次启用自更新需手动安装 3.11，此后固定签名版本可直接覆盖升级。

## Docker / NAS

`docker-compose.yml` 默认通过 DaoCloud 国内代理拉取 Node 22 基础镜像，直接执行：

```bash
docker compose build
docker compose up -d
```

### 日常更新：覆盖文件后重启

仓库提供 `docker-compose.override.yml`，把项目根目录只读挂载到 `/app/source`，并从该工作目录执行 `node server.mjs`。`/app` 保持可写以创建挂载点；主配置里的 `/app/data` 仍是独立可写挂载，原有视频目录、端口和私有环境变量保持原值。程序、`public`、`reference` 直接读取 NAS 文件，不再依赖镜像里的旧副本。代码挂载和 `/app/data`、`/app/videos` 是同级路径，避免只读父目录阻止 Docker 创建视频挂载点。项目目录必须保留完整程序文件；本项目目前没有第三方 Node 运行依赖。

已有 NAS 部署：保留 NAS 的 `docker-compose.yml`，复制此覆盖文件到同一目录。在项目目录首次执行以下命令，将新挂载应用到容器；复用现有镜像，不构建、不拉取：

```bash
cd /share/Container/BabyMia
docker compose -f docker-compose.yml -f docker-compose.override.yml up -d --no-build --pull never --force-recreate babymia
```

首次启用后，日常更新只需复制新代码和资源，再重启：

```bash
docker compose restart babymia
# 或在 NAS 的容器管理页面重启 babymia
```

图片、CSS 和客户端 JS 文件通常刷新网页或重新打开 App 即可；后端 JS 和启动时读取的参考资料需要重启。只有 Node/基础镜像、系统依赖或 Dockerfile 变化时才需重新构建；未来增加第三方 Node 运行依赖时还需一并规划依赖目录的部署。修改端口、环境变量或挂载需要重新执行 up 命令创建容器，restart 不会应用 Compose 配置变化。

若 Container Station 只导入主配置，请一并导入覆盖配置或在 SSH 中执行上面的显式双文件命令。常规 Compose CLI 可自动发现默认覆盖文件；部署前可以运行 `docker compose -f docker-compose.yml -f docker-compose.override.yml config` 核对合并结果（其中可能含私有环境变量，不要公开粘贴）。不执行带 `-v` 的 down，不删除数据目录。

本地验证包括 Compose 配置解析与合并检查；NAS 上的容器启用和真实运行需要部署后单独确认。参考：[Docker Compose 配置合并](https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/)、[Bind mounts](https://docs.docker.com/engine/storage/bind-mounts/)。

如需临时切回 Docker Hub，可在构建前设置 `NODE_IMAGE=node:22.23.1-bookworm-slim`。在有 Docker 的机器构建并导出镜像：

```powershell
docker build -t babymia:3.11.0 .
docker save babymia:3.11.0 -o babymia-3.11.0.tar
```

在 NAS Container Station 导入 `babymia-3.11.0.tar`，创建 `/app/data` 到 NAS 数据目录的持久化映射，并将 Compose 中的 `build` 配置替换为 `image: babymia:3.11.0` 后启动。映射 8095 端口后访问 NAS 地址。`reference/who-growth.json` 会随镜像复制到运行目录。外网访问请放在 HTTPS 或安全组网之后；当前服务适合家庭内网。

AI 摘要默认关闭。需要时在服务器环境变量配置兼容 Chat Completions 的 `AI_ENDPOINT`、`AI_API_KEY` 和 `AI_MODEL`；endpoint 只接受 HTTPS，HTTP 仅允许本机 mock。密钥只在服务端使用，页面只显示 endpoint 主机和模型。每次摘要都先由家庭成员选择范围和类型并预览，点击“手动生成”后才发送同一份脱敏快照；不自动外发、不发送姓名、署名、备注或成长/疫苗/辅食记录。未配置、超时或返回错误时显示明确状态，不伪造摘要。

## 数据与安全

口令使用 scrypt 加盐散列，登录会话为 HttpOnly、SameSite Cookie；写入接口检查同源来源并限制口令尝试。所有写入带请求标识，重复提交会返回原结果，复用同一标识提交不同内容会拒绝。编辑带版本号，发现其他设备已改动时提示刷新。进行中的计时写入 SQLite，可由另一位照护者结束；汇总按 Asia/Shanghai 自然日计算，跨午夜时长按日期拆分。

设置页支持验证旧口令后修改家庭访问口令，修改后会注销全部设备会话，家庭成员需用新口令重新登录。

设置页可以导出 JSON 备份。导出格式版本为 4，恢复兼容 v1–v4；第四版包含故事库，第三版起包含家庭共享收藏。恢复 v1–v3 时保留现有故事库，v4 则按备份完整恢复故事（包括空库）。旧版缺少收藏时按空列表恢复。恢复前先生成当前 SQLite 快照，快照成功后才覆盖，旧版备份没有健康记录时不会虚构数据。备份不包含口令和会话。NAS 数据卷仍需另做异机备份。

## 自检

自检会在临时目录启动真实 HTTP 服务，覆盖首次设置并发、登录、CRUD、幂等冲突、版本冲突、跨用户结束、跨日汇总、备份恢复、错误输入、静态路径 traversal，以及 vivo JPG+MP4 上传校验、列表、视频 Range 播放和原件下载：

```powershell
npm run check
```

第二版自检还覆盖三类健康记录、未来疫苗预约与未来已接种拒绝、出生日期和性别缺失、参考范围外日龄、食物反应时间、v1/v2 备份往返。第三版自检增加收藏 CRUD/重复链接/版本冲突、v3 导出恢复、AI 预览脱敏、空类型拒绝和本地 mock endpoint 的成功与并发幂等；不会连接真实供应商。健康记录不计入日常奶量、睡眠等汇总，也不生成个体接种日程或自动喂养建议。推送、离线写入队列和 PWA 安装能力仍不在范围内。

## 月龄活动与双语共读

“陪伴 → 一起玩”按档案出生日期匹配 0–2、3–5、6–8、9–11、12–17、18–23 个月六个阶段，共 24 项活动。每项说明练习能力、开始条件、步骤、观察与安全注意；可浏览其他阶段并返回当前月龄。早产宝宝需与儿保医生确认矫正月龄；内容不用于发育达标评分，24 个月及以上明确提示超出当前内容范围。

两篇原创双语故事各含八段，支持选篇、逐段中英对照、朗读与共读提示。活动依据链接随阶段显示，内容集中在 public/companion-content.js，已加入服务器静态资源列表；升级时需重启 Node 服务后加载新资源。

## 更新故事

在“陪伴 → 读故事 → 管理故事”中选择“新增故事”，填写标题，按段配对中文和英文；可添加、删除、上移或下移段落。选择已有故事后使用“编辑本篇”“删除本篇”或“导出本篇”。编辑冲突会保留草稿并提示刷新，避免覆盖其他设备的修改。

批量添加时展开“从 JSON 文件导入故事”，先下载模板，填写后选取文件、检查待导入标题，再点“确认导入”。只追加，不覆盖；完全相同的故事会拒绝重复导入。每批 1–20 篇，文件不超过 4 MB，每篇 1–50 段，故事库最多 100 篇。

```json
{"format":"babymia-stories","version":1,"stories":[{"title":"故事标题","subtitle":"可选简介","segments":[{"zh":"第一段中文。","en":"The first paragraph.","prompt":"可选共读提示"}]}]}
```

故事实际存于 DATA_DIR 下的 babymia.sqlite，并纳入设置页的完整备份。reference/starter-stories.json 仅首次初始化两篇原有故事；之后升级不会覆盖修改，也不会重新添加已删除的故事。public/companion-content.js 仅保存月龄活动内容。

更新程序后需要重启 Node 服务；采用代码挂载的 Docker 部署直接读取 NAS 上的 story-store.mjs 和 reference/starter-stories.json，覆盖后重启即可。仍采用镜像内 COPY 部署时才需要重建镜像。数据卷路径保持原值。

陪伴导航浏览器检查：安装 Playwright 后运行 `node qa/companion-navigation.cjs`。可通过 `PLAYWRIGHT_MODULE` 指定已有 Playwright 包路径，通过 `BROWSER_PATH` 指定浏览器。检查使用临时数据目录，覆盖分类导航、故事新增编辑与进度恢复、227 首视频选集与自动切歌，以及 320–1280 像素布局；媒体播放使用模拟，实际解码与 Android 全屏需真机确认。

## 辅食日历

健康 → 辅食支持“日历 / 记录流”切换。默认月历会在每个日期格内直接显示当天食物名称色块，点击色块查看时间、摄入量、质地、观察和备注，并编辑同一条记录。每格先展示前三次，更多记录通过“+N条”展开当天详情；点击日期也可查看全天按时间排列的记录。食材筛选同时作用于两种视图。

辅食日历和表单统一按北京时间显示；记录仍保存 UTC 时间戳，无需迁移数据。色块高度仅用于排版，不代表实际进食时长，也不表示排敏通过。日历检查：node qa/food-calendar-model.cjs；浏览器检查：node qa/food-calendar.cjs（与陪伴导航检查使用相同 Playwright 配置）。

辅食月历采用 iOS 日历式的年月标题、细分隔线和红色今天标记；食物名称保留在柔和颜色块中，高对比度模式使用系统颜色与清晰边框。

## 当前网页界面

服务端 3.11.0 合入主目录 public 的暖色界面更新：六个页面分别配色，提供日间、夜灯和跟随系统主题；支持照护者快速切换、历史类型筛选、跨页活动计时条，以及健康记录弹窗。保留视频单曲循环、秒级续播和精简选集。

当前页面结构的浏览器验证入口为 node qa/ui-refresh.cjs，沿用上述 PLAYWRIGHT_MODULE / BROWSER_PATH 配置。它覆盖六个导航入口、主题与署名切换、一键计时、辅食月历与表单、视频循环和续播，以及 320 / 390 / 1280 像素宽度。旧 companion-navigation 和 food-calendar 浏览器脚本对应 3.10 版组件结构，不作为本次整页重排后的页面验收入口。

### 相册大文件上传

普通照片和 MP4 通过 8 MiB 分片上传，单个文件最大 2 GiB（界面显示 2 GB），每批最多 6 项。服务端流式落盘并保存断点；中断后点“继续上传”，或在同一浏览器中于 7 天内重新选择同一文件。上传完成并校验后才加入相册。Android WebView 的普通相册入口同样适用；原生 Live Photo 配对接口仍保留原有 250 MiB 请求限制。

临时文件位于 FAMILY_MEDIA_DIR/.uploads，默认 DATA_DIR/family-media/.uploads；启动时和每小时清理 7 天未活动的上传。合并保存期间需有约两倍单个文件大小的可用空间。浏览器清理本地存储后无法自动找回旧断点。若使用反向代理，请允许至少 8 MiB 的请求体（建议 16 MiB），并给最终校验保存请求留足时间（建议 10 分钟）。本机服务可直接上传，不依赖 HTTPS。

上传验收：`npm run check` 包含流式续传单元检查及接口兼容性自检；`node qa/media-upload.cjs`（需 Playwright 和 Chromium）检查浏览器断网重试、服务/页面重启续传、批次归组与文件完整性。2 GiB 边界用元数据校验测试，尚未进行真实 2 GiB 视频或 Android 真机上传验收。
