<template>
  <div class="w-full h-full p-5 bg-white relative">
    <!-- Tabs Header -->
    <div class="flex border-b border-gray-200 items-center">
      <!-- 说明按钮 -->
      <div 
        class="px-4 py-2 mr-2 bg-blue-50 text-blue-600 rounded cursor-pointer hover:bg-blue-100 transition-colors text-sm font-medium border border-blue-200"
        @click.stop="showInfo = !showInfo"
      >
        说明
      </div>
      
      <!-- 说明弹窗 -->
      <div v-if="showInfo" class="absolute top-16 left-5 bg-black/80 text-green-400 font-mono text-sm p-4 rounded z-50 border border-green-500/30 max-w-md shadow-xl backdrop-blur-sm" @click.stop>
        <div class="font-bold text-white mb-1">勾画：</div>
        <div class="mb-3 text-white/90">利用铅笔、刷子、橡皮进行勾画操作。<br>快捷键ctrl+放大画布，ctrl-缩小画布，右键拖动画布。</div>
        
        <div class="font-bold text-white mb-1">切片浏览：</div>
        <div class="mb-3 text-white/90">快捷键同勾画页面。<br>加载图片后可鼠标轮流切换图片，方便用户操作，也可选择速度播放，或直接滑动。</div>
        
        <div class="font-bold text-white mb-1">DVH曲线：</div>
        <div class="mb-3 text-white/90">可鼠标放大缩小拖动，右侧为图例。</div>
        
        <div class="font-bold text-white mb-1">3D模型：</div>
        <div class="mb-1 text-white/90">渲染一个3D模型。</div>
      </div>

      <div
          v-for="(tab, index) in tabs"
          :key="index"
          class="px-6 py-3 cursor-pointer select-none transition-colors duration-300 relative"
          :class="activeTab === index ? 'text-blue-600 font-medium' : 'text-gray-500 hover:text-gray-800'"
          @click="activeTab = index"
      >
        {{ tab }}
        <!-- Active Indicator -->
        <div
            v-if="activeTab === index"
            class="absolute bottom-0 left-0 w-full h-0.5 bg-blue-600"
        ></div>
      </div>
    </div>

    <!-- Tabs Content -->
    <div class="mt-4 p-4 rounded-lg min-h-[600px]" style="background-color: #2e302f">
      <div v-show="activeTab === 0" class="tab-pane h-full">
        <CanvasWorkspace/>
      </div>
      <div v-show="activeTab === 1" class="tab-pane">
        <VideoWorkspace/>
      </div>
      <div v-show="activeTab === 2" class="tab-pane h-full">
        <DvhWorkspace/>
      </div>
      <div v-show="activeTab === 3" class="tab-pane h-full">
        <ThreeWorkspace/>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import {ref, onMounted, onUnmounted} from 'vue';
import CanvasWorkspace from '@/pages/canvas/index.vue';
import VideoWorkspace from '@/pages/video/index.vue';
import DvhWorkspace from '@/pages/dvh/index.vue';
import ThreeWorkspace from '@/pages/three/index.vue';

export default {
  components: {
    CanvasWorkspace,
    VideoWorkspace,
    DvhWorkspace,
    ThreeWorkspace
  },
  setup() {
    // 定义标签页
    const tabs = ['勾画', '切片浏览', 'DVH曲线', '3D模型展示'];
    // 当前激活的标签页索引
    const activeTab = ref(0);
    
    // 说明弹窗显示状态
    const showInfo = ref(false);
    const closeInfo = () => {
      showInfo.value = false;
    };

    onMounted(() => {
      window.addEventListener('click', closeInfo);
    });

    onUnmounted(() => {
      window.removeEventListener('click', closeInfo);
    });

    return {
      tabs,
      activeTab,
      showInfo,
      closeInfo
    };
  }
};
</script>

<style scoped lang="scss">
.tab-pane {
  animation: fadeIn 0.3s ease-in-out;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(5px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
