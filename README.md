# 博士值班室 · PRTSDesk

桌角里的罗德岛值班室。给自己安排一段专注时间，闲下来翻一封信，或者问问上次约好看星星的干员，今晚还去不去。

**macOS 14+ · Apple 芯片 · 中文界面 · 默认离线**

[下载 v1.6.1](https://github.com/Brandon030722/PRTSDesk/releases/tag/v1.6.1)　·　[上手指南](docs/guide.md)　·　[改动记录](CHANGELOG.md)　·　[MITNC-1.0 协议](LICENSE)

![五时段罗德岛博士办公室](docs/home-5-periods.jpg)

## 第一次打开

1. 在发布页下载 arm64 的 ZIP，解压后将「博士值班室」移到应用程序目录。应用驻留在菜单栏，点菱形图标可以找回窗口。
2. 办公室窗景与光影默认跟随系统时间在 **早晨 · 上午 · 下午 · 傍晚 · 夜晚** 五套画面间自动无缝切换，点击左上角时钟胶囊或前往「设置 → 常规」可预览任意时段。
3. 想自由聊天、发图或让干员配图，打开「设置 → 自选接口」填入兼容 OpenAI Chat Completions 的服务地址、模型与密钥（可选填独立的生图模型、生图接口地址与生图密钥），点击「测试连接」验证后保存即可。

应用采用本机临时签名，未经 Apple 公证。macOS 可能阻止打开下载的应用。请核对发布页校验值，或自行从源码构建。

## 聊天、多模态、记忆与关系

| 通讯 | 共同记忆 |
| --- | --- |
| ![交流](docs/mail-789.png) | ![约定后续](docs/plan-finished-789.png) |

- **单人合并对话 & 上下文压缩**　同一干员的历次来信与私聊按时间线合并在单一对话内，支持一键压缩较早上下文并保留本机原文。共 200 位可互动干员，另有 5 份独立档案。
- **多模态读图 & 聊天生图**　支持选图、`⌘V` 粘贴与拖入图片进行视觉对话；配置生图模型后（支持与对话模型分开配置独立接口地址与密钥，均按域名隔离保存于系统钥匙串），聊到拍照或看图时干员会自动扩写详细绘画提示词并直接发图进对话，也可点击聊天栏星标手动画图，兼容 OpenAI `/images/generations`、聚合代理与阿里云 DashScope。
- **极简桌角 & 两类互斥弹窗**　主导航精简为「值班 · 通讯 · 干员 · 手记」四栏；桌角弹窗严格收束为「来信轻提示 / 快回卡」与「走廊来访气泡」两类互斥显示，点击坐桌阿米娅直进私人对话。
- **记忆与好感度**　私聊中的偏好和约定可跨信接续并跳回原话；点联系人名字下的好感条查看当前进度，全员成年平行世界，最多一名恋人，关系变化由用户确认。

## 本机数据与可选服务

计时、工作清单、手记、走廊见闻和预设剧情均可离线使用。存档在 `~/Library/Application Support/PRTSDesk/`，为本机可读文件；聊天图片仅存于本地 `media/` 目录。对话与生图密钥均按域名隔离保存在系统钥匙串。请勿上传存档、聊天、截图中的个人信息或密钥。

自由聊天会将消息、设定、当前对话和相关上下文发给你指定的服务；开启记忆后会附带同一人的记忆。接近所设上下文容量时，自动整理会额外调用接口，可在设置中关闭。手动压缩、自动配图和舰内自动续写也可能计费，后者默认关闭。[了解数据范围与删除](docs/guide.md#数据与删除)

## 从源码构建

需要 Apple 芯片 Mac、含 Swift 和 macOS SDK 的 Xcode 命令行工具、Python 3。仓库已包含图标，常规构建不需要 Node.js。

```sh
git clone https://github.com/Brandon030722/PRTSDesk.git
cd PRTSDesk/Product
./build.sh
open "Build/博士值班室.app"
```

同一时间只运行一个正式版实例。测试请使用独立的验收构建。不要同时启动安装版和本地正式构建。

- `Design/` 和 `Product/Content/` 存放人物索引和同人文本，`python3 prepare.py` 生成运行时目录。
- `Product/Native/` 处理窗口、时间、钥匙串、媒体存储和模型请求。`Product/UI/` 包含本地引擎与 WebKit 界面。
- `Product/Art/`、`Web/` 为本地资源。`python3 Trial/build.py` 在运行 prepare 后可生成离线体验页。

### 测试

在 `Product/` 下运行。页面测试需要 Node.js 和 Playwright Chromium。桌面测试需要已登录的 macOS 图形会话。

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
python3 prepare.py
node QA/onboarding.cjs
./build.sh --qa
node QA/local-service.cjs
```

首次使用回归覆盖两种窗口尺寸，模拟服务使用本机回环地址。更完整的回归入口为 `QA/regression.sh`。

## 开源协议与同人说明

- 本项目原创代码、文档与配置采用 [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE) 协议开源（其中 Section 2 明确排除 Anthropic 及相关方）；第三方素材保留其原有条款。
- 本项目为非官方、非商业同人项目，与原作运营方无隶属关系。人物和世界观相关权利归原权利人。资料参考 [PRTS 玩家 Wiki](https://prts.wiki/) 和 [国服社区数据快照](https://github.com/Kengxxiao/ArknightsGameData/tree/c9e02612fd2129653135c27b6e4409440caf14cf)，索引来源见 [Design/sources.json](Design/sources.json)。界面插画含 AI 辅助创作。对话、关系和情节为同人演绎。请勿将本项目的公开可见性理解为对原作素材的再授权。
