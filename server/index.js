import express from 'express';
import cors from 'cors';
import { ScraperManager } from './scrapers/manager.js';

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

const scraperManager = new ScraperManager();

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: '服务运行正常' });
});

// 获取支持的应用商店列表
app.get('/api/stores', (req, res) => {
  res.json({
    stores: [
      { id: 'apple', name: 'Apple App Store', icon: '🍎', domains: ['apps.apple.com'] },
      { id: 'google', name: 'Google Play', icon: '🤖', domains: ['play.google.com'] },
      { id: 'huawei', name: '华为应用商店', icon: '📱', domains: ['appgallery.huawei.com'] },
      { id: 'xiaomi', name: '小米应用商店', icon: '🔶', domains: ['app.mi.com'] },
      { id: 'tencent', name: '应用宝', icon: '🐧', domains: ['sj.qq.com', 'a.app.qq.com'] },
      { id: 'oppo', name: 'OPPO软件商店', icon: '💚', domains: ['store.oppo.com'] },
      { id: 'vivo', name: 'vivo应用商店', icon: '💙', domains: ['info.appstore.vivo.com.cn'] }
    ]
  });
});

// 爬取数据
app.post('/api/scrape', async (req, res) => {
  const { url, options = {} } = req.body;

  if (!url) {
    return res.status(400).json({ error: '请提供URL' });
  }

  try {
    console.log(`开始爬取: ${url}`);
    const result = await scraperManager.scrape(url, options);
    res.json(result);
  } catch (error) {
    console.error('爬取错误:', error);
    res.status(500).json({
      error: error.message,
      suggestion: '请检查URL是否正确，或稍后重试'
    });
  }
});

// 获取爬取任务状态
app.get('/api/task/:taskId', (req, res) => {
  const task = scraperManager.getTask(req.params.taskId);
  if (task) {
    res.json(task);
  } else {
    res.status(404).json({ error: '任务不存在' });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 服务器运行在 http://localhost:${PORT}`);
  console.log('📱 支持的应用商店: Apple, Google Play, 华为, 小米, 应用宝, OPPO, vivo');
});
