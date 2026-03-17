<script setup lang="ts">
import { ref, onMounted, nextTick } from 'vue';
import { Graph } from '@antv/x6';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { parseSQL, sampleSQL, chineseSampleSQL, translateSQL } from './utils/sqlParser';
import { translator } from './utils/translator';
import type { Table, ForeignKey } from './utils/sqlParser';
import type { TranslatorState } from './utils/translator';

const sql = ref('');
let graph: Graph | null = null;
const graphContainer = ref<HTMLElement | null>(null);
const translatorState = ref<TranslatorState>(translator.getState());
const showTranslationManager = ref(false);
const newEnglish = ref('');
const newChinese = ref('');

const loadSampleSQL = () => {
  sql.value = sampleSQL;
};

const loadChineseSampleSQL = () => {
  sql.value = chineseSampleSQL;
};

const loadFullDictionary = async () => {
  await translator.loadFullDictionary();
  translatorState.value = translator.getState();
};

const convertToChinese = async () => {
  if (!sql.value.trim()) {
    alert('请先输入 SQL 语句');
    return;
  }
  
  if (!translatorState.value.isFullDictLoaded) {
    const confirmLoad = confirm('完整词库尚未加载，是否现在加载以获得更好的翻译效果？\n\n点击"确定"加载完整词库，点击"取消"仅使用基础词库。');
    if (confirmLoad) {
      await loadFullDictionary();
    }
  }
  
  try {
    sql.value = translateSQL(sql.value);
  } catch (error) {
    console.error('Error translating SQL:', error);
    alert('转换失败，请检查 SQL 语法');
  }
};

const generateER = () => {
  if (!graph || !graphContainer.value) return;
  
  if (!sql.value.trim()) {
    alert('请先输入 SQL 语句');
    return;
  }
  
  // 清空画布
  graph.clearCells();
  
  try {
    const result = parseSQL(sql.value);
    console.log('[GENERATE] Parsed result:', result);
    renderERDiagram(result.tables, result.foreignKeys);
  } catch (error) {
    console.error('Error parsing SQL:', error);
    alert('SQL 解析失败，请检查语法');
  }
};

