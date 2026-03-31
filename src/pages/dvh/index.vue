<template>
  <div class="dvh-container flex w-full h-full bg-[#333] text-gray-300 font-sans">
    <!-- 左侧：ECharts 画布区域 -->
    <div class="flex-grow h-full relative" ref="chartContainer"></div>

    <!-- 右侧：结构列表 -->
    <div class="w-64 h-full bg-[#2b2b2b] border-l border-[#444] flex flex-col">
      <div class="p-3 font-bold text-sm border-b border-[#444] text-gray-200">
        Structures
      </div>
      <div class="flex-grow overflow-y-auto overflow-x-hidden p-2 custom-scrollbar">
        <div
            v-for="item in structures"
            :key="item.name"
            class="flex items-center p-1.5 hover:bg-[#3d3d3d] rounded cursor-pointer select-none text-xs"
            @click="toggleSeries(item)"
        >
          <!-- 眼睛图标 -->
          <div class="w-5 h-5 flex items-center justify-center mr-2 text-gray-400 hover:text-white" :class="{ 'opacity-30': !item.visible }">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path v-if="item.visible" d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
              <circle v-if="item.visible" cx="12" cy="12" r="3"></circle>

              <path v-if="!item.visible" d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
              <line v-if="!item.visible" x1="1" y1="1" x2="23" y2="23"></line>
            </svg>
          </div>
          <!-- 颜色块 -->
          <div class="w-3 h-3 rounded-sm mr-2 flex-shrink-0" :style="{ backgroundColor: item.color, opacity: item.visible ? 1 : 0.3 }"></div>
          <!-- 名称 -->
          <span class="truncate" :class="{ 'text-gray-500': !item.visible }">{{ item.name }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import {ref, onMounted, onUnmounted, markRaw, shallowRef} from 'vue';
import * as echarts from 'echarts';

// 生成模拟的 DVH 数据，加入 index 使其产生差异化
const generateDVHData = (type: 'PTV' | 'OAR' | 'NORMAL', index: number, maxDose = 6000) => {
  const data: [number, number][] = [];
  // 利用 index 制造一些随机偏移，使不同曲线看起来不一样
  const offset = index * 200;
  const steepOffset = index * 50;

  if (type === 'PTV') {
    // PTV: 处方剂量前保持高体积，然后陡降
    const doseTarget = 5000 - offset;
    for (let i = 0; i <= maxDose + 1000; i += 20) {
      if (i < doseTarget) {
        data.push([i, 100]);
      } else if (i < doseTarget + 500) {
        // 缓坡
        data.push([i, 100 - (i - doseTarget) * (20 / 500)]);
      } else if (i < doseTarget + 800 + steepOffset) {
        // 陡坡
        const val = 80 - (i - (doseTarget + 500)) * (80 / (300 + steepOffset));
        data.push([i, val > 0 ? val : 0]);
      } else {
        data.push([i, 0]);
      }
    }
  } else if (type === 'OAR') {
    // 敏感器官: 剂量越小体积越大，随剂量快速下降
    const dropRate1 = 70 / (1000 + offset);
    const dropRate2 = 25 / (2000 + offset);
    for (let i = 0; i <= maxDose; i += 20) {
      if (i < 1000 + offset) {
        data.push([i, 100 - i * dropRate1]);
      } else if (i < 3000 + offset * 2) {
        const val = 30 - (i - (1000 + offset)) * dropRate2;
        data.push([i, val > 0 ? val : 0]);
      } else if (i < 4500 + offset * 2) {
        const val = 5 - (i - (3000 + offset * 2)) * (5 / 1500);
        data.push([i, val > 0 ? val : 0]);
      } else {
        data.push([i, 0]);
      }
    }
  } else {
    // 普通组织: 平缓下降
    const decay = 1500 + index * 300;
    for (let i = 0; i <= maxDose; i += 20) {
      const vol = 100 * Math.exp(-i / decay);
      data.push([i, vol > 0.1 ? vol : 0]);
    }
  }
  return data;
};

export default {
  name: 'DvhWorkspace',
  setup() {
    const chartContainer = ref<HTMLElement | null>(null);
    let chartInstance: echarts.ECharts | null = null;
    let resizeObserver: ResizeObserver | null = null;

    // 定义结构数据
    const structures = ref([
      {name: 'PTV_ALN', color: '#ff3b30', visible: true, type: 'PTV'},
      {name: 'PTV_CW', color: '#ff9500', visible: true, type: 'PTV'},
      {name: 'Lung_R', color: '#4cd964', visible: true, type: 'OAR'},
      {name: 'Lung_L', color: '#5ac8fa', visible: true, type: 'OAR'},
      {name: 'Heart', color: '#007aff', visible: false, type: 'OAR'}, // 默认隐藏
      {name: 'SpinalCanal', color: '#5856d6', visible: true, type: 'NORMAL'},
      {name: 'Esophagus', color: '#ff2d55', visible: true, type: 'NORMAL'},
      {name: 'Liver', color: '#a2845e', visible: false, type: 'NORMAL'}, // 默认隐藏
      {name: 'Skin', color: '#ffcc00', visible: true, type: 'NORMAL'}
    ].map((s, index) => ({
      ...s,
      data: generateDVHData(s.type as 'PTV' | 'OAR' | 'NORMAL', index)
    })));

    // 获取 ECharts 的 Series 配置
    const getSeries = () => {
      return structures.value.map(item => ({
        name: item.name,
        type: 'line',
        showSymbol: false,
        // 添加这个配置，增大折线的鼠标触发范围，即使没直接点在1px的线上也能触发 hover 和 tooltip
        lineStyle: {
          width: 2
        },
        data: item.data,
        itemStyle: {
          color: item.color
        },
        emphasis: {
          focus: 'series',
          lineStyle: {
            width: 4
          }
        }
      }));
    };

    // 初始化图表
    const initChart = () => {
      if (!chartContainer.value) return;
      
      chartInstance = markRaw(echarts.init(chartContainer.value));

      // 用于记录当前悬浮的是哪一条折线
      let hoveredSeriesName = '';

      chartInstance.on('mouseover', { seriesType: 'line' }, (params: any) => {
        hoveredSeriesName = params.seriesName;
      });

      chartInstance.on('mouseout', { seriesType: 'line' }, () => {
        hoveredSeriesName = '';
      });

      const option: echarts.EChartsOption = {
        backgroundColor: '#333333',
        grid: {
          left: '50px',
          right: '30px',
          top: '30px',
          bottom: '40px',
          containLabel: false
        },
        // 十字准星全局配置
        tooltip: {
          trigger: 'axis', // 必须使用 axis 才能在折线图背景上随处触发并显示十字准星
          triggerEvent: true, // 允许触发事件
          axisPointer: {
            type: 'cross',
            crossStyle: {
              color: '#888',
              type: 'solid'
            },
            label: {
              backgroundColor: '#555',
              formatter: (params) => {
                if (params.axisDimension === 'x') {
                  return `Dose: ${Math.round(params.value as number)}`;
                } else {
                  return `Vol: ${Number(params.value).toFixed(1)}%`;
                }
              }
            }
          },
          backgroundColor: 'rgba(50, 50, 50, 0.8)',
          borderColor: '#666',
          textStyle: {
            color: '#fff',
            fontSize: 12
          },
          formatter: function (params: any) {
            if (!params || !params.length) return '';
            
            // 如果用户鼠标准确停在了某条折线上（触发了 mouseover），
            // 那么我们只显示这一条的数据
            if (hoveredSeriesName) {
              const target = params.find((p: any) => p.seriesName === hoveredSeriesName);
              if (target) {
                const colorMarker = `<span style="display:inline-block;margin-right:5px;border-radius:10px;width:10px;height:10px;background-color:${target.color};"></span>`;
                return `
                  <div style="font-weight:bold;margin-bottom:4px;">${target.seriesName}</div>
                  ${colorMarker} Dose: ${Math.round(target.value[0])} cGy<br/>
                  ${colorMarker} Vol: ${target.value[1].toFixed(2)} %
                `;
              }
            }
            
            // 如果鼠标只是在画布空白处移动（显示十字准星但没碰到线），
            // 此时默认不显示任何 tooltip 框，或者显示全部，或者只显示十字准星上的坐标。
            // 为了完全符合需求：“只提示当前悬浮的的这个折线的名称”，没碰到线时返回空即可隐藏 tooltip 框。
            return '';
          }
        },
        // 提供一个空 legend，用于内部控制显隐，但不显示在图表上
        legend: {
          show: false,
          data: structures.value.map(s => s.name),
          selected: structures.value.reduce((acc, curr) => {
            acc[curr.name] = curr.visible;
            return acc;
          }, {} as Record<string, boolean>)
        },
        xAxis: {
          type: 'value',
          name: 'Dose(cGy)',
          nameLocation: 'middle',
          nameGap: 25,
          nameTextStyle: {
            color: '#999'
          },
          min: 0,
          max: 'dataMax',
          axisLine: {
            lineStyle: {
              color: '#555'
            }
          },
          splitLine: {
            show: true,
            lineStyle: {
              color: '#444'
            }
          },
          axisLabel: {
            color: '#999'
          }
        },
        yAxis: {
          type: 'value',
          name: 'Volume(%)',
          nameLocation: 'middle',
          nameGap: 35,
          nameTextStyle: {
            color: '#999'
          },
          min: 0,
          max: 100,
          axisLine: {
            lineStyle: {
              color: '#555'
            }
          },
          splitLine: {
            show: true,
            lineStyle: {
              color: '#444'
            }
          },
          axisLabel: {
            color: '#999'
          }
        },
        // 支持鼠标拖动和缩放
        dataZoom: [
          {
            type: 'inside',
            xAxisIndex: 0,
            filterMode: 'none'
          },
          {
            type: 'inside',
            yAxisIndex: 0,
            filterMode: 'none'
          }
        ],
        series: getSeries()
      };

      chartInstance.setOption(option);
    };

    // 切换折线显示/隐藏
    const toggleSeries = (item: typeof structures.value[0]) => {
      item.visible = !item.visible;
      if (chartInstance) {
        chartInstance.dispatchAction({
          type: 'legendToggleSelect',
          name: item.name
        });
      }
    };

    onMounted(() => {
      // 监听容器大小变化，解决 v-show 初始宽高为 0 的问题
      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const {width, height} = entry.contentRect;
          if (width > 0 && height > 0) {
            // 如果图表还没初始化，此时初始化
            if (!chartInstance) {
              initChart();
            } else {
              // 否则只调整大小
              chartInstance.resize();
            }
          }
        }
      });
      if (chartContainer.value) {
        resizeObserver.observe(chartContainer.value);
      }
    });

    onUnmounted(() => {
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      if (chartInstance) {
        chartInstance.dispose();
      }
    });

    return {
      chartContainer,
      structures,
      toggleSeries
    };
  }
};
</script>

<style scoped lang="scss">
.dvh-container {
  height: calc(100vh - 40px - 50px - 32px - 16px - 20px);
  border: 1px solid #000;
  overflow: hidden;
  border-radius: 8px;

  // 自定义滚动条样式
  .custom-scrollbar {
    &::-webkit-scrollbar {
      width: 6px;
    }

    &::-webkit-scrollbar-track {
      background: #2b2b2b;
    }

    &::-webkit-scrollbar-thumb {
      background: #555;
      border-radius: 3px;
    }

    &::-webkit-scrollbar-thumb:hover {
      background: #777;
    }
  }
}
</style>