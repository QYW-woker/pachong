import * as cheerio from 'cheerio';

/**
 * 华为应用商店爬虫
 */
export class HuaweiScraper {
  constructor() {
    this.name = '华为应用商店';
  }

  getWaitSelectors() {
    return [
      '.app-card',
      '.app-info',
      '.app-icon',
      '.list-content'
    ];
  }

  async parse(html, url, page) {
    const $ = cheerio.load(html);

    if (url.includes('/app/')) {
      return this.parseAppDetail($, url, page);
    } else if (url.includes('/ranking') || url.includes('/top')) {
      return this.parseCharts($, url, page);
    } else {
      return this.parseGeneric($, url, page);
    }
  }

  /**
   * 解析应用详情
   */
  async parseAppDetail($, url, page) {
    let appData = {};

    if (page) {
      try {
        appData = await page.evaluate(() => {
          const getName = () => {
            const el = document.querySelector('.app-name, .appName, h1.name, .detail-name');
            return el?.textContent?.trim() || '';
          };

          const getDeveloper = () => {
            const el = document.querySelector('.developer, .dev-name, .company');
            return el?.textContent?.trim() || '';
          };

          const getRating = () => {
            const el = document.querySelector('.rating-num, .score, .app-score');
            const text = el?.textContent?.trim() || '';
            const match = text.match(/[\d.]+/);
            return match ? parseFloat(match[0]) : null;
          };

          const getIcon = () => {
            const el = document.querySelector('.app-icon img, .appIcon img, .detail-icon img');
            return el?.src || '';
          };

          const getDescription = () => {
            const el = document.querySelector('.app-desc, .description, .intro-text');
            return el?.textContent?.trim() || '';
          };

          const getCategory = () => {
            const el = document.querySelector('.category, .app-category, .type');
            return el?.textContent?.trim() || '';
          };

          const getDownloads = () => {
            const el = document.querySelector('.download-count, .downloads');
            return el?.textContent?.trim() || '';
          };

          const getSize = () => {
            const el = document.querySelector('.app-size, .size');
            return el?.textContent?.trim() || '';
          };

          const getScreenshots = () => {
            const imgs = document.querySelectorAll('.screenshot img, .app-screenshots img');
            return Array.from(imgs).map(img => img.src).filter(Boolean).slice(0, 5);
          };

          return {
            name: getName(),
            developer: getDeveloper(),
            rating: getRating(),
            icon: getIcon(),
            description: getDescription(),
            category: getCategory(),
            downloads: getDownloads(),
            size: getSize(),
            screenshots: getScreenshots()
          };
        });
      } catch (e) {
        console.log('华为应用详情动态解析失败');
      }
    }

    // 静态解析补充
    const name = appData.name || $('.app-name, .appName, h1').first().text().trim();
    const icon = appData.icon || $('.app-icon img').first().attr('src') || '';

    // 提取应用ID
    const appIdMatch = url.match(/\/app\/([^/?]+)/);
    const appId = appIdMatch ? appIdMatch[1] : null;

    return {
      type: 'app_detail',
      app: {
        id: appId,
        name: name || '未知应用',
        developer: appData.developer || '',
        icon,
        rating: appData.rating,
        category: appData.category,
        description: (appData.description || '').substring(0, 500),
        downloads: appData.downloads,
        size: appData.size,
        screenshots: appData.screenshots || [],
        url
      }
    };
  }

  /**
   * 解析榜单
   */
  async parseCharts($, url, page) {
    const apps = [];

    if (page) {
      try {
        const dynamicApps = await page.evaluate(() => {
          const items = [];
          const cards = document.querySelectorAll('.app-card, .app-item, .ranking-item, .list-item');

          cards.forEach((card, index) => {
            const link = card.querySelector('a');
            const img = card.querySelector('img');
            const title = card.querySelector('.app-name, .name, .title');
            const developer = card.querySelector('.developer, .company');
            const rank = card.querySelector('.rank, .ranking-num');

            if (link) {
              items.push({
                rank: rank ? parseInt(rank.textContent) : index + 1,
                name: title?.textContent?.trim() || '',
                icon: img?.src || '',
                developer: developer?.textContent?.trim() || '',
                url: link.href
              });
            }
          });

          return items;
        });

        if (dynamicApps.length > 0) {
          return {
            type: 'charts',
            title: $('title').text().trim() || '华为应用商店榜单',
            apps: dynamicApps,
            count: dynamicApps.length
          };
        }
      } catch (e) {
        console.log('华为榜单动态解析失败');
      }
    }

    // 静态解析
    $('.app-card, .app-item, [class*="app-"]').each((index, element) => {
      const $el = $(element);
      const $link = $el.find('a').first();
      const href = $link.attr('href');

      if (href) {
        apps.push({
          rank: index + 1,
          name: $el.find('.app-name, .name').first().text().trim() || '未知应用',
          icon: $el.find('img').first().attr('src') || '',
          developer: $el.find('.developer').first().text().trim(),
          url: href.startsWith('http') ? href : `https://appgallery.huawei.com${href}`
        });
      }
    });

    return {
      type: 'charts',
      title: $('title').text().trim() || '华为应用商店榜单',
      apps,
      count: apps.length
    };
  }

  /**
   * 通用解析
   */
  parseGeneric($, url, page) {
    const apps = [];

    $('a[href*="/app/"]').each((index, element) => {
      const $el = $(element);
      const href = $el.attr('href');

      if (href && !apps.find(a => a.url?.includes(href))) {
        apps.push({
          rank: apps.length + 1,
          name: $el.text().trim() || '未知应用',
          icon: $el.find('img').first().attr('src') || '',
          url: href.startsWith('http') ? href : `https://appgallery.huawei.com${href}`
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
