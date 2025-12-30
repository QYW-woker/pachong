/**
 * 反爬虫策略模块
 * 用于绕过各应用商店的反爬虫机制
 * 支持 Playwright 浏览器自动化
 */

// User-Agent 列表
const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1',
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.43 Mobile Safari/537.36',
  'Mozilla/5.0 (iPad; CPU OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1'
];

// 常见屏幕分辨率
const VIEWPORTS = [
  { width: 1920, height: 1080 },
  { width: 1366, height: 768 },
  { width: 1536, height: 864 },
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
  { width: 375, height: 812, isMobile: true },
  { width: 414, height: 896, isMobile: true },
  { width: 390, height: 844, isMobile: true }
];

// 语言设置
const LANGUAGES = [
  'zh-CN,zh;q=0.9,en;q=0.8',
  'zh-CN,zh;q=0.9',
  'en-US,en;q=0.9,zh-CN;q=0.8,zh;q=0.7'
];

// 时区列表
const TIMEZONES = [
  'Asia/Shanghai',
  'Asia/Hong_Kong',
  'Asia/Tokyo'
];

export class AntiBot {
  constructor() {
    this.requestCount = 0;
    this.lastRequestTime = 0;
  }

  /**
   * 获取随机User-Agent
   */
  getRandomUserAgent() {
    return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
  }

  /**
   * 获取随机视口尺寸
   */
  getRandomViewport() {
    return VIEWPORTS[Math.floor(Math.random() * VIEWPORTS.length)];
  }

  /**
   * 获取随机语言设置
   */
  getRandomLanguage() {
    return LANGUAGES[Math.floor(Math.random() * LANGUAGES.length)];
  }

  /**
   * 获取随机时区
   */
  getRandomTimezone() {
    return TIMEZONES[Math.floor(Math.random() * TIMEZONES.length)];
  }

  /**
   * 生成随机延迟（毫秒）
   */
  getRandomDelay(min = 1000, max = 3000) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  /**
   * 等待随机时间
   */
  async randomDelay(min = 1000, max = 3000) {
    const delay = this.getRandomDelay(min, max);
    await new Promise(resolve => setTimeout(resolve, delay));
    return delay;
  }

  /**
   * 获取Playwright浏览器启动配置
   */
  getPlaywrightConfig(options = {}) {
    return {
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--disable-gpu',
        '--disable-web-security',
        '--disable-features=IsolateOrigins,site-per-process',
        // 代理配置（如果提供）
        ...(options.proxy ? [`--proxy-server=${options.proxy}`] : [])
      ]
    };
  }

  /**
   * 获取浏览器上下文配置
   */
  getContextConfig() {
    const viewport = this.getRandomViewport();
    const userAgent = this.getRandomUserAgent();
    const locale = 'zh-CN';
    const timezone = this.getRandomTimezone();

    return {
      viewport,
      userAgent,
      locale,
      timezoneId: timezone,
      permissions: ['geolocation'],
      geolocation: { latitude: 31.2304, longitude: 121.4737 }, // 上海
      ignoreHTTPSErrors: true,
      extraHTTPHeaders: {
        'Accept-Language': this.getRandomLanguage(),
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Sec-Fetch-User': '?1',
        'Cache-Control': 'max-age=0'
      }
    };
  }

  /**
   * 配置Playwright页面
   */
  async configurePlaywrightPage(page) {
    const userAgent = this.getRandomUserAgent();
    const language = this.getRandomLanguage();

    // 设置额外请求头
    await page.setExtraHTTPHeaders({
      'Accept-Language': language
    });

    return { userAgent, language };
  }

  /**
   * 模拟人类行为 - Playwright版本
   */
  async simulateHumanBehaviorPlaywright(page) {
    try {
      // 随机滚动
      await page.evaluate(async () => {
        const scrollAmount = Math.random() * 300 + 100;
        window.scrollBy(0, scrollAmount);
        await new Promise(r => setTimeout(r, 500));
        window.scrollBy(0, -scrollAmount / 2);
      });

      // 随机鼠标移动
      const moves = Math.floor(Math.random() * 3) + 1;
      for (let i = 0; i < moves; i++) {
        await page.mouse.move(
          Math.random() * 800 + 100,
          Math.random() * 600 + 100,
          { steps: 10 }
        );
        await this.randomDelay(100, 300);
      }
    } catch (e) {
      // 忽略模拟行为的错误
    }
  }

  /**
   * 智能等待页面加载 - Playwright版本
   */
  async smartWaitPlaywright(page, options = {}) {
    const { timeout = 30000, waitFor = [] } = options;

    try {
      // 等待网络空闲
      await page.waitForLoadState('networkidle', { timeout });
    } catch (e) {
      // 网络可能一直有请求，继续执行
    }

    // 等待特定选择器
    for (const selector of waitFor) {
      try {
        await page.waitForSelector(selector, { timeout: 5000 });
      } catch (e) {
        // 选择器可能不存在
      }
    }

    // 额外等待动态内容
    await this.randomDelay(500, 1500);
  }

  /**
   * 处理可能的验证码 - Playwright版本
   */
  async handleCaptchaPlaywright(page) {
    // 检查常见的验证码元素
    const captchaSelectors = [
      'iframe[src*="captcha"]',
      'iframe[src*="recaptcha"]',
      '.captcha',
      '#captcha',
      '[class*="captcha"]',
      '[id*="captcha"]'
    ];

    for (const selector of captchaSelectors) {
      try {
        const captcha = await page.$(selector);
        if (captcha) {
          console.log('⚠️ 检测到验证码，可能需要手动处理');
          return {
            hasCaptcha: true,
            selector
          };
        }
      } catch (e) {
        // 忽略错误
      }
    }

    return { hasCaptcha: false };
  }

  /**
   * 重试机制
   */
  async retry(fn, maxRetries = 3, delay = 2000) {
    let lastError;

    for (let i = 0; i < maxRetries; i++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error;
        console.log(`重试 ${i + 1}/${maxRetries}: ${error.message}`);
        if (i < maxRetries - 1) {
          await this.randomDelay(delay, delay * 2);
        }
      }
    }

    throw lastError;
  }

  // ============ 保留Puppeteer兼容方法（用于解析器） ============

  /**
   * 获取Puppeteer启动配置（兼容）
   */
  getPuppeteerConfig(options = {}) {
    return this.getPlaywrightConfig(options);
  }

  /**
   * 配置页面以绕过检测（兼容）
   */
  async configurePage(page) {
    return this.configurePlaywrightPage(page);
  }

  /**
   * 模拟人类行为（兼容）
   */
  async simulateHumanBehavior(page) {
    return this.simulateHumanBehaviorPlaywright(page);
  }

  /**
   * 智能等待页面加载（兼容）
   */
  async smartWait(page, options = {}) {
    return this.smartWaitPlaywright(page, options);
  }

  /**
   * 处理可能的验证码（兼容）
   */
  async handleCaptcha(page) {
    return this.handleCaptchaPlaywright(page);
  }
}

export default new AntiBot();
