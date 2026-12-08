# 爱的标准距离 · The Distance of Love

同名校园短剧的互动趣味测试。16 道题结束后，页面揭晓一段距离，并生成可下载或长按保存的竖版 PNG。

## 本地运行

需要 Node.js **22.18 或以上版本**。

```sh
npm install
npm run dev
```

浏览器打开终端打印的本地地址。首次安装会生成 npm 锁文件，此后可用 `npm ci` 按锁文件安装。

```sh
npm test
npm run build
npm run preview
```

`npm test` 使用 Node.js 自带测试运行器，可在未安装 npm 依赖时运行。浏览器回归测试基于生产构建，使用项目内独立的 Chromium 会话。

```sh
npx playwright install chromium
npm run test:browser
```

浏览器测试会在 `test-results/` 写入页面截图和海报样本。

## 演出与二维码

编辑 `src/show.json` 后重新构建。空字符串对应的内容会自动隐藏。

| 字段 | 内容 |
| --- | --- |
| `introduction` | 短剧介绍，可用 JSON 的换行符 `\n` 分段 |
| `introductionUrl` | 短剧介绍的 HTTPS 地址 |
| `performanceTime` | 演出日期和时间 |
| `venue` | 演出地点 |
| `organizer` | 主办方 |
| `logo` | 放入 `public/` 的图片路径，例如 `images/organizer.png` |
| `quizUrl` | 测试的正式 HTTPS 地址，此外会作为海报二维码的唯一内容 |

## 项目结构

- `QUESTIONS.json` 和 `RESULTS.json` 提供题库及结果配置。
- `src/distance.ts` 处理计分、结果匹配、距离采样与单位格式化。
- `src/session.ts` 处理选项顺序、答题状态和本地恢复。
- `src/graphics.ts` 提供封面、测量和结果的 SVG。结果页与 PNG 使用同一图形。
- `src/poster.ts` 绘制 PNG 和可选二维码。

答题状态只存放在本设备的浏览器中。重新测量会清空当前答题进度。测量完成后刷新仍可恢复原结果。

## 静态部署

`npm run build` 将部署文件写入 `dist/`。将此目录的内容作为静态站点托管，入口为 `index.html`。项目使用相对资源路径，支持挂载在独立子路径下。通过 HTTPS 打开正式站点后，填入正式链接并重新构建，让二维码指向上线地址。投放前用 iOS 和 Android 微信各打开一次，完成答题并试存海报。微信转发由浏览器提供原生入口。
