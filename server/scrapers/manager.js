import axios from 'axios';
import * as cheerio from 'cheerio';
import { AntiBot } from './antibot.js';
import { AppleScraper } from './apple.js';
import { GooglePlayScraper } from './googleplay.js';
import { HuaweiScraper } from './huawei.js';
import { XiaomiScraper } from './xiaomi.js';
import { TencentScraper } from './tencent.js';
import { GenericScraper } from './generic.js';

// 尝试动态导入 Playwright
let chromium = null;
try {
  const playwright = await import('playwright');
  chromium = playwright.chromium;
  console.log('✅ Playwright 已加载');
} catch (e) {
  console.log('⚠️ Playwright 未安装或浏览器未下载，将使用 HTTP 模式');
}

/**
 * 爬虫管理器
 * 负责识别URL并调度相应的爬虫
 * 支持两种模式：HTTP模式（快速）和浏览器模式（完整渲染）
 */
export class ScraperManager {
  constructor() {
    this.antiBot = new AntiBot();
    this.tasks = new Map();
    this.browser = null;
    this.usePlaywright = !!chromium;

    // 注册各应用商店的爬虫
    this.scrapers = {
      apple: new AppleScraper(),
      google: new GooglePlayScraper(),
      huawei: new HuaweiScraper(),
      xiaomi: new XiaomiScraper(),
      tencent: new TencentScraper(),
      generic: new GenericScraper()
    };

    // URL模式匹配
    this.patterns = [
      { pattern: /apps\.apple\.com/, scraper: 'apple', name: 'Apple App Store' },
      { pattern: /play\.google\.com/, scraper: 'google', name: 'Google Play' },
      { pattern: /appgallery\.huawei\.com/, scraper: 'huawei', name: '华为应用商店' },
      { pattern: /app\.mi\.com/, scraper: 'xiaomi', name: '小米应用商店' },
      { pattern: /(sj\.qq\.com|a\.app\.qq\.com)/, scraper: 'tencent', name: '应用宝' },
      { pattern: /store\.oppo\.com/, scraper: 'generic', name: 'OPPO软件商店' },
      { pattern: /info\.appstore\.vivo\.com\.cn/, scraper: 'generic', name: 'vivo应用商店' }
    ];

    // 创建 axios 实例
    this.httpClient = axios.create({
      timeout: 30000,
      maxRedirects: 5,
      validateStatus: (status) => status < 500
    });
  }

  /**
   * 识别URL所属的应用商店
   */
  identifyStore(url) {
    for (const { pattern, scraper, name } of this.patterns) {
      if (pattern.test(url)) {
        return { scraper, name };
      }
    }
    return { scraper: 'generic', name: '未知商店' };
  }

  /**
   * 使用 HTTP 请求获取页面内容
   */
  async fetchWithHttp(url, options = {}) {
    const userAgent = this.antiBot.getRandomUserAgent();
    const language = this.antiBot.getRandomLanguage();

    const headers = {
      'User-Agent': userAgent,
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
      'Accept-Language': language,
      'Accept-Encoding': 'gzip, deflate, br',
      'Connection': 'keep-alive',
      'Upgrade-Insecure-Requests': '1',
      'Cache-Control': 'max-age=0',
      'Sec-Fetch-Dest': 'document',
      'Sec-Fetch-Mode': 'navigate',
      'Sec-Fetch-Site': 'none',
      'Sec-Fetch-User': '?1',
      ...options.headers
    };

    // 添加随机延迟
    await this.antiBot.randomDelay(500, 1500);

    const response = await this.httpClient.get(url, {
      headers,
      ...(options.proxy ? { proxy: options.proxy } : {})
    });

    return {
      html: response.data,
      url: response.request?.res?.responseUrl || url,
      status: response.status,
      headers: response.headers
    };
  }

