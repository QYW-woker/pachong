import * as cheerio from 'cheerio';

/**
 * Google Play Store 爬虫
 */
export class GooglePlayScraper {
  constructor() {
    this.name = 'Google Play';
  }

  getWaitSelectors() {
    return [
      '[data-test-id="review-score"]',
      '.VfPpkd-EScbFb-JIbuQc',
      'img[alt*="app"]'
    ];
  }

  async parse(html, url, page) {
    const $ = cheerio.load(html);

    if (url.includes('/store/apps/details')) {
      return this.parseAppDetail($, url, page);
    } else if (url.includes('/store/apps/top') || url.includes('/store/apps/category')) {
      return this.parseCharts($, url, page);
    } else if (url.includes('/store/apps/dev')) {
      return this.parseDeveloper($, url, page);
    } else {
      return this.parseGeneric($, url, page);
    }
  }

  /**
   * 解析应用详情
   */
  async parseAppDetail($, url, page) {
    let appData = {};

    // 尝试动态获取数据
    if (page) {
      try {
        appData = await page.evaluate(() => {
          const getName = () => {
            const el = document.querySelector('h1[itemprop="name"], h1');
            return el?.textContent?.trim() || '';
          };

          const getDeveloper = () => {
            const el = document.querySelector('a[href*="/store/apps/dev"], [itemprop="author"] a, .Vbfug a');
            return el?.textContent?.trim() || '';
          };

          const getRating = () => {
            const el = document.querySelector('[itemprop="starRating"], [aria-label*="rating"], .BHMmbe');
            const text = el?.textContent?.trim() || el?.getAttribute('aria-label') || '';
            const match = text.match(/[\d.]+/);
            return match ? parseFloat(match[0]) : null;
          };

          const getReviewCount = () => {
            const el = document.querySelector('[aria-label*="reviews"], .g1rdde');
            return el?.textContent?.trim() || '';
          };

          const getIcon = () => {
            const el = document.querySelector('img[itemprop="image"], img[alt*="icon"], img.T75of');
            return el?.src || '';
          };

          const getDescription = () => {
            const el = document.querySelector('[data-g-id="description"], [itemprop="description"], .bARER');
            return el?.textContent?.trim() || '';
          };

          const getCategory = () => {
            const el = document.querySelector('a[itemprop="genre"], a[href*="/category/"]');
            return el?.textContent?.trim() || '';
          };

          const getPrice = () => {
            const el = document.querySelector('[itemprop="price"], button[aria-label*="Install"], .VfPpkd-vQzf8d');
            const text = el?.textContent?.trim() || '';
            return text.includes('Install') ? '免费' : text || '免费';
          };

          const getInstalls = () => {
            const el = document.querySelector('[aria-label*="downloads"]');
            return el?.textContent?.trim() || '';
          };

          const getScreenshots = () => {
            const imgs = document.querySelectorAll('img[data-screenshot-item-index], img.T75of.DYfLw');
            return Array.from(imgs).map(img => img.src).filter(Boolean).slice(0, 5);
          };

          return {
            name: getName(),
            developer: getDeveloper(),
            rating: getRating(),
            reviewCount: getReviewCount(),
            icon: getIcon(),
            description: getDescription(),
            category: getCategory(),
            price: getPrice(),
            installs: getInstalls(),
            screenshots: getScreenshots()
          };
        });
      } catch (e) {
        console.log('动态解析失败');
      }
    }

    // 补充静态解析
    const name = appData.name || $('h1[itemprop="name"], h1').first().text().trim();
    const developer = appData.developer || $('a[href*="/store/apps/dev"]').first().text().trim();
    const icon = appData.icon || $('img[itemprop="image"]').first().attr('src') || '';
    const description = appData.description || $('[data-g-id="description"]').text().trim();

    // 提取应用包名
    const packageMatch = url.match(/id=([^&]+)/);
    const packageName = packageMatch ? packageMatch[1] : null;

    return {
      type: 'app_detail',
      app: {
        id: packageName,
        name: name || '未知应用',
        developer,
        icon,
        rating: appData.rating,
        reviewCount: appData.reviewCount,
        price: appData.price || '免费',
        category: appData.category,
        description: (description || '').substring(0, 500),
        installs: appData.installs,
        screenshots: appData.screenshots || [],
        url
      }
    };
  }