const renderERDiagram = (tables: Table[], foreignKeys: ForeignKey[]) => {
  if (!graph) return;
  
  // 彻底清空画布
  graph.clearCells();
  
  const entityWidth = 180;
  const entityHeight = 50;
  const attributeWidth = 100;
  const attributeHeight = 35;
  const relationWidth = 100;
  const relationHeight = 60;
  
  const entitySpacingX = 400;
  const entitySpacingY = 350;
  const attributeSpacing = 70;
  
  const cols = Math.ceil(Math.sqrt(tables.length));
  
  const entityPositions: Map<string, { x: number; y: number }> = new Map();
  
  tables.forEach((table, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const centerX = col * entitySpacingX + 200;
    const centerY = row * entitySpacingY + 180;
    
    entityPositions.set(table.name, { x: centerX, y: centerY });
    
    graph!.addNode({
      id: `entity-${table.name}`,
      x: centerX - entityWidth / 2,
      y: centerY - entityHeight / 2,
      width: entityWidth,
      height: entityHeight,
      shape: 'rect',
      attrs: {
        body: {
          fill: '#dbeafe',
          stroke: '#2563eb',
          strokeWidth: 2,
          rx: 0,
          ry: 0,
        },
        label: {
          text: table.name,
          fill: '#1e40af',
          fontSize: 16,
          fontWeight: 'bold',
          textAnchor: 'middle',
          textVerticalAnchor: 'middle',
        },
      },
      ports: {
        groups: {
          top: {
            position: 'top',
            attrs: { circle: { r: 4, magnet: true, stroke: '#2563eb', fill: '#fff' } },
          },
          bottom: {
            position: 'bottom',
            attrs: { circle: { r: 4, magnet: true, stroke: '#2563eb', fill: '#fff' } },
          },
          left: {
            position: 'left',
            attrs: { circle: { r: 4, magnet: true, stroke: '#2563eb', fill: '#fff' } },
          },
          right: {
            position: 'right',
            attrs: { circle: { r: 4, magnet: true, stroke: '#2563eb', fill: '#fff' } },
          },
        },
        items: [
          { id: `${table.name}-top`, group: 'top' },
          { id: `${table.name}-bottom`, group: 'bottom' },
          { id: `${table.name}-left`, group: 'left' },
          { id: `${table.name}-right`, group: 'right' },
        ],
      },
    });
    
    const pkColumns = table.columns.filter(c => c.isPrimaryKey);
    const otherColumns = table.columns.filter(c => !c.isPrimaryKey);
    const allColumns = [...pkColumns, ...otherColumns];
    
    const totalAttributes = allColumns.length;
    const angleStep = (2 * Math.PI) / Math.max(totalAttributes, 1);
    const radius = 160;
    
    allColumns.forEach((column, attrIndex) => {
      const angle = -Math.PI / 2 + attrIndex * angleStep;
      const attrX = centerX + radius * Math.cos(angle);
      const attrY = centerY + radius * Math.sin(angle);
      
      const isPK = column.isPrimaryKey;
      const attrId = `attr-${table.name}-${column.name}`;
      
      graph!.addNode({
        id: attrId,
        x: attrX - attributeWidth / 2,
        y: attrY - attributeHeight / 2,
        width: attributeWidth,
        height: attributeHeight,
        shape: 'rect',
        attrs: {
          body: {
            fill: isPK ? '#fef3c7' : '#f3f4f6',
            stroke: isPK ? '#d97706' : '#6b7280',
            strokeWidth: isPK ? 2 : 1,
            rx: 20,
            ry: 20,
          },
          label: {
            text: column.name,
            fill: isPK ? '#92400e' : '#374151',
            fontSize: 11,
            textAnchor: 'middle',
            textVerticalAnchor: 'middle',
          },
        },
        ports: {
          groups: {
            top: {
              position: 'top',
              attrs: { circle: { r: 4, magnet: true, stroke: '#2563eb', fill: '#fff' } },
            },
            bottom: {
              position: 'bottom',
              attrs: { circle: { r: 4, magnet: true, stroke: '#2563eb', fill: '#fff' } },
            },
            left: {
              position: 'left',
              attrs: { circle: { r: 4, magnet: true, stroke: '#2563eb', fill: '#fff' } },
            },
            right: {
              position: 'right',
              attrs: { circle: { r: 4, magnet: true, stroke: '#2563eb', fill: '#fff' } },
            },
          },
          items: [
            { id: `${attrId}-top`, group: 'top' },
            { id: `${attrId}-bottom`, group: 'bottom' },
            { id: `${attrId}-left`, group: 'left' },
            { id: `${attrId}-right`, group: 'right' },
          ],
        },
      });
      
      const dx = attrX - centerX;
      const dy = attrY - centerY;
      let entityPort, attrPort;
      
      if (Math.abs(dx) > Math.abs(dy)) {
        entityPort = dx > 0 ? `${table.name}-right` : `${table.name}-left`;
        attrPort = dx > 0 ? `${attrId}-left` : `${attrId}-right`;
      } else {
        entityPort = dy > 0 ? `${table.name}-bottom` : `${table.name}-top`;
        attrPort = dy > 0 ? `${attrId}-top` : `${attrId}-bottom`;
      }
      
      graph!.addEdge({
        source: { cell: `entity-${table.name}`, port: entityPort },
        target: { cell: attrId, port: attrPort },
        connectionPoint: {
          name: 'boundary',
          args: {
            strict: true,
            useComputedGeometry: true,
          },
        },
        attrs: {
          line: {
            stroke: '#9ca3af',
            strokeWidth: 1,
          },
        },
      });
    });
  });
  
  foreignKeys.forEach((fk, index) => {
    const sourcePos = entityPositions.get(fk.sourceTable);
    const targetPos = entityPositions.get(fk.targetTable);
    
    if (!sourcePos || !targetPos) return;
    
    const sourceOnLeft = sourcePos.x < targetPos.x;
    const sourceOnTop = sourcePos.y < targetPos.y;
    
    const sourcePort = sourceOnTop ? `${fk.sourceTable}-bottom` : `${fk.sourceTable}-top`;
    const targetPort = sourceOnTop ? `${fk.targetTable}-top` : `${fk.targetTable}-bottom`;
    
    graph!.addEdge({
      source: { cell: `entity-${fk.sourceTable}`, port: sourcePort },
      target: { cell: `entity-${fk.targetTable}`, port: targetPort },
      connectionPoint: {
        name: 'boundary',
        args: {
          strict: true,
          useComputedGeometry: true,
        },
      },
      router: {
        name: 'manhattan',
        args: {
          padding: 10,
        },
      },
      connector: {
        name: 'rounded',
        args: {
          radius: 10,
        },
      },
      attrs: {
        line: {
          stroke: '#db2777',
          strokeWidth: 2,
          targetMarker: {
            name: 'block',
            width: 12,
            height: 8,
          },
          sourceMarker: '',
        },
      },
      labels: [
        {
          position: 0.1,
          attrs: {
            text: {
              text: 'N',
              fill: '#db2777',
              fontSize: 12,
              fontWeight: 'bold',
            },
          },
        },
        {
          position: 0.9,
          attrs: {
            text: {
              text: '1',
              fill: '#db2777',
              fontSize: 12,
              fontWeight: 'bold',
            },
          },
        },
      ],
    });
  });
};

const zoomIn = () => {
  if (!graph) return;
  const currentScale = graph.zoom();
  graph.zoomTo(Math.min(currentScale + 0.2, 3));
};

