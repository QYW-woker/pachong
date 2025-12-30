<template>
  <div class="app-container">
    <!-- 头部 -->
    <header class="header">
      <div class="header-content">
        <h1 class="logo">
          <el-icon><Shop /></el-icon>
          应用商店榜单爬虫
        </h1>
        <el-tag type="success" effect="plain">v1.0</el-tag>
      </div>
    </header>

    <!-- 主内容区 -->
    <main class="main-content">
      <!-- 搜索区域 -->
      <section class="search-section">
        <el-card shadow="hover">
          <template #header>
            <div class="card-header">
              <span><el-icon><Search /></el-icon> 输入目标URL</span>
              <el-tooltip content="支持 Apple、Google Play、华为、小米、应用宝等主流应用商店" placement="top">
                <el-icon class="help-icon"><QuestionFilled /></el-icon>
              </el-tooltip>
            </div>
          </template>

          <el-form @submit.prevent="handleScrape">
            <el-input
              v-model="targetUrl"
              placeholder="请输入应用商店URL，例如：https://apps.apple.com/cn/charts/iphone"
              size="large"
              clearable
              :prefix-icon="Link"
            >
              <template #append>
                <el-button
                  type="primary"
                  :loading="loading"
                  @click="handleScrape"
                  :disabled="!targetUrl"
                >
                  <el-icon><MagicStick /></el-icon>
                  开始爬取
                </el-button>
              </template>
            </el-input>
          </el-form>

          <!-- 快捷链接 -->
          <div class="quick-links">
            <span class="quick-label">快速选择：</span>
            <el-tag
              v-for="store in stores"
              :key="store.id"
              :type="store.type"
              class="quick-tag"
              @click="selectStore(store)"
            >
              {{ store.icon }} {{ store.name }}
            </el-tag>
          </div>

          <!-- 进度条 -->
          <el-progress
            v-if="loading"
            :percentage="progress"
            :status="progressStatus"
            :stroke-width="8"
            class="progress-bar"
          />
        </el-card>
      </section>

      <!-- 结果展示区 -->
      <section v-if="result" class="result-section">
        <el-card shadow="hover">
          <template #header>
            <div class="result-header">
              <div class="result-title">
                <el-icon><DataAnalysis /></el-icon>
                <span>{{ result.title || '爬取结果' }}</span>
                <el-tag type="info" size="small">{{ result.store }}</el-tag>
              </div>
              <div class="result-actions">
                <el-button type="primary" text @click="exportData('json')">
                  <el-icon><Download /></el-icon> 导出JSON
                </el-button>
                <el-button type="success" text @click="exportData('csv')">
                  <el-icon><Document /></el-icon> 导出CSV
                </el-button>
              </div>
            </div>
          </template>

          <!-- 统计信息 -->
          <el-row :gutter="20" class="stats-row">
            <el-col :xs="12" :sm="6">
              <div class="stat-card">
                <div class="stat-value">{{ result.count || 0 }}</div>
                <div class="stat-label">应用总数</div>
              </div>
            </el-col>
            <el-col :xs="12" :sm="6">
              <div class="stat-card">
                <div class="stat-value">{{ result.type }}</div>
                <div class="stat-label">数据类型</div>
              </div>
            </el-col>
            <el-col :xs="12" :sm="6">
              <div class="stat-card">
                <div class="stat-value">{{ formatTime(result.scrapedAt) }}</div>
                <div class="stat-label">爬取时间</div>
              </div>
            </el-col>
            <el-col :xs="12" :sm="6">
              <div class="stat-card success">
                <div class="stat-value">成功</div>
                <div class="stat-label">状态</div>
              </div>
            </el-col>
          </el-row>

          <!-- 应用列表 -->
          <div v-if="result.apps && result.apps.length > 0" class="apps-list">
            <el-table
              :data="paginatedApps"
              stripe
              style="width: 100%"
              :row-class-name="tableRowClassName"
            >
              <el-table-column type="index" label="排名" width="70" align="center">
                <template #default="{ row }">
                  <div class="rank-badge" :class="getRankClass(row.rank)">
                    {{ row.rank }}
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="应用" min-width="250">
                <template #default="{ row }">
                  <div class="app-info">
                    <el-avatar
                      :src="row.icon"
                      :size="50"
                      shape="square"
                      class="app-icon"
                    >
                      <el-icon><Picture /></el-icon>
                    </el-avatar>
                    <div class="app-details">
                      <a :href="row.url" target="_blank" class="app-name">{{ row.name }}</a>
                      <div class="app-developer" v-if="row.developer">{{ row.developer }}</div>
                    </div>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="分类" prop="category" width="120" />
              <el-table-column label="下载量" prop="downloads" width="120" />
              <el-table-column label="操作" width="100" align="center">
                <template #default="{ row }">
                  <el-button type="primary" link @click="openApp(row.url)">
                    <el-icon><View /></el-icon> 查看
                  </el-button>
                </template>
              </el-table-column>
            </el-table>

            <!-- 分页 -->
            <div class="pagination-wrapper">
              <el-pagination
                v-model:current-page="currentPage"
                v-model:page-size="pageSize"
                :page-sizes="[10, 20, 50, 100]"
                :total="result.apps.length"
                layout="total, sizes, prev, pager, next, jumper"
                background
              />
            </div>
          </div>

          <!-- 应用详情（单个应用） -->
          <div v-else-if="result.app" class="app-detail">
            <el-descriptions :column="2" border>
              <el-descriptions-item label="应用名称" :span="2">
                <div class="detail-name">
                  <el-avatar :src="result.app.icon" :size="60" shape="square">
                    <el-icon><Picture /></el-icon>
                  </el-avatar>
                  <span>{{ result.app.name }}</span>
                </div>
              </el-descriptions-item>
              <el-descriptions-item label="开发者">{{ result.app.developer || '-' }}</el-descriptions-item>
              <el-descriptions-item label="分类">{{ result.app.category || '-' }}</el-descriptions-item>
              <el-descriptions-item label="评分">
                <el-rate v-model="result.app.rating" disabled show-score allow-half />
              </el-descriptions-item>
              <el-descriptions-item label="价格">{{ result.app.price || '免费' }}</el-descriptions-item>
              <el-descriptions-item label="版本">{{ result.app.version || '-' }}</el-descriptions-item>
              <el-descriptions-item label="大小">{{ result.app.size || '-' }}</el-descriptions-item>
              <el-descriptions-item label="下载量">{{ result.app.downloads || '-' }}</el-descriptions-item>
              <el-descriptions-item label="更新时间">{{ result.app.updateDate || result.app.updateTime || '-' }}</el-descriptions-item>
              <el-descriptions-item label="应用描述" :span="2">
                <el-text class="description-text">{{ result.app.description || '-' }}</el-text>
              </el-descriptions-item>
            </el-descriptions>

            <!-- 截图 -->
            <div v-if="result.app.screenshots && result.app.screenshots.length > 0" class="screenshots">
              <h4>应用截图</h4>
              <el-scrollbar>
                <div class="screenshot-list">
                  <el-image
                    v-for="(src, index) in result.app.screenshots"
                    :key="index"
                    :src="src"
                    :preview-src-list="result.app.screenshots"
                    :initial-index="index"
                    fit="cover"
                    class="screenshot-item"
                    lazy
                  />
                </div>
              </el-scrollbar>
            </div>
          </div>
        </el-card>
      </section>

      <!-- 错误提示 -->
      <section v-if="error" class="error-section">
        <el-alert
          :title="error.message || '爬取失败'"
          type="error"
          :description="error.suggestion || '请检查URL是否正确，或稍后重试'"
          show-icon
          :closable="true"
          @close="error = null"
        />
      </section>

      <!-- 支持的商店列表 -->
      <section class="stores-section">
        <el-card shadow="hover">
          <template #header>
            <span><el-icon><Shop /></el-icon> 支持的应用商店</span>
          </template>
          <el-row :gutter="15">
            <el-col v-for="store in supportedStores" :key="store.id" :xs="12" :sm="8" :md="6" :lg="4">
              <div class="store-card" @click="showStoreHelp(store)">
                <span class="store-icon">{{ store.icon }}</span>
                <span class="store-name">{{ store.name }}</span>
              </div>
            </el-col>
          </el-row>
        </el-card>
      </section>
    </main>

    <!-- 页脚 -->
    <footer class="footer">
      <p>应用商店榜单爬虫工具 - 仅供学习研究使用</p>
    </footer>

    <!-- 帮助对话框 -->
    <el-dialog v-model="helpDialogVisible" :title="currentStore?.name + ' 使用说明'" width="90%" max-width="500px">
      <div class="help-content">
        <p><strong>支持的页面类型：</strong></p>
        <ul>
          <li>榜单/排行榜页面</li>
          <li>应用详情页</li>
          <li>分类列表页</li>
          <li>开发者页面</li>
        </ul>
        <p><strong>示例URL：</strong></p>
        <el-input
          v-for="(example, index) in currentStore?.examples"
          :key="index"
          :value="example"
          readonly
          class="example-url"
        >
          <template #append>
            <el-button @click="useExample(example)">使用</el-button>
          </template>
        </el-input>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { Link, Search, MagicStick, DataAnalysis, Download, Document, View, Picture, Shop, QuestionFilled } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';

