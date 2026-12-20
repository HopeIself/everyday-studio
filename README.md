# Everyday Studio

12 款可独立运行的中文小应用。每款都有单独的网页目录和 Android 应用 ID。十款 APK 不申请联网权限，只有活动雷达和科研论文雷达可联网。

| 应用 | 启动参数 | 可以做什么 |
| --- | --- | --- |
| [安静时刻](quiet/) | `quiet` | 三组文字引导、定时独处、手记和本机合成的雨声与溪流声。请保持前台运行。 |
| [四季学园](garden/) | `garden` | 四年级上册的语文、数学、英语与运动闯关，含错题复习、寻宝和本机进度。 |
| [穿过下一个洞层](shaft/) | `shaft` | 竖屏侧视下潜游戏，保留关卡、碰撞、操作指南、存档及可编辑模型生成代码。 |
| [科研论文雷达](papers/) | `papers` | 按关键词、DOI 或 arXiv ID 检索，收藏主题，阅读本地或在线 PDF。可自选模型生成中文简介。 |
| [知行练习室](practice/) | `practice` | 六条训练路径、19 节练习。支持自定义背景、生成课程指令和导入课程。 |
| [机器人实践罗盘](compass/) | `compass` | 机器人训练案例、情境问答和复盘。可手动选取 Markdown 笔记辅助匹配。 |
| [片刻](studio/) | `studio` | 从灵感、脚本到镜头计划和复盘。作品存入 IndexedDB，可用备份文件在设备间合并。 |
| [松一会儿](relax/) | `relax` | 合数花园、扫雷、数独、短篇阅读和收藏。前台计时可选 5、10、20 或 30 分钟。 |
| [活动雷达](events/) | `events` | 按地区和兴趣筛选，手工录入或导入活动，标记报名状态并导出日历提醒。 |
| [提示词工坊](prompts/) | `prompts` | 六节循序练习，含案例对比、初稿检查、修改复盘和本机资料库。 |
| [语途英语](english/) | `english` | 16 个起步短语、自建词库、间隔复习、四组口语任务和可选的本机英语朗读。 |
| [Codex 并行开发教程](parallel/) | `parallel` | 七个课程单元、31 个步骤、21 道题，附独立报价练习项目。应用不执行终端命令。 |

## 在电脑上运行

在仓库根目录使用 Python 3.10 或更高版本。以语途英语为例，运行下面的命令，用现代 Chromium 浏览器打开终端显示的本机地址。

```sh
python serve.py english
```

把 `english` 换成表中其他参数即可切换。每款应用默认分配独立端口，只提供对应的 `web/` 目录。使用 Ctrl+C 停止服务。保留相同的浏览器、主机名和端口才能读取此前的本地数据。请勿直接双击 HTML 文件，模块导入和本机存储需要正常的网页来源。

**论文雷达需要先安装 PDF.js**。以下命令从 npm 官方注册表下载固定的 `pdfjs-dist 6.5.438`，校验 SHA-512 并复制运行所需文件、字体及许可到忽略目录。构建全套 Android 应用时也要先做这一步。

```sh
python papers/setup.py
python serve.py papers
```

## 构建 Android

准备 JDK 17、Gradle 8.9、Android SDK Platform 35、Build Tools 35.0.0，配置 `JAVA_HOME` 与 `ANDROID_HOME`。首次构建需要下载 Gradle 插件和依赖。最低 Android 9，建议使用更新后的 Android System WebView。

```sh
gradle :quiet:assembleDebug
python papers/setup.py
gradle assembleDebug lintDebug
```

第一条只构建安静时刻。完整构建的调试包位于各模块的 `build/outputs/apk/debug/`。调试包供本地测试，正式分发请自行签名并保管密钥。Android 共用 [WebView 代码](android/java/org/everydaystudio/shell/MainActivity.java)，网页和资源随各自的 APK 安装。导入使用系统文件选择器，导出时须选择目标文件，Android 单次导出上限 24 MB。

## 存储和网络

