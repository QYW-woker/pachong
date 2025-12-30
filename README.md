# 应用商店榜单爬虫

一个用于爬取各大应用商店软件榜单数据的H5 Web应用。

## 功能特点

- 支持多个主流应用商店（Apple App Store、Google Play、华为、小米、应用宝等）
- 智能反爬虫策略（无头浏览器、随机UA、请求延迟等）
- 自动识别URL并调用对应解析器
- 响应式H5界面，支持移动端
- 支持数据导出（JSON/CSV）

## 技术栈

### 后端
- Node.js + Express
- Puppeteer（无头浏览器）
- Cheerio（HTML解析）

### 前端
- Vue 3 + Vite
- Element Plus UI

## 快速开始

### 安装依赖

```bash
npm install
```

### 启动开发服务器

```bash
# 同时启动前端和后端
npm run dev

# 或者分别启动
npm run server  # 后端 http://localhost:3001
npm run client  # 前端 http://localhost:5173
```

### 构建生产版本

```bash
npm run build
```

## 使用方法

1. 打开浏览器访问 `http://localhost:5173`
2. 在输入框中输入目标应用商店的URL
3. 点击"开始爬取"按钮
4. 等待爬取完成，查看结果
5. 可选：导出数据为JSON或CSV格式

## 支持的应用商店

| 商店 | 域名 | 支持页面类型 |
|------|------|-------------|
| Apple App Store | apps.apple.com | 榜单、应用详情、开发者 |
| Google Play | play.google.com | 榜单、应用详情、开发者 |
| 华为应用商店 | appgallery.huawei.com | 榜单、应用详情 |
| 小米应用商店 | app.mi.com | 榜单、应用详情、分类 |
| 应用宝 | sj.qq.com | 榜单、应用详情、分类 |
| OPPO软件商店 | store.oppo.com | 通用解析 |
| vivo应用商店 | info.appstore.vivo.com.cn | 通用解析 |

## 反爬虫策略

本工具实现了以下反爬虫策略：

1. **无头浏览器模拟** - 使用Puppeteer模拟真实浏览器行为
2. **随机User-Agent** - 轮换不同的浏览器标识
3. **请求延迟** - 随机延迟避免频繁请求
4. **浏览器指纹伪装** - 隐藏自动化特征
5. **模拟人类行为** - 随机滚动、鼠标移动等
6. **智能等待** - 等待页面完全加载

## 项目结构

```
pachong/
├── server/                 # 后端代码
│   ├── index.js           # Express服务器入口
│   └── scrapers/          # 爬虫模块
│       ├── manager.js     # 爬虫管理器
│       ├── antibot.js     # 反爬虫策略
│       ├── apple.js       # Apple App Store解析
│       ├── googleplay.js  # Google Play解析
│       ├── huawei.js      # 华为应用商店解析
│       ├── xiaomi.js      # 小米应用商店解析
│       ├── tencent.js     # 应用宝解析
│       └── generic.js     # 通用解析器
├── src/                    # 前端代码
│   ├── main.js            # Vue入口
│   └── App.vue            # 主组件
├── public/                 # 静态资源
├── index.html             # HTML入口
├── vite.config.js         # Vite配置
└── package.json           # 项目配置
```

## API接口

### 获取支持的商店列表
```
GET /api/stores
```

### 爬取数据
```
POST /api/scrape
Content-Type: application/json

{
  "url": "https://apps.apple.com/cn/charts/iphone"
}
```

### 响应示例
```json
{
  "success": true,
  "store": "Apple App Store",
  "type": "charts",
  "title": "App Store 榜单",
  "apps": [
    {
      "rank": 1,
      "name": "微信",
      "icon": "...",
      "developer": "Tencent",
      "url": "..."
    }
  ],
  "count": 50,
  "scrapedAt": "2024-01-01T00:00:00.000Z"
}
```

## 注意事项

- 本工具仅供学习研究使用
- 请遵守各应用商店的使用条款和robots.txt
- 请勿进行高频率爬取，以免对目标服务器造成压力
- 部分应用商店可能有验证码或其他反爬虫措施

## License

MIT