// 状态
const targetUrl = ref('');
const loading = ref(false);
const progress = ref(0);
const result = ref(null);
const error = ref(null);
const currentPage = ref(1);
const pageSize = ref(20);
const helpDialogVisible = ref(false);
const currentStore = ref(null);

// 快捷商店列表
const stores = [
  { id: 'apple', name: 'App Store', icon: '🍎', type: '', url: 'https://apps.apple.com/cn/charts/iphone' },
  { id: 'google', name: 'Google Play', icon: '🤖', type: 'success', url: 'https://play.google.com/store/apps/top' },
  { id: 'huawei', name: '华为', icon: '📱', type: 'warning', url: 'https://appgallery.huawei.com/' },
  { id: 'xiaomi', name: '小米', icon: '🔶', type: 'danger', url: 'https://app.mi.com/' },
  { id: 'tencent', name: '应用宝', icon: '🐧', type: 'info', url: 'https://sj.qq.com/' }
];

// 支持的商店详情
const supportedStores = ref([
  {
    id: 'apple',
    name: 'Apple App Store',
    icon: '🍎',
    examples: [
      'https://apps.apple.com/cn/charts/iphone',
      'https://apps.apple.com/cn/app/wechat/id414478124'
    ]
  },
  {
    id: 'google',
    name: 'Google Play',
    icon: '🤖',
    examples: [
      'https://play.google.com/store/apps/top',
      'https://play.google.com/store/apps/details?id=com.whatsapp'
    ]
  },
  {
    id: 'huawei',
    name: '华为应用商店',
    icon: '📱',
    examples: [
      'https://appgallery.huawei.com/'
    ]
  },
  {
    id: 'xiaomi',
    name: '小米应用商店',
    icon: '🔶',
    examples: [
      'https://app.mi.com/'
    ]
  },
  {
    id: 'tencent',
    name: '应用宝',
    icon: '🐧',
    examples: [
      'https://sj.qq.com/'
    ]
  },
  {
    id: 'oppo',
    name: 'OPPO软件商店',
    icon: '💚',
    examples: [
      'https://store.oppo.com/'
    ]
  },
  {
    id: 'vivo',
    name: 'vivo应用商店',
    icon: '💙',
    examples: [
      'https://info.appstore.vivo.com.cn/'
    ]
  }
]);