  /**
   * 解析榜单页面
   */
  async parseCharts($, url, page) {
    const apps = [];

    if (page) {
      try {
        const dynamicApps = await page.evaluate(() => {
          const items = [];
          const cards = document.querySelectorAll('a[href*="/store/apps/details"], .VfPpkd-EScbFb-JIbuQc');

          cards.forEach((card, index) => {
            const link = card.href || card.querySelector('a')?.href;
            const img = card.querySelector('img');
            const title = card.querySelector('.DdYX5, .ubGTjb, .Epkrse');
            const developer = card.querySelector('.wMUdtb, .b8cIId');

            if (link && link.includes('/store/apps/details')) {
              items.push({
                rank: index + 1,
                name: title?.textContent?.trim() || '',
                icon: img?.src || '',
                developer: developer?.textContent?.trim() || '',
                url: link
              });
            }
          });

          return items;
        });

        if (dynamicApps.length > 0) {
          return {
            type: 'charts',
            title: $('title').text().trim() || 'Google Play 榜单',
            apps: dynamicApps,
            count: dynamicApps.length
          };
        }
      } catch (e) {
        console.log('动态解析榜单失败');
      }
    }

    // 静态解析
    $('a[href*="/store/apps/details"]').each((index, element) => {
      const $el = $(element);
      const href = $el.attr('href');
      const $img = $el.find('img').first();
      const text = $el.text().trim();

      if (href && !apps.find(a => a.url?.includes(href))) {
        apps.push({
          rank: apps.length + 1,
          name: text.split('\n')[0] || '未知应用',
          icon: $img.attr('src') || '',
          url: href.startsWith('http') ? href : `https://play.google.com${href}`
        });
      }
    });

    return {
      type: 'charts',
      title: $('title').text().trim() || 'Google Play 榜单',
      apps,
      count: apps.length
    };
  }

  /**
   * 解析开发者页面
   */
  async parseDeveloper($, url, page) {
    const developerName = $('h1, .Fd93Bb').first().text().trim();
    const apps = [];

    if (page) {
      try {
        const dynamicApps = await page.evaluate(() => {
          const items = [];
          document.querySelectorAll('a[href*="/store/apps/details"]').forEach((el, index) => {
            const img = el.querySelector('img');
            const title = el.querySelector('.DdYX5, .Epkrse');

            items.push({
              name: title?.textContent?.trim() || el.textContent?.trim()?.split('\n')[0] || '',
              icon: img?.src || '',
              url: el.href
            });
          });
          return items;
        });

        if (dynamicApps.length > 0) {
          return {
            type: 'developer',
            developer: {
              name: developerName,
              apps: dynamicApps,
              appCount: dynamicApps.length,
              url
            }
          };
        }
      } catch (e) {
        console.log('动态解析开发者页面失败');
      }
    }

    $('a[href*="/store/apps/details"]').each((index, element) => {
      const $el = $(element);
      apps.push({
        name: $el.text().trim().split('\n')[0],
        icon: $el.find('img').first().attr('src') || '',
        url: $el.attr('href')
      });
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
   * 通用解析
   */
  parseGeneric($, url, page) {
    const apps = [];

    $('a[href*="/store/apps/details"]').each((index, element) => {
      const $el = $(element);
      const href = $el.attr('href');

      if (href && !apps.find(a => a.url === href)) {
        apps.push({
          rank: apps.length + 1,
          name: $el.text().trim().split('\n')[0] || '未知应用',
          icon: $el.find('img').first().attr('src') || '',
          url: href.startsWith('http') ? href : `https://play.google.com${href}`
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