  /**
   * 使用 Playwright 获取页面内容
   */
  async fetchWithPlaywright(url, options = {}) {
    if (!chromium) {
      throw new Error('Playwright 浏览器未安装');
    }

    let browser = null;
    let context = null;
    let page = null;

    try {
      // 启动浏览器
      const config = this.antiBot.getPlaywrightConfig(options);
      browser = await chromium.launch(config);

      // 创建上下文
      const contextConfig = this.antiBot.getContextConfig();
      context = await browser.newContext(contextConfig);

      // 注入反检测脚本
      await context.addInitScript(() => {
        Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
        window.chrome = { runtime: {} };
        Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] });
        Object.defineProperty(navigator, 'languages', { get: () => ['zh-CN', 'zh', 'en'] });
      });

      page = await context.newPage();

      // 配置页面
      await this.antiBot.configurePlaywrightPage(page);
      await this.antiBot.randomDelay(500, 1500);

      // 访问页面
      await page.goto(url, {
        waitUntil: 'networkidle',
        timeout: 60000
      });

      // 等待和模拟
      await this.antiBot.smartWaitPlaywright(page, {});
      await this.antiBot.simulateHumanBehaviorPlaywright(page);

      const html = await page.content();
      const pageUrl = page.url();

      return { html, url: pageUrl, page };

    } finally {
      if (context) await context.close().catch(() => {});
      if (browser) await browser.close().catch(() => {});
    }
  }

  /**
   * 主爬取方法
   */
  async scrape(url, options = {}) {
    const taskId = Date.now().toString(36) + Math.random().toString(36).substr(2);
    const { scraper: scraperId, name: storeName } = this.identifyStore(url);
    const forcePlaywright = options.usePlaywright === true;
    const forceHttp = options.useHttp === true;

    console.log(`📱 识别到商店: ${storeName}`);

    // 创建任务记录
    const task = {
      id: taskId,
      url,
      store: storeName,
      status: 'running',
      startTime: Date.now(),
      progress: 0
    };
    this.tasks.set(taskId, task);

    try {
      let fetchResult;
      let mode = 'http';

      // 决定使用哪种模式
      if (forcePlaywright && this.usePlaywright) {
        mode = 'playwright';
      } else if (!forceHttp && this.usePlaywright) {
        // 默认先尝试 HTTP，如果解析结果为空则尝试 Playwright
        mode = 'http';
      }

      task.progress = 20;
      console.log(`🔧 使用模式: ${mode.toUpperCase()}`);

      // 获取页面内容
      if (mode === 'playwright') {
        fetchResult = await this.fetchWithPlaywright(url, options);
      } else {
        fetchResult = await this.fetchWithHttp(url, options);
      }

      task.progress = 60;

      // 使用对应的爬虫解析
      const scraper = this.scrapers[scraperId];
      const result = await scraper.parse(fetchResult.html, fetchResult.url, null);

      // 如果 HTTP 模式解析结果为空且有 Playwright，尝试使用 Playwright
      if (mode === 'http' && this.usePlaywright && !forceHttp) {
        const isEmpty = !result.apps?.length && !result.app;
        if (isEmpty) {
          console.log('⚠️ HTTP 模式解析结果为空，尝试 Playwright 模式');
          try {
            fetchResult = await this.fetchWithPlaywright(url, options);
            const playwrightResult = await scraper.parse(fetchResult.html, fetchResult.url, null);
            if (playwrightResult.apps?.length || playwrightResult.app) {
              Object.assign(result, playwrightResult);
              mode = 'playwright (fallback)';
            }
          } catch (e) {
            console.log(`⚠️ Playwright 回退失败: ${e.message}`);
          }
        }
      }

      task.progress = 100;
      task.status = 'completed';
      task.endTime = Date.now();
      task.result = result;

      return {
        success: true,
        taskId,
        store: storeName,
        mode,
        url: fetchResult.url,
        scrapedAt: new Date().toISOString(),
        ...result
      };

    } catch (error) {
      console.error(`❌ 爬取失败: ${error.message}`);
      task.status = 'failed';
      task.error = error.message;
      task.endTime = Date.now();

      throw error;
    }
  }

  /**
   * 获取任务状态
   */
  getTask(taskId) {
    return this.tasks.get(taskId);
  }

  /**
   * 关闭浏览器
   */
  async close() {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      console.log('🌐 浏览器已关闭');
    }
  }
}