const zoomOut = () => {
  if (!graph) return;
  const currentScale = graph.zoom();
  graph.zoomTo(Math.max(currentScale - 0.2, 0.3));
};

const resetZoom = () => {
  if (!graph) return;
  graph.zoomTo(1);
  graph.centerContent();
};

const exportToPDF = async () => {
  if (!graphContainer.value) return;
  
  try {
    const canvas = await html2canvas(graphContainer.value, {
      scale: 2,
      backgroundColor: '#ffffff',
    });
    
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
    });
    
    const imgWidth = 280;
    const pageHeight = 210;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    
    let heightLeft = imgHeight;
    let position = 0;
    
    pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;
    
    while (heightLeft >= 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
    }
    
    pdf.save('er-diagram.pdf');
  } catch (error) {
    console.error('Error exporting PDF:', error);
    alert('导出 PDF 失败');
  }
};

const openTranslationManager = () => {
  showTranslationManager.value = true;
};

const closeTranslationManager = () => {
  showTranslationManager.value = false;
  newEnglish.value = '';
  newChinese.value = '';
};

const addUserTranslation = () => {
  if (!newEnglish.value.trim() || !newChinese.value.trim()) {
    alert('请输入英文和中文翻译');
    return;
  }
  translator.addUserTranslation(newEnglish.value, newChinese.value);
  newEnglish.value = '';
  newChinese.value = '';
  alert('已添加翻译：' + newEnglish.value + ' → ' + newChinese.value);
};

const userTranslations = translator.getUserTranslations();
const userTranslationCount = Object.keys(userTranslations).length;

const clearUserTranslations = () => {
  if (confirm('确定要清空所有自定义翻译吗？此操作不可恢复。')) {
    translator.clearUserDict();
    alert('已清空所有自定义翻译');
  }
};

onMounted(() => {
  nextTick(() => {
    if (graphContainer.value) {
      graph = new Graph({
        container: graphContainer.value,
        autoResize: true,
        grid: {
          visible: true,
          type: 'dot',
          args: {
            color: '#e5e7eb',
            thickness: 1,
          },
        },
        panning: true,
        mousewheel: {
          enabled: true,
          zoomAtMousePosition: true,
          minScale: 0.3,
          maxScale: 3,
          factor: 1.1,
        },
        selecting: {
          enabled: true,
          rubberband: true,
          showNodeSelectionBox: true,
          modifiers: ['ctrl'],
        },
        snapline: true,
        keyboard: true,
        clipboard: true,
        node: {
          movable: true,
        },
        connecting: {
          anchor: 'center',
          connectionPoint: 'anchor',
          allowBlank: false,
        },
      });
    }
  });
});
</script>

