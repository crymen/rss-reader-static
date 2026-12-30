# 混合 RSS 阅读器（Cloudflare Workers）

从 Anime Tracker 中独立出来的轻量 RSS/Atom 阅读器。订阅地址保存在浏览器 `localStorage`，无需数据库；Cloudflare Worker 负责同源获取 RSS，以避开浏览器 CORS 限制。

## Cloudflare Workers 部署

在 Cloudflare Workers & Pages 中导入 GitHub 仓库。项目无需构建步骤，部署命令使用：

```bash
npx wrangler deploy
```

`wrangler.toml` 已配置 Worker 入口和 `public` 静态资源目录。也可以在本地直接部署：

```bash
cd rss-reader-static
npm install
npm run deploy
```

## 本地开发

### 使用 Docker（推荐）

```bash
cd rss-reader-static
docker compose up --build -d
```

浏览器访问 `http://localhost:8788`。查看日志和停止服务：

```bash
docker compose logs -f rss-reader
docker compose down
```

订阅地址保存在浏览器中，因此重新构建或删除容器不会清除订阅地址。

### 使用 Node.js

```bash
cd rss-reader-static
npm install
npm run dev
```

访问终端输出的本地地址即可。直接双击 `public/index.html` 可以查看界面，但读取 RSS 需要 Worker，因此应使用 Wrangler 启动。

## 限制

- RSS 地址必须是 HTTPS。
- 单次响应最大 2 MB，最多跟随 4 次重定向。
- 地址数据按域名保存在当前浏览器，清理站点数据后会丢失。
- 需要 Cookie、登录或 Cloudflare 人机验证的 Feed 无法读取。

## 复制下载链接和磁力链接

- “复制链接”和“复制已选链接”保留订阅提供的原始下载地址，包括查询参数。
- 条目自带磁力链接或可从 Mikan 路径生成磁力链接时，显示“复制磁力链接”。
- “复制已选磁力链接”按列表顺序每行复制一条磁力链接，按钮显示可复制的数量。混选时会提示跳过的条目数，所选条目均无磁力链接时按钮不可用。

阅读器按路径识别 Mikan 主站和镜像站的 RSS 条目。同一条目中，若 `link` 的路径为 `/Home/Episode/<BTIH>`（末尾可带 `/`），且 `enclosure.url` 的路径为 `/Download/<8 位数字>/<BTIH>.torrent`，两个 40 位十六进制 BTIH 忽略大小写后相同，才生成 `magnet:?xt=urn:btih:<小写 BTIH>`。匹配时忽略查询参数和片段。转换在浏览器本地完成，不请求详情页或种子文件。

## 订阅完结管理

- 点击订阅旁的“标记完结”即可归档，点击“恢复追更”可撤销；原更新日会保留。
- 默认显示“追更中”，可切换到“已完结”或“全部”，并与更新日筛选组合使用。
- 已完结订阅仍可读取 RSS 和复制下载链接。标记仅针对订阅地址，不代表单条资源已读。
- 完结状态与订阅地址一起保存在当前浏览器，刷新后保留，不跨设备同步；旧订阅默认视为追更中。

## 订阅列表与分页

- 列表上方可按名称或 RSS 地址搜索，并组合状态、更新日筛选；搜索覆盖全部订阅。
- 默认每页 20 条，可切换 50 / 100 条。搜索、筛选或每页条数变化时回到第一页，订阅按添加顺序展示。
- 点击每行“读取”直接查看 RSS，翻页、筛选和完结操作不会切换当前阅读内容。重新读取其他订阅、编辑或删除当前阅读对象时会清理原内容。
- 点击“添加订阅”展开表单；添加成功后定位到所在页，若不符合筛选条件则提示。删除入口位于“更多”中。
- 分页仅作用于订阅地址列表，RSS 内容列表保持不变。