// 进度状态
const progressStatus = computed(() => {
  if (progress.value >= 100) return 'success';
  if (progress.value > 0) return '';
  return 'exception';
});

// 分页后的应用列表
const paginatedApps = computed(() => {
  if (!result.value?.apps) return [];
  const start = (currentPage.value - 1) * pageSize.value;
  return result.value.apps.slice(start, start + pageSize.value);
});

// 处理爬取
async function handleScrape() {
  if (!targetUrl.value) {
    ElMessage.warning('请输入目标URL');
    return;
  }

  // 验证URL格式
  try {
    new URL(targetUrl.value);
  } catch {
    ElMessage.error('请输入有效的URL地址');
    return;
  }

  loading.value = true;
  progress.value = 10;
  result.value = null;
  error.value = null;

  // 模拟进度
  const progressInterval = setInterval(() => {
    if (progress.value < 90) {
      progress.value += Math.random() * 15;
    }
  }, 500);

  try {
    const response = await fetch('/api/scrape', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        url: targetUrl.value
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || '爬取失败');
    }

    progress.value = 100;
    result.value = data;
    ElMessage.success(`成功爬取 ${data.count || 1} 条数据`);
  } catch (err) {
    error.value = {
      message: err.message,
      suggestion: '请检查URL是否正确，或稍后重试'
    };
    ElMessage.error(err.message);
  } finally {
    clearInterval(progressInterval);
    loading.value = false;
    setTimeout(() => {
      progress.value = 0;
    }, 1000);
  }
}

