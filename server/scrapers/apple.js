import * as cheerio from 'cheerio';

/**
 * Apple App Store 爬虫
 * 支持榜单页面和应用详情页面
 */
export class AppleScraper {
  constructor() {
    this.name = 'Apple App Store';
  }

  /**
   * 获取需要等待的选择器
   */
  getWaitSelectors() {
    return [
      '.we-lockup',
      '.product-header',
      '[data-testid="app-header"]'
    ];
  }

  /**
   * 解析页面内容
   */
  async parse(html, url, page) {
    const $ = cheerio.load(html);

    // 判断页面类型
    if (url.includes('/charts/')) {
      return this.parseCharts($, url, page);
    } else if (url.includes('/app/')) {
      return this.parseAppDetail($, url);
    } else if (url.includes('/developer/')) {
      return this.parseDeveloper($, url);
    } else if (url.includes('/story/')) {
      return this.parseStory($, url);
    } else {
      // 尝试通用解析
      return this.parseGeneric($, url, page);
    }
  }

  /**
   * 解析榜单页面
   */
  async parseCharts($, url, page) {
    const apps = [];

    // 尝试从页面动态获取数据
    if (page) {
      try {
        const dynamicApps = await page.evaluate(() => {
          const items = [];
          // 尝试多种选择器
          const selectors = [
            '.we-lockup',
            '[class*="lockup"]',
            '.l-row a[href*="/app/"]'
          ];

          for (const selector of selectors) {
            const elements = document.querySelectorAll(selector);
            if (elements.length > 0) {
              elements.forEach((el, index) => {
                const link = el.querySelector('a') || el;
                const img = el.querySelector('img');
                const title = el.querySelector('.we-lockup__title, [class*="title"], h3, h2');
                const subtitle = el.querySelector('.we-lockup__subtitle, [class*="subtitle"]');

                if (link.href && link.href.includes('/app/')) {
                  items.push({
                    rank: index + 1,
                    name: title?.textContent?.trim() || '未知应用',
                    icon: img?.src || '',
                    url: link.href,
                    developer: subtitle?.textContent?.trim() || '',
                    category: ''
                  });
                }
              });
              break;
            }
          }
          return items;
        });

        if (dynamicApps.length > 0) {
          return {
            type: 'charts',
            title: $('title').text().trim() || 'App Store 榜单',
            apps: dynamicApps,
            count: dynamicApps.length
          };
        }
      } catch (e) {
        console.log('动态解析失败，使用静态解析');
      }
    }

    // 静态解析作为后备
    $('.we-lockup, [class*="lockup"]').each((index, element) => {
      const $el = $(element);
      const $link = $el.find('a').first();
      const $img = $el.find('img').first();
      const $title = $el.find('.we-lockup__title, [class*="title"]').first();
      const $subtitle = $el.find('.we-lockup__subtitle, [class*="subtitle"]').first();

      const href = $link.attr('href');
      if (href && href.includes('/app/')) {
        apps.push({
          rank: index + 1,
          name: $title.text().trim() || '未知应用',
          icon: $img.attr('src') || '',
          url: href.startsWith('http') ? href : `https://apps.apple.com${href}`,
          developer: $subtitle.text().trim() || '',
          category: ''
        });
      }
    });

    return {
      type: 'charts',
      title: $('title').text().trim() || 'App Store 榜单',
      apps,
      count: apps.length
    };
  }

  /**
   * 解析应用详情页
   */
  parseAppDetail($, url) {
    // 提取应用信息
    const name = $('h1.product-header__title, .app-header__title, [class*="product-header"] h1').first().text().trim().replace(/\s+/g, ' ');
    const developer = $('.product-header__identity a, .app-header__subtitle').first().text().trim();
    const icon = $('picture.product-artwork img, .we-artwork img, [class*="product-artwork"] img').first().attr('src') || '';
    const rating = $('.we-rating-count, [class*="rating"]').first().text().trim();
    const description = $('[data-testid="description"], .section__description, .we-truncate').first().text().trim();

    // 提取评分
    const ratingMatch = rating.match(/[\d.]+/);
    const ratingValue = ratingMatch ? parseFloat(ratingMatch[0]) : null;

    // 提取价格
    const price = $('.app-header__list__item--price, [class*="price"]').first().text().trim() || '免费';

    // 提取分类
    const category = $('a.link[href*="/genre/"], .information-list__item:contains("类别") a').first().text().trim();

    // 提取更新信息
    const version = $('[class*="version"], .whats-new__latest__version').first().text().trim();
    const updateDate = $('time, [class*="update-date"]').first().text().trim();

    // 提取截图
    const screenshots = [];
    $('picture.we-screenshot-viewer__screenshot img, [class*="screenshot"] img').each((i, el) => {
      const src = $(el).attr('src') || $(el).attr('srcset')?.split(' ')[0];
      if (src) screenshots.push(src);
    });

    // 提取应用ID
    const appIdMatch = url.match(/\/id(\d+)/);
    const appId = appIdMatch ? appIdMatch[1] : null;

    return {
      type: 'app_detail',
      app: {
        id: appId,
        name: name || '未知应用',
        developer,
        icon,
        rating: ratingValue,
        ratingText: rating,
        price,
        category,
        description: description.substring(0, 500) + (description.length > 500 ? '...' : ''),
        version,
        updateDate,
        screenshots: screenshots.slice(0, 5),
        url
      }
    };
  }

  /**
   * 解析开发者页面
   */
  parseDeveloper($, url) {
    const developerName = $('h1, .section__headline').first().text().trim();
    const apps = [];

    $('.we-lockup, [class*="lockup"]').each((index, element) => {
      const $el = $(element);
      const $link = $el.find('a').first();
      const $title = $el.find('[class*="title"]').first();
      const $img = $el.find('img').first();

      const href = $link.attr('href');
      if (href && href.includes('/app/')) {
        apps.push({
          name: $title.text().trim(),
          icon: $img.attr('src') || '',
          url: href.startsWith('http') ? href : `https://apps.apple.com${href}`
        });
      }
    });

    return {
      type: 'developer',
      developer: {
        name: developerName,
        apps,
        appCount: apps.length,
        url
      }
    };
  }

  /**
   * 解析故事/专题页面
   */
  parseStory($, url) {
    const title = $('h1, .section__headline').first().text().trim();
    const content = $('article, .section__content').first().text().trim();
    const apps = [];

    $('a[href*="/app/"]').each((index, element) => {
      const href = $(element).attr('href');
      const text = $(element).text().trim();
      if (href && text) {
        apps.push({
          name: text,
          url: href.startsWith('http') ? href : `https://apps.apple.com${href}`
        });
      }
    });

    return {
      type: 'story',
      story: {
        title,
        content: content.substring(0, 1000),
        mentionedApps: apps,
        url
      }
    };
  }

  /**
   * 通用解析
   */
  async parseGeneric($, url, page) {
    const apps = [];

    // 尝试找出所有应用链接
    $('a[href*="/app/"]').each((index, element) => {
      const $el = $(element);
      const href = $el.attr('href');
      const text = $el.text().trim();
      const $img = $el.find('img').first();

      if (href && !apps.find(a => a.url === href)) {
        apps.push({
          rank: apps.length + 1,
          name: text || '未知应用',
          icon: $img.attr('src') || '',
          url: href.startsWith('http') ? href : `https://apps.apple.com${href}`
        });
      }
    });

    return {
      type: 'list',
      title: $('title').text().trim(),
      apps,
      count: apps.length
    };
  }
}
