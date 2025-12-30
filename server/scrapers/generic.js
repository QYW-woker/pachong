import * as cheerio from 'cheerio';

/**
 * 通用爬虫
 * 用于处理未知或未专门适配的应用商店
 */
export class GenericScraper {
  constructor() {
    this.name = '通用爬虫';
  }

  getWaitSelectors() {
    return [
      'img',
      'a',
      '.app',
      '.item'
    ];
  }

  async parse(html, url, page) {
    const $ = cheerio.load(html);

    // 尝试智能识别页面类型
    const isDetailPage = this.isDetailPage($, url);

    if (isDetailPage) {
      return this.parseAppDetail($, url, page);
    } else {
      return this.parseList($, url, page);
    }
  }

  /**
   * 判断是否为详情页
   */
  isDetailPage($, url) {
    // 通过URL模式判断
    const detailPatterns = [
      /\/app\//,
      /\/detail/,
      /\/package\//,
      /id=\w+/,
      /appid=\w+/
    ];

    for (const pattern of detailPatterns) {
      if (pattern.test(url)) {
        return true;
      }
    }

    // 通过页面内容判断（有大量应用详情特征）
    const hasAppName = $('h1, .app-name, .name').length > 0;
    const hasDescription = $('[class*="desc"], [class*="intro"]').length > 0;
    const hasScreenshots = $('[class*="screenshot"], [class*="preview"]').length > 0;

    return hasAppName && (hasDescription || hasScreenshots);
  }

  /**
   * 解析应用详情页
   */
  async parseAppDetail($, url, page) {
    let appData = {};

    if (page) {
      try {
        appData = await page.evaluate(() => {
          // 通用选择器列表
          const nameSelectors = ['h1', '.app-name', '.name', '.title', '[class*="app-name"]', '[class*="title"]'];
          const devSelectors = ['.developer', '.dev', '.company', '.author', '[class*="developer"]', '[class*="author"]'];
          const descSelectors = ['.description', '.desc', '.intro', '[class*="description"]', '[class*="intro"]'];
          const iconSelectors = ['.app-icon img', '.icon img', 'img[class*="icon"]', 'img[alt*="icon"]'];
          const ratingSelectors = ['.rating', '.score', '.star', '[class*="rating"]', '[class*="score"]'];
          const categorySelectors = ['.category', '.type', '.genre', '[class*="category"]', '[class*="genre"]'];

          const findElement = (selectors) => {
            for (const selector of selectors) {
              const el = document.querySelector(selector);
              if (el && el.textContent?.trim()) {
                return el;
              }
            }
            return null;
          };

          const findImage = (selectors) => {
            for (const selector of selectors) {
              const el = document.querySelector(selector);
              if (el && el.src) {
                return el.src;
              }
            }
            return null;
          };

          const getName = () => findElement(nameSelectors)?.textContent?.trim() || '';
          const getDeveloper = () => findElement(devSelectors)?.textContent?.trim() || '';
          const getDescription = () => findElement(descSelectors)?.textContent?.trim() || '';
          const getIcon = () => findImage(iconSelectors) || document.querySelector('img')?.src || '';
          const getCategory = () => findElement(categorySelectors)?.textContent?.trim() || '';

          const getRating = () => {
            const el = findElement(ratingSelectors);
            const text = el?.textContent?.trim() || '';
            const match = text.match(/[\d.]+/);
            return match ? parseFloat(match[0]) : null;
          };

          const getScreenshots = () => {
            const imgs = document.querySelectorAll('[class*="screenshot"] img, [class*="preview"] img, .gallery img');
            return Array.from(imgs).map(img => img.src).filter(Boolean).slice(0, 5);
          };

          return {
            name: getName(),
            developer: getDeveloper(),
            description: getDescription(),
            icon: getIcon(),
            rating: getRating(),
            category: getCategory(),
            screenshots: getScreenshots()
          };
        });
      } catch (e) {
        console.log('通用详情页动态解析失败');
      }
    }

    // 静态解析补充
    const name = appData.name || $('h1, .app-name, .name').first().text().trim();
    const icon = appData.icon || $('img').first().attr('src') || '';

    return {
      type: 'app_detail',
      app: {
        name: name || '未知应用',
        developer: appData.developer || '',
        icon,
        rating: appData.rating,
        category: appData.category,
        description: (appData.description || '').substring(0, 500),
        screenshots: appData.screenshots || [],
        url
      }
    };
  }

  /**
   * 解析列表页
   */
  async parseList($, url, page) {
    const apps = [];

    if (page) {
      try {
        const dynamicApps = await page.evaluate(() => {
          const items = [];

          // 尝试找出所有可能的应用卡片
          const cardSelectors = [
            '.app-item',
            '.app-card',
            '.item',
            '.card',
            '[class*="app-item"]',
            '[class*="app-card"]',
            'li',
            '.list-item'
          ];

          let cards = [];
          for (const selector of cardSelectors) {
            const found = document.querySelectorAll(selector);
            if (found.length > 5) {  // 至少找到5个才认为是正确的选择器
              cards = found;
              break;
            }
          }

          // 如果没找到合适的卡片，尝试找所有包含链接的元素
          if (cards.length === 0) {
            cards = document.querySelectorAll('a[href]');
          }

          cards.forEach((card, index) => {
            const link = card.tagName === 'A' ? card : card.querySelector('a');
            if (!link) return;

            const href = link.href;
            // 过滤明显不是应用的链接
            if (!href || href.includes('javascript:') || href === '#') return;

            const img = card.querySelector('img');
            const title = card.querySelector('h3, h4, h5, .name, .title, [class*="name"], [class*="title"]');

            const name = title?.textContent?.trim() || card.textContent?.trim()?.split('\n')[0] || '';

            // 只添加有意义的条目
            if (name && name.length > 1 && name.length < 100) {
              items.push({
                rank: items.length + 1,
                name: name,
                icon: img?.src || '',
                url: href
              });
            }
          });

          // 去重
          const seen = new Set();
          return items.filter(item => {
            if (seen.has(item.url)) return false;
            seen.add(item.url);
            return true;
          });
        });

        if (dynamicApps.length > 0) {
          return {
            type: 'list',
            title: $('title').text().trim(),
            apps: dynamicApps.slice(0, 100),  // 限制最多100个
            count: dynamicApps.length
          };
        }
      } catch (e) {
        console.log('通用列表页动态解析失败');
      }
    }

    // 静态解析
    $('a[href]').each((index, element) => {
      const $el = $(element);
      const href = $el.attr('href');

      if (href && !href.includes('javascript:') && href !== '#') {
        const name = $el.text().trim().split('\n')[0];
        if (name && name.length > 1 && name.length < 100 && !apps.find(a => a.url === href)) {
          apps.push({
            rank: apps.length + 1,
            name,
            icon: $el.find('img').first().attr('src') || '',
            url: href
          });
        }
      }
    });

    return {
      type: 'list',
      title: $('title').text().trim(),
      apps: apps.slice(0, 100),
      count: apps.length
    };
  }
}