// 选择商店
function selectStore(store) {
  targetUrl.value = store.url;
}

// 导出数据
function exportData(format) {
  if (!result.value) return;

  let content, filename, type;

  if (format === 'json') {
    content = JSON.stringify(result.value, null, 2);
    filename = `app-store-data-${Date.now()}.json`;
    type = 'application/json';
  } else if (format === 'csv') {
    const apps = result.value.apps || [result.value.app];
    const headers = ['排名', '名称', '开发者', '分类', '评分', 'URL'];
    const rows = apps.map(app => [
      app.rank || '',
      app.name || '',
      app.developer || '',
      app.category || '',
      app.rating || '',
      app.url || ''
    ]);
    content = [headers, ...rows].map(row => row.join(',')).join('\n');
    filename = `app-store-data-${Date.now()}.csv`;
    type = 'text/csv';
  }

  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);

  ElMessage.success('导出成功');
}

// 打开应用链接
function openApp(url) {
  window.open(url, '_blank');
}

// 格式化时间
function formatTime(timeStr) {
  if (!timeStr) return '-';
  const date = new Date(timeStr);
  return date.toLocaleString('zh-CN');
}

// 获取排名样式
function getRankClass(rank) {
  if (rank === 1) return 'gold';
  if (rank === 2) return 'silver';
  if (rank === 3) return 'bronze';
  return '';
}

// 表格行样式
function tableRowClassName({ rowIndex }) {
  if (rowIndex < 3) return 'top-row';
  return '';
}

// 显示商店帮助
function showStoreHelp(store) {
  currentStore.value = store;
  helpDialogVisible.value = true;
}

// 使用示例URL
function useExample(url) {
  targetUrl.value = url;
  helpDialogVisible.value = false;
}
</script>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  min-height: 100vh;
}

