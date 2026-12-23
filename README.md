# 知绘白板 · Zhihui Whiteboard

**同一块板书，分几轮讲明白。** 老师在左边保留原式和推导，右边只讲眼前这一步。学生在下面回答或追问，老师据此批注、换个说法，或接着写一行。

[下载 Windows 便携版](https://github.com/afterrain2006/Zhihui-Whiteboard/releases/latest) · [使用说明](使用说明.md) · [模型指令](public/teacher.txt) · [进阶绘图](public/advanced.txt) · [MITNC-1.0](LICENSE)

![学生先答减 3，得到提示后改答除以 3。老师保留原式，在下方写出第二行](docs/conversation.png)

## 试一段对话

在离线试讲中输入「解方程」，或从左上角选择「解方程 · 等式两边一起算」。以 `3(x−2)=12` 为例，试着依次输入以下内容。

| 你说 | 白板怎样回应 |
| --- | --- |
| 减 3 | 指向原式，解释乘法和减法的区别。 |
| 除以 3 | 在原式下面添上 `x−2=4`，追问如何抵消减 2。 |
| 这里没懂 | 留在第二行，给出更小的提示。 |
| 两边加 2 | 添加 `x=6`，请你代回原式。 |
| 12 | 在同一块板上补上验算。 |

右侧优先显示完整的当前讲解，空间足够时保留最近一两轮。之前的内容可从「讲解记录」找回。不会自动连续请求模型，学生回应后才开始下一轮。

## 把自己的解题过程交给 AI

![学生用画笔圈出自己计算的结果，确认白板预览后准备提问](docs/ask-board.png)

选画笔（P）直接书写，或用文本框（T）输入算式。点下方 **带白板提问**，选择范围，检查预览后再发送。可以问「我圈出的结果对吗？请只标第一处错误。」

| 发送范围 | 本次包含的内容 |
| --- | --- |
| 整块白板 | 教师板书、图像、可见草稿、导入的课件底图和对应对象信息。缩放和平移不裁切白板。 |
| 仅我的草稿 | 学生自己画的笔迹、图形和输入的文本框。自动裁到草稿附近，不含课件和教师层。 |

两种范围都不附带历史对话。可取消「附上图片」改发文字与对象数据。用网页端模型时，可直接复制或下载预览图。离线试讲只生成本机预览，不进行图像推理。

## 第一次使用

1. 在 [Releases](https://github.com/afterrain2006/Zhihui-Whiteboard/releases) 下载带有 `windows-x64` 的压缩包。完整解压，双击 **启动知绘白板.cmd**。保留启动窗口，用浏览器访问本机白板。
2. 在默认示范课把系数拖到 **−2**，输入 **这一步我没看懂**。再问 **为什么开口会变窄？**，对照两条曲线的交点。
3. 输入 **出道题考我**。选错后可以再试一次。左上角还可切换到「认识分数」和「一阶系统的阶跃响应」。

离线试讲使用四组内置教学样例。自由提问需要在「课堂设置」中接入 DeepSeek、本机服务或兼容 Chat Completions 的模型。便携包不含模型权重和密钥。

![在二次函数示范课里，学生把系数拖到负二，老师在原来的图像上标出对应点并补上一行演算](docs/classroom.png)

## 给模型的多轮授课约定

每个接口请求都包含 [教师说明](public/teacher.txt)。普通提问还附上已讲轮数、刚指过的板书、上次提问、可选的后续思路和近期交流。右栏按窗口尺寸给出本轮字数上限。接入其他网页 AI 时，使用「白板指令 → 复制给 AI」也能带上这份说明和进度。

每次只需要一条 JSON 回复。以原式的对象 id 为 `eq` 为例，学生没理解时可以直接指向原式，不需要重画。

```json
{"draw":[],"focus":"eq","say":"括号前的 3 表示乘 3。","ask":"什么运算可以抵消乘 3？","next":"答对后再写出两边同除以 3 的结果"}
```

`say` 解释板书，`ask` 给学生留一个问题，`next` 是可选的续讲备忘，会存在课堂文件里，不会在讲解栏提前显示。学生答对后，模型再用下一次回复补上算式。

```json
{"draw":[{"type":"math","id":"line2","slot":"left","text":"x-2=4"}],"focus":"line2","say":"等号两边同除以 3，等式仍成立。","ask":"接下来怎样消掉减 2？"}
```

## 一条绘图指令能做什么

模型用 JSON 指定画什么、讲什么。白板负责排版、汉字笔顺、公式和交互。新建空白课堂，打开右上角的「白板指令」，粘贴以下内容执行。

```json
{
  "draw": [
    {"type":"math","id":"eq","slot":"formula","text":"y=ax^2"},
    {"type":"plot","id":"curve","slot":"right","fn":"parabola","value":-2},
    {"type":"write","id":"hint","slot":"note","text":"先看系数的正负"}
  ],
  "say": [{"focus":"curve","text":"把系数从负数拖到正数，开口方向怎么变？"}]
}
```

再次执行 `{"draw":[{"id":"curve","value":2}]}`，只修改原曲线。学生的文本框、笔迹和导入的资料单独保留。进阶模式支持自由笔迹、自定义参数实验，计算代码需要手动确认后才能运行。

## 资料和隐私

- 本机支持导入 PDF、图片与 PPTX 指定页。PPTX 需要 Windows 桌面版 PowerPoint。仅打开可信文件。
- 普通提问会带上当前板书信息、近期对话、部分笔迹坐标及可提取的资料文字，不会自动附图。带图提问按预览范围发送单次 PNG 和对象信息。请先确认所选服务适合处理这些内容。
- 可在右上角保存为 `.zhihui` 课堂文件，下次导入后续学。课堂文件包含资料和学习记录，分享前请检查。

## 开发者指南

React 和 TypeScript 实现交互，Node.js 提供静态文件、模型请求转发、汉字笔顺和幻灯片提取。没有外部数据库。

### 构建

使用 Node.js 22.23 或更新的兼容版本。Windows PowerShell 中在本目录运行

```powershell
npm.cmd ci
npm.cmd run build
node server.mjs --open
```

开发调试时先构建一次，在一个窗口运行 `node server.mjs`，另一个窗口运行 `npm.cmd run dev`。正式运行使用 [本机入口](http://127.0.0.1:18383/)。可以设置环境变量 `BOARD_PORT` 更改端口。改变端口后，浏览器视为另一个站点，本机自动保存的课堂不会自动迁移。

在 Windows 上运行 `python scripts/package.py release` 可制作便携包和对应源码包。需要 Python 3.10+ 和自带 LICENSE 的 Node.js 发行版。请使用空的输出目录。

### 数据如何流动

1. `src/main.tsx` 收集当前白板、最近的讲解、学生选择和提问。离线时由 `src/lessons.ts` 生成课堂指令。在线时由 `server.mjs` 调用兼容的 Chat Completions 服务。`src/teaching.ts` 估算讲解栏容量，检查回复长度和清屏操作。密钥不进入白板文档和本机自动保存数据。
2. `src/protocol.ts` 解析指令、校验参数并按 id 合并对象。输入只允许绘制和局部更新，学生对象受保护。整轮指令成功后才替换当前场景。基础说明见 `public/teacher.txt`，进阶说明见 `public/advanced.txt`。
3. `src/Board.tsx` 负责平移缩放、手写和选择。`src/Ink.tsx` 使用汉字笔顺中心线和 SVG 轨迹绘制教师笔迹。数学排版用 KaTeX。`src/Widgets.tsx` 管理参数图和题目。`src/custom.tsx` 只允许用户确认后让隔离线程计算有限图元。
4. `src/material.ts` 处理位图和 PDF。`scripts/slide.ps1` 只读打开 PPTX 并导出指定页和文字位置。`scripts/prepare.mjs` 在构建时从 hanzi-writer-data 中抽取笔画中心线、压缩，并复制 PDF 字体和渲染依赖。
5. 新增内置组件时，同时更新 Item 类型、指令验证、渲染、课堂文件校验、提示词和端到端测试。优先使用可判定的组件，减少模型猜测坐标和编写代码的负担。

### 自动化测试

完成构建后执行 `npm.cmd test`。默认使用 Windows 上的 Chrome。可以用 `BROWSER_PATH` 指定 Chromium 浏览器可执行文件。没有 PowerPoint 时可设置 `SKIP_PPT=1` 跳过 PPTX 部分。测试使用独立的临时浏览器和本地模拟接口，不需要在线密钥。产物保存在源码目录旁边的 qa 目录。`tests/fixtures.mjs` 只生成测试文档。

## 许可与第三方数据

Copyright © 2026 afterrain2006. 项目原创代码和文档采用 [MIT + NO CLAUDE（MITNC-1.0）](LICENSE)。此许可不向 Anthropic 及条款列明的其他主体授予使用权。本程序不提供担保。第三方组件和数据保留各自的许可证。发布包根目录附有本版的完整项目源码 `source.zip`。

汉字数据由 [Hanzi Writer Data](https://github.com/chanind/hanzi-writer-data) 和 [Make Me a Hanzi](https://github.com/skishore/makemeahanzi) 提供，来源为文鼎字型。构建时仅保留中心线并压缩，修改后的数据沿用 [Arphic Public License](docs/ARPHICPL.TXT)。第三方许可随发布包存放于 `app/licenses`。依赖版本由 `package-lock.json` 固定。
