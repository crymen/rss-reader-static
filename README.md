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

## 订阅完结管理

- 点击订阅旁的“标记完结”即可归档，点击“恢复追更”可撤销；原更新日会保留。
- 默认显示“追更中”，可切换到“已完结”或“全部”，并与更新日筛选组合使用。
- 已完结订阅仍可读取 RSS 和复制下载链接。标记仅针对订阅地址，不代表单条资源已读。
- 完结状态与订阅地址一起保存在当前浏览器，刷新后保留，不跨设备同步；旧订阅默认视为追更中。
