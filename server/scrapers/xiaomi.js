import * as cheerio from 'cheerio';

/**
 * 小米应用商店爬虫
 */
export class XiaomiScraper {
  constructor() {
    this.name = '小米应用商店';
  }

  getWaitSelectors() {
    return [
      '.app-list',
      '.app-info',
      '.app-icon',
      '.rank-list'
    ];
  }

  async parse(html, url, page) {
    const $ = cheerio.load(html);

    if (url.includes('/details') || url.includes('/appDetail')) {
      return this.parseAppDetail($, url, page);
    } else if (url.includes('/rank') || url.includes('/top')) {
      return this.parseCharts($, url, page);
    } else if (url.includes('/category')) {
      return this.parseCategory($, url, page);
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
            const el = document.querySelector('.app-name, .intro-titles h3, h1.name');
            return el?.textContent?.trim() || '';
          };

          const getDeveloper = () => {
            const el = document.querySelector('.dev-name, .developer, .intro-titles p');
            return el?.textContent?.trim() || '';
          };

          const getRating = () => {
            const el = document.querySelector('.star-score, .score, .app-score');
            const text = el?.textContent?.trim() || '';
            const match = text.match(/[\d.]+/);
            return match ? parseFloat(match[0]) : null;
          };

          const getIcon = () => {
            const el = document.querySelector('.app-icon img, .intro-icon img');
            return el?.src || '';
          };

          const getDescription = () => {
            const el = document.querySelector('.pslide, .app-desc, .description');
            return el?.textContent?.trim() || '';
          };

          const getCategory = () => {
            const el = document.querySelector('.app-type, .category a');
            return el?.textContent?.trim() || '';
          };

          const getDownloads = () => {
            const el = document.querySelector('.download-num, .app-info-down');
            return el?.textContent?.trim() || '';
          };

          const getSize = () => {
            const el = document.querySelector('.app-size, .size');
            return el?.textContent?.trim() || '';
          };

          const getVersion = () => {
            const el = document.querySelector('.app-version, .version');
            return el?.textContent?.trim() || '';
          };

          const getScreenshots = () => {
            const imgs = document.querySelectorAll('.screenshot img, .app-screenshot img');
            return Array.from(imgs).map(img => img.src || img.dataset.src).filter(Boolean).slice(0, 5);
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
            version: getVersion(),
            screenshots: getScreenshots()
          };
        });
      } catch (e) {
        console.log('小米应用详情动态解析失败');
      }
    }

    // 静态解析
    const name = appData.name || $('.app-name, .intro-titles h3').first().text().trim();

    return {
      type: 'app_detail',
      app: {
        name: name || '未知应用',
        developer: appData.developer || '',
        icon: appData.icon || $('.app-icon img').first().attr('src') || '',
        rating: appData.rating,
        category: appData.category,
        description: (appData.description || '').substring(0, 500),
        downloads: appData.downloads,
        size: appData.size,
        version: appData.version,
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
          const cards = document.querySelectorAll('.app-item, .rank-item, .applist li, .list-item');

          cards.forEach((card, index) => {
            const link = card.querySelector('a');
            const img = card.querySelector('img');
            const title = card.querySelector('.app-name, .name, h5');
            const developer = card.querySelector('.dev-name, .company');
            const downloads = card.querySelector('.download-num, .num');
            const rank = card.querySelector('.rank-num, .index');

            if (link || card.tagName === 'A') {
              items.push({
                rank: rank ? parseInt(rank.textContent) : index + 1,
                name: title?.textContent?.trim() || '',
                icon: img?.src || img?.dataset?.src || '',
                developer: developer?.textContent?.trim() || '',
                downloads: downloads?.textContent?.trim() || '',
                url: (link || card).href
              });
            }
          });

          return items;
        });

        if (dynamicApps.length > 0) {
          return {
            type: 'charts',
            title: $('title').text().trim() || '小米应用商店榜单',
            apps: dynamicApps,
            count: dynamicApps.length
          };
        }
      } catch (e) {
        console.log('小米榜单动态解析失败');
      }
    }

    // 静态解析
    $('.app-item, .rank-item, li[data-appid]').each((index, element) => {
      const $el = $(element);
      const $link = $el.find('a').first();
      const href = $link.attr('href') || $el.find('[href]').first().attr('href');

      if (href) {
        apps.push({
          rank: index + 1,
          name: $el.find('.app-name, .name, h5').first().text().trim() || '未知应用',
          icon: $el.find('img').first().attr('src') || $el.find('img').first().data('src') || '',
          developer: $el.find('.dev-name').first().text().trim(),
          url: href.startsWith('http') ? href : `https://app.mi.com${href}`
        });
      }
    });

    return {
      type: 'charts',
      title: $('title').text().trim() || '小米应用商店榜单',
      apps,
      count: apps.length
    };
  }

  /**
   * 解析分类页面
   */
  parseCategory($, url, page) {
    return this.parseCharts($, url, page);
  }

  /**
   * 通用解析
   */
  parseGeneric($, url, page) {
    const apps = [];

    $('a[href*="details"], a[href*="appDetail"]').each((index, element) => {
      const $el = $(element);
      const href = $el.attr('href');

      if (href && !apps.find(a => a.url?.includes(href))) {
        apps.push({
          rank: apps.length + 1,
          name: $el.find('.app-name, .name').first().text().trim() || $el.text().trim() || '未知应用',
          icon: $el.find('img').first().attr('src') || '',
          url: href.startsWith('http') ? href : `https://app.mi.com${href}`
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