.app-container {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

/* 头部样式 */
.header {
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(10px);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
  position: sticky;
  top: 0;
  z-index: 100;
}

.header-content {
  max-width: 1200px;
  margin: 0 auto;
  padding: 15px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.logo {
  font-size: 1.5rem;
  font-weight: 600;
  color: #409EFF;
  display: flex;
  align-items: center;
  gap: 8px;
}

/* 主内容区 */
.main-content {
  flex: 1;
  max-width: 1200px;
  margin: 0 auto;
  padding: 20px;
  width: 100%;
}

/* 搜索区域 */
.search-section {
  margin-bottom: 20px;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.help-icon {
  cursor: pointer;
  color: #909399;
}

.quick-links {
  margin-top: 15px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.quick-label {
  color: #909399;
  font-size: 14px;
}

.quick-tag {
  cursor: pointer;
  transition: transform 0.2s;
}

.quick-tag:hover {
  transform: scale(1.05);
}

.progress-bar {
  margin-top: 15px;
}

/* 结果区域 */
.result-section {
  margin-bottom: 20px;
}

.result-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.result-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
}

.result-actions {
  display: flex;
  gap: 10px;
}

/* 统计卡片 */
.stats-row {
  margin-bottom: 20px;
}

.stat-card {
  background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
  border-radius: 10px;
  padding: 20px;
  text-align: center;
  margin-bottom: 15px;
}

.stat-card.success {
  background: linear-gradient(135deg, #d4fc79 0%, #96e6a1 100%);
}

.stat-value {
  font-size: 1.5rem;
  font-weight: 700;
  color: #303133;
}

.stat-label {
  font-size: 0.875rem;
  color: #909399;
  margin-top: 5px;
}

/* 应用列表 */
.apps-list {
  margin-top: 20px;
}

.app-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.app-icon {
  flex-shrink: 0;
  border-radius: 12px;
}

.app-details {
  overflow: hidden;
}

.app-name {
  color: #303133;
  font-weight: 500;
  text-decoration: none;
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-name:hover {
  color: #409EFF;
}

.app-developer {
  font-size: 0.875rem;
  color: #909399;
  margin-top: 4px;
}

/* 排名徽章 */
.rank-badge {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  background: #f0f2f5;
  color: #606266;
  margin: 0 auto;
}

.rank-badge.gold {
  background: linear-gradient(135deg, #f5af19 0%, #f12711 100%);
  color: white;
}

.rank-badge.silver {
  background: linear-gradient(135deg, #c0c0c0 0%, #808080 100%);
  color: white;
}

.rank-badge.bronze {
  background: linear-gradient(135deg, #cd7f32 0%, #8b4513 100%);
  color: white;
}

/* 分页 */
.pagination-wrapper {
  margin-top: 20px;
  display: flex;
  justify-content: center;
}

/* 应用详情 */
.app-detail {
  margin-top: 20px;
}

.detail-name {
  display: flex;
  align-items: center;
  gap: 15px;
  font-size: 1.25rem;
  font-weight: 600;
}

.description-text {
  line-height: 1.6;
}

/* 截图 */
.screenshots {
  margin-top: 20px;
}

.screenshots h4 {
  margin-bottom: 15px;
  color: #303133;
}

.screenshot-list {
  display: flex;
  gap: 15px;
  padding-bottom: 10px;
}

.screenshot-item {
  width: 200px;
  height: 400px;
  border-radius: 10px;
  flex-shrink: 0;
}

/* 错误提示 */
.error-section {
  margin-bottom: 20px;
}

/* 商店列表 */
.stores-section {
  margin-bottom: 20px;
}

.store-card {
  background: linear-gradient(135deg, #f5f7fa 0%, #e4e7eb 100%);
  border-radius: 10px;
  padding: 15px;
  text-align: center;
  cursor: pointer;
  transition: all 0.3s;
  margin-bottom: 15px;
}

.store-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 5px 15px rgba(0, 0, 0, 0.1);
}

.store-icon {
  font-size: 2rem;
  display: block;
  margin-bottom: 8px;
}

.store-name {
  font-size: 0.875rem;
  color: #606266;
}

/* 帮助对话框 */
.help-content ul {
  margin: 10px 0 20px 20px;
}

.help-content li {
  margin: 5px 0;
}

.example-url {
  margin: 10px 0;
}

/* 页脚 */
.footer {
  background: rgba(0, 0, 0, 0.2);
  color: white;
  text-align: center;
  padding: 15px;
  font-size: 0.875rem;
}

/* 响应式 */
@media (max-width: 768px) {
  .header-content {
    padding: 12px 15px;
  }

  .logo {
    font-size: 1.2rem;
  }

  .main-content {
    padding: 15px;
  }

  .result-header {
    flex-direction: column;
    align-items: flex-start;
  }

  .stat-value {
    font-size: 1.2rem;
  }

  .screenshot-item {
    width: 150px;
    height: 300px;
  }
}

/* Element Plus 覆盖 */
.el-card {
  border-radius: 12px;
}

.el-input-group__append {
  padding: 0 !important;
}

.el-input-group__append .el-button {
  border-radius: 0 4px 4px 0;
  height: 100%;
  padding: 0 20px;
}

.top-row {
  background-color: #fef9e7 !important;
}
</style>
