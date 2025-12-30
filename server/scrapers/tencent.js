import * as cheerio from 'cheerio';

/**
 * 应用宝（腾讯）爬虫
 */
export class TencentScraper {
  constructor() {
    this.name = '应用宝';
  }

  getWaitSelectors() {
    return [
      '.app-list',
      '.soft-item',
      '.app-icon',
      '.rank-list'
    ];
  }

  async parse(html, url, page) {
    const $ = cheerio.load(html);

    if (url.includes('/app/detail') || url.includes('/myapp/detail')) {
      return this.parseAppDetail($, url, page);
    } else if (url.includes('/wap/rank') || url.includes('/ranking') || url.includes('/top')) {
      return this.parseCharts($, url, page);
    } else if (url.includes('/category') || url.includes('/catelist')) {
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
            const el = document.querySelector('.det-name, .app-name, .detail-app-title, h1.name');
            return el?.textContent?.trim() || '';
          };

          const getDeveloper = () => {
            const el = document.querySelector('.det-othinfo-dev, .developer, .app-dev');
            return el?.textContent?.trim()?.replace('开发者：', '') || '';
          };

          const getRating = () => {
            const el = document.querySelector('.com-blue-star-num, .score, .det-score');
            const text = el?.textContent?.trim() || '';
            const match = text.match(/[\d.]+/);
            return match ? parseFloat(match[0]) : null;
          };

          const getIcon = () => {
            const el = document.querySelector('.det-icon img, .app-icon img');
            return el?.src || '';
          };

          const getDescription = () => {
            const el = document.querySelector('.det-intro-text, .app-desc, .description');
            return el?.textContent?.trim() || '';
          };

          const getCategory = () => {
            const el = document.querySelector('.det-othinfo-type, .category, .app-type');
            return el?.textContent?.trim()?.replace('分类：', '') || '';
          };

          const getDownloads = () => {
            const el = document.querySelector('.det-othinfo-data, .download-num');
            return el?.textContent?.trim()?.replace('下载：', '') || '';
          };

          const getSize = () => {
            const el = document.querySelector('.det-othinfo-size, .app-size');
            return el?.textContent?.trim()?.replace('大小：', '') || '';
          };

          const getVersion = () => {
            const el = document.querySelector('.det-othinfo-version, .version');
            return el?.textContent?.trim()?.replace('版本：', '') || '';
          };

          const getScreenshots = () => {
            const imgs = document.querySelectorAll('.det-slide img, .screenshot img, .preview-img img');
            return Array.from(imgs).map(img => img.src || img.dataset.src).filter(Boolean).slice(0, 5);
          };

          const getUpdateTime = () => {
            const el = document.querySelector('.det-othinfo-date, .update-time');
            return el?.textContent?.trim()?.replace('时间：', '') || '';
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
            screenshots: getScreenshots(),
            updateTime: getUpdateTime()
          };
        });
      } catch (e) {
        console.log('应用宝应用详情动态解析失败');
      }
    }

    // 静态解析
    const name = appData.name || $('.det-name, .app-name').first().text().trim();

    // 提取应用包名
    const pkgMatch = url.match(/apkName=([^&]+)/) || url.match(/appid=([^&]+)/);
    const packageName = pkgMatch ? pkgMatch[1] : null;

    return {
      type: 'app_detail',
      app: {
        id: packageName,
        name: name || '未知应用',
        developer: appData.developer || '',
        icon: appData.icon || '',
        rating: appData.rating,
        category: appData.category,
        description: (appData.description || '').substring(0, 500),
        downloads: appData.downloads,
        size: appData.size,
        version: appData.version,
        updateTime: appData.updateTime,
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
          const cards = document.querySelectorAll('.soft-item, .app-item, .rank-item, .list-item, .applist li');

          cards.forEach((card, index) => {
            const link = card.querySelector('a');
            const img = card.querySelector('img');
            const title = card.querySelector('.soft-item-name, .app-name, .name');
            const developer = card.querySelector('.soft-item-dev, .developer');
            const downloads = card.querySelector('.soft-item-downnum, .download-num');
            const rank = card.querySelector('.rank-num, .index, .num');

            if (link || card.tagName === 'A') {
              const appLink = (link || card);
              items.push({
                rank: rank ? parseInt(rank.textContent) : index + 1,
                name: title?.textContent?.trim() || '',
                icon: img?.src || img?.dataset?.src || '',
                developer: developer?.textContent?.trim() || '',
                downloads: downloads?.textContent?.trim() || '',
                url: appLink.href
              });
            }
          });

          return items;
        });

        if (dynamicApps.length > 0) {
          return {
            type: 'charts',
            title: $('title').text().trim() || '应用宝榜单',
            apps: dynamicApps,
            count: dynamicApps.length
          };
        }
      } catch (e) {
        console.log('应用宝榜单动态解析失败');
      }
    }

    // 静态解析
    $('.soft-item, .app-item').each((index, element) => {
      const $el = $(element);
      const $link = $el.find('a').first();
      const href = $link.attr('href');

      if (href) {
        apps.push({
          rank: index + 1,
          name: $el.find('.soft-item-name, .app-name').first().text().trim() || '未知应用',
          icon: $el.find('img').first().attr('src') || '',
          developer: $el.find('.soft-item-dev').first().text().trim(),
          downloads: $el.find('.soft-item-downnum').first().text().trim(),
          url: href.startsWith('http') ? href : `https://sj.qq.com${href}`
        });
      }
    });

    return {
      type: 'charts',
      title: $('title').text().trim() || '应用宝榜单',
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

    $('a[href*="detail"], a[href*="apkName"]').each((index, element) => {
      const $el = $(element);
      const href = $el.attr('href');

      if (href && !apps.find(a => a.url?.includes(href))) {
        apps.push({
          rank: apps.length + 1,
          name: $el.find('.soft-item-name, .app-name').first().text().trim() || $el.text().trim() || '未知应用',
          icon: $el.find('img').first().attr('src') || '',
          url: href.startsWith('http') ? href : `https://sj.qq.com${href}`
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