<template>
  <div class="flex flex-col h-screen bg-gray-50">
    <header class="bg-white shadow-sm border-b border-gray-200 px-6 py-4">
      <div class="flex items-center justify-between">
        <h1 class="text-2xl font-bold text-gray-800">SQL 转 E-R 图工具</h1>
        <div class="flex items-center gap-4">
          <button 
            @click="openTranslationManager"
            class="px-4 py-2 bg-indigo-500 text-white rounded-lg text-sm font-medium hover:bg-indigo-600 transition-colors"
            title="管理自定义翻译"
          >
            📚 翻译管理 ({{ userTranslationCount }})
          </button>
          <div class="flex gap-4 text-sm text-gray-600">
            <span class="flex items-center gap-1">
              <span class="w-4 h-3 bg-blue-200 border-2 border-blue-600"></span> 实体 (表)
            </span>
            <span class="flex items-center gap-1">
              <span class="w-4 h-3 rounded-full bg-gray-200 border border-gray-500"></span> 属性 (字段)
            </span>
            <span class="flex items-center gap-1">
              <span class="w-8 h-0.5 bg-pink-600"></span> 外键关联
            </span>
          </div>
        </div>
      </div>
    </header>
    
    <div class="flex flex-1 overflow-hidden">
      <div class="w-2/5 flex flex-col border-r border-gray-200 bg-white">
        <div class="p-4 border-b border-gray-200 flex gap-3 items-center justify-between">
          <h2 class="text-sm font-semibold text-gray-700">SQL 输入</h2>
          <div class="flex gap-2">
            <button 
              @click="loadSampleSQL"
              class="px-4 py-2 bg-blue-500 text-white rounded-lg text-sm font-medium hover:bg-blue-600 transition-colors"
              title="加载英文示例"
            >
              英文示例
            </button>
            <button 
              @click="loadChineseSampleSQL"
              class="px-4 py-2 bg-cyan-500 text-white rounded-lg text-sm font-medium hover:bg-cyan-600 transition-colors"
              title="加载中文示例"
            >
              中文示例
            </button>
            <button 
              @click="convertToChinese"
              class="px-4 py-2 bg-orange-500 text-white rounded-lg text-sm font-medium hover:bg-orange-600 transition-colors"
              title="将英文表名和字段名转换为中文"
            >
              转换为中文
            </button>
            <button 
              @click="generateER"
              class="px-4 py-2 bg-green-500 text-white rounded-lg text-sm font-medium hover:bg-green-600 transition-colors"
            >
              生成 E-R 图
            </button>
          </div>
        </div>
        <div class="flex-1 p-4">
          <textarea 
            v-model="sql"
            class="w-full h-full resize-none border border-gray-300 rounded-lg p-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="在此粘贴您的 CREATE TABLE 语句..."
          ></textarea>
        </div>
      </div>
      
      <div class="w-3/5 flex flex-col bg-white">
        <div class="p-4 border-b border-gray-200 flex gap-3 items-center justify-between">
          <h2 class="text-sm font-semibold text-gray-700">E-R 图预览</h2>
          <div class="flex gap-2">
            <button 
              @click="zoomIn"
              class="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200 transition-colors"
              title="放大"
            >
              🔍+
            </button>
            <button 
              @click="zoomOut"
              class="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200 transition-colors"
              title="缩小"
            >
              🔍-
            </button>
            <button 
              @click="resetZoom"
              class="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200 transition-colors"
              title="重置"
            >
              ↺
            </button>
            <button 
              @click="exportToPDF"
              class="px-4 py-2 bg-purple-500 text-white rounded-lg text-sm font-medium hover:bg-purple-600 transition-colors"
            >
              导出 PDF
            </button>
          </div>
        </div>
        <div class="flex-1 overflow-hidden relative">
          <div ref="graphContainer" class="w-full h-full"></div>
          <div class="absolute bottom-4 right-4 bg-white/80 backdrop-blur-sm px-3 py-2 rounded-lg border border-gray-200 text-xs text-gray-600">
            滚轮 缩放 | 拖拽 平移 | Ctrl + 框选 多选
          </div>
        </div>
      </div>
    </div>
    
    <!-- 翻译管理弹窗 -->
    <div v-if="showTranslationManager" class="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div class="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[80vh] overflow-hidden">
        <div class="p-6 border-b border-gray-200 flex items-center justify-between">
          <h3 class="text-lg font-semibold text-gray-800">📚 翻译管理</h3>
          <button 
            @click="closeTranslationManager"
            class="text-gray-400 hover:text-gray-600 transition-colors"
          >
            ✕
          </button>
        </div>
        
        <div class="p-6 overflow-y-auto max-h-[60vh]">
          <div class="mb-6">
            <h4 class="text-sm font-medium text-gray-700 mb-3">添加新翻译</h4>
            <div class="flex gap-3">
              <input 
                v-model="newEnglish"
                type="text"
                placeholder="英文术语"
                class="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <input 
                v-model="newChinese"
                type="text"
                placeholder="中文翻译"
                class="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button 
                @click="addUserTranslation"
                class="px-4 py-2 bg-indigo-500 text-white rounded-lg text-sm font-medium hover:bg-indigo-600 transition-colors"
              >
                添加
              </button>
            </div>
          </div>
          
          <div class="mb-4 flex items-center justify-between">
            <h4 class="text-sm font-medium text-gray-700">已添加的翻译 ({{ userTranslationCount }})</h4>
            <button 
              @click="clearUserTranslations"
              class="px-3 py-1 bg-red-100 text-red-600 rounded-lg text-xs font-medium hover:bg-red-200 transition-colors"
            >
              清空全部
            </button>
          </div>
          
          <div class="border border-gray-200 rounded-lg overflow-hidden">
            <div class="bg-gray-50 px-4 py-2 text-xs font-medium text-gray-600 grid grid-cols-2">
              <span>英文</span>
              <span>中文</span>
            </div>
            <div class="max-h-48 overflow-y-auto">
              <div 
                v-for="(chinese, english) in userTranslations" 
                :key="english"
                class="px-4 py-2 border-t border-gray-100 grid grid-cols-2 text-sm"
              >
                <span class="text-gray-700">{{ english }}</span>
                <span class="text-gray-600">{{ chinese }}</span>
              </div>
              <div v-if="userTranslationCount === 0" class="px-4 py-8 text-center text-gray-400 text-sm">
                暂无自定义翻译
              </div>
            </div>
          </div>
          
          <div class="mt-4 p-3 bg-blue-50 rounded-lg">
            <p class="text-xs text-blue-700">
              💡 提示：添加自定义翻译后，点击"转换为中文"按钮时会优先使用您的自定义翻译。
            </p>
          </div>
        </div>
        
        <div class="p-4 border-t border-gray-200 bg-gray-50 flex justify-end">
          <button 
            @click="closeTranslationManager"
            class="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-300 transition-colors"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