- 首次使用不需要账号。阅读记录、作品、练习、手记、日历和自选文件摘录保存在当前浏览器或应用的数据区。清空站点数据或卸载可能导致丢失。可导出的文件未加密，分享前请检查内容。删除罗盘笔记摘录不会清除既有问答中的引用。
- 练习室的训练背景可编辑。复制课程生成指令时，默认不附带背景。提示词工坊不调用外部模型。语途英语只选本机英语语音，找不到时请直接阅读例句。词库导入接受 UTF-8 TSV，每行依次填写词条、释义、例句、记忆提示，后两项可留空。
- 论文雷达将主动检索的关键词或标识符提交到 Crossref、Europe PMC、DataCite 等来源，查找开放全文时可能访问 OpenAlex 和出版机构。当地网络、限流和跨域规则会影响结果。可以直接打开 32 MB 以内的本地 PDF。只有启用模型功能才需要配置支持浏览器跨域的 HTTPS 接口。请求模型列表会联系该服务，生成简介会发送标题和所选正文片段。密钥限当前页面会话。请核实目标服务并遵守论文与数据源的使用条件。
- 活动雷达不内置城市、账号或订阅。仅在主动读取时请求指定的 HTTPS 地址。报名状态只是本机标记，不代为报名或通知他人。`.ics` 包含一小时的活动和提前 30 分钟的提醒，导入后的实际提醒取决于日历设置。
- 使用外部参考链接会打开相应站点。没有内置遥测、远程管理、服务器配对或私有同步服务。

## 自定义与二次开发

**活动源**　先导入 [示例清单](events/example.json) 检查效果。也可以把同格式 JSON 当作静态文件部署在自选 HTTPS 站点。仅发布可公开的数据，设置 `Content-Type: application/json`，并允许本机页面或 Android 来源 `https://appassets.androidplatform.net` 的跨域 GET 请求。完全公开且无需凭据的源可设置 `Access-Control-Allow-Origin: *`。在「偏好与来源」填写不带密钥、查询参数或片段的地址。每次最多 500 条、1 MiB。标题、城市和开始时间相同的条目会合并，缺少时区的时间按设备本地时间解析。

**内容**　四季学园的学段标签在 [garden.js](garden/web/garden.js)，题目和知识卡分别在 [content.js](garden/web/content.js)、[notes.js](garden/web/notes.js)。更换题库时为新题分配新 ID，避免沿用旧进度。静心引导、并行开发课程与专项题分别在 [guides.js](quiet/web/guides.js)、[lessons.js](parallel/web/lessons.js)、[training.js](parallel/web/training.js)。报价实操见 [练习说明](parallel/quote/docs/quote-contract.md)。

**游戏**　仓库附带可直接运行的浏览器包。修改 TypeScript 后，在 `shaft/source/` 运行以下命令。重建图集才需要 Python、NumPy 和 Pillow。

```sh
npx esbuild web/main.ts --bundle --format=iife --platform=browser --target=es2020 --charset=utf8 --outfile=../web/web/game.js
python tools/build-models.py
```

## 核验

在仓库根目录使用 Node.js 24，先安装 PDF.js。浏览器测试需安装 Playwright 和 Chromium，也可以设置环境变量 `CHROME_PATH` 指向已有的 Chrome。测试新建临时浏览器上下文，阻止对外请求，覆盖本地 PDF 渲染、练习、问答笔记、游戏、日历导出和数据持久化。在线服务连通性须另测。

```sh
node --test tests/core.mjs shaft/source/tests/shaft-game.test.mjs
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/browser.cjs
cd parallel/quote
python -m unittest discover -s tests
```

## 许可

项目原创代码和内容采用 [MIT](LICENSE)。片刻的图标保留 [Lucide 与 Feather 许可](studio/web/lucide-LICENSE.txt)。下载的 PDF.js 依照 Apache-2.0 分发，随附字体、字符映射与其他组件的许可见 `papers/web/vendor/`。第三方资料链接、检索结果和用户自行导入的作品各自保留原有权利。
