# 博士值班室 · PRTSDesk

桌角里的罗德岛值班室。给自己安排一段专注时间，闲下来翻一封信，或者问问上次约好看星星的干员，今晚还去不去。

**macOS 14+ · Apple 芯片 · 中文界面 · 默认离线**

[下载 v1.5.2](https://github.com/Brandon030722/PRTSDesk/releases/tag/v1.5.2)　·　[上手指南](docs/guide.md)　·　[改动记录](CHANGELOG.md)

![值班台](docs/home-1032.png)

## 第一次打开

1. 在发布页下载 arm64 的 ZIP，解压后将「博士值班室」移到应用程序目录。应用驻留在菜单栏，点菱形图标可以找回窗口。
2. 想先试一遍，点右上角「教程 → 试一遍」。练习不调用接口，不改存档。也可以直接设定时间、开始值班，在通讯里用预设选项回信。
3. 想自己打字，打开「干员」，选中一位联系人，点「发消息」。可先写草稿，再连接自己的兼容接口。保存后回到原对话，按回车发送。

应用采用本机临时签名，未经 Apple 公证。macOS 可能阻止打开下载的应用。请核对发布页校验值，或自行从源码构建。

## 聊天、记忆和关系

| 通讯 | 共同记忆 |
| --- | --- |
| ![交流](docs/mail-789.png) | ![约定后续](docs/plan-finished-789.png) |

- **聊天**　每封信分别保留草稿。搜索代号、正文或草稿时，如果当前对话不在搜索结果中，输入框会收起。共 200 位可互动干员，另有 5 份独立档案。
- **记忆**　私聊中的偏好和约定可以跨信接续。新记录能回到对应的聊天轮次。已完成的约定仍可查看。记忆由模型或本地规则整理，有时会漏记或理解错误。
- **好感度**　点联系人名字下的好感条，查看当前进度。可以先拒绝、再考虑或确认关系。全员成年平行世界，最多一名恋人，关系变化由用户确认。

## 本机数据与可选服务

计时、工作清单、手记和预设剧情可以离线使用。存档在 `~/Library/Application Support/PRTSDesk/`，为本机可读文件。密钥单独保存在系统钥匙串。请勿上传存档、聊天、截图中的个人信息或密钥。

自由聊天会将消息、设定、当前对话和相关上下文发给你指定的服务。开启记忆后会附带同一人的记忆。接近所设上下文容量时，自动整理会额外调用接口。可在设置中关闭。手动补整理和舰内自动续写也可能计费，后者默认关闭。[了解数据范围与删除](docs/guide.md#数据与删除)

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
- `Product/Native/` 处理窗口、时间、钥匙串和模型请求。`Product/UI/` 包含本地引擎与 WebKit 界面。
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

## 同人说明

非官方、非商业同人项目，与原作运营方无隶属关系。人物和世界观相关权利归原权利人。资料参考 [PRTS 玩家 Wiki](https://prts.wiki/) 和 [国服社区数据快照](https://github.com/Kengxxiao/ArknightsGameData/tree/c9e02612fd2129653135c27b6e4409440caf14cf)，索引来源见 [Design/sources.json](Design/sources.json)。界面插画含 AI 辅助创作。对话、关系和情节为同人演绎。请勿将本项目的公开可见性理解为对原作素材的再授权。
