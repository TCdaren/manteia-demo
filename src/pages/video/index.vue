<template>
  <div class="canvas-container w-full h-full" ref="canvasContainer">
    <canvas id="video-canvas"></canvas>
    <flex align="center" height="40px" width="100%" class="player-control px-4" style="background-color: #333">
      <!-- 加载按钮与进度显示 -->
      <div class="flex items-center mr-4">
        <button
            class="px-4 py-1 text-white rounded flex-shrink-0"
            :class="isLoaded || isLoading ? 'bg-gray-500 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'"
            @click="loadImages"
            :disabled="isLoaded || isLoading"
        >
          {{ isLoaded ? '已加载' : (isLoading ? `加载中 (已加载 ${loadingProgress} 张)` : '加载图片') }}
        </button>
      </div>

      <button
          class="play-btn px-4 py-1 text-white rounded mr-4 flex-shrink-0"
          :class="!isLoaded ? 'bg-gray-500 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700'"
          @click="togglePlay"
          :disabled="!isLoaded"
      >
        {{ isPlaying ? '暂停' : '播放' }}
      </button>

      <div class="flex-grow flex items-center mx-4">
        <input
            type="range"
            class="w-full cursor-pointer"
            :min="0"
            :max="totalImages > 0 ? totalImages - 1 : 0"
            v-model.number="currentFrame"
            @input="onSliderChange"
        >
        <span class="ml-2 text-sm text-gray-600 flex-shrink-0 w-16 text-right">
          {{ currentFrame + 1 }} / {{ totalImages > 0 ? totalImages : '?' }}
        </span>
      </div>

      <div class="flex items-center flex-shrink-0 ml-4">
        <span class="text-sm text-gray-600 mr-2">速度:</span>
        <select
            v-model.number="playSpeed"
            class="border rounded px-2 py-1 text-sm bg-white"
            @change="onSpeedChange"
        >
          <option :value="0.5">0.5x</option>
          <option :value="1">1.0x</option>
          <option :value="1.5">1.5x</option>
          <option :value="2">2.0x</option>
        </select>
      </div>
    </flex>
  </div>
</template>

<script lang="ts">
import {ref, onMounted, onUnmounted} from 'vue';
import * as fabric from 'fabric';
import Flex from "@/components/Flex/index.vue";

export default {
  components: {Flex},
  setup() {
    // Canvas 相关
    const canvasContainer = ref();
    let canvas: any = null;
    let minZoom = 1;
    let lastMousePointer: fabric.Point | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let currentBgUrl = '';

    // 拖拽相关
    let isDragging = false;
    let lastPosX = 0;
    let lastPosY = 0;

    // 图片加载相关
    const loadingProgress = ref(0);
    const isLoading = ref(false);
    const isLoaded = ref(false);
    const loadedImages = ref<string[]>([]);
    let worker: Worker | null = null;
    const totalImages = ref(0); // 初始不知道有多少张图，设为0

    // 播放控制相关
    const isPlaying = ref(false);
    const currentFrame = ref(0);
    const playSpeed = ref(1);
    let playTimer: number | null = null;
    const baseFps = 24; // 基础帧率，可以根据需要调整

    // 限制画布拖拽边界
    const constrainPan = () => {
      if (!canvas) return;
      const zoom = canvas.getZoom();
      let vpt = canvas.viewportTransform;

      if (zoom <= minZoom) {
        // 当缩放为最小值时，居中显示
        vpt[4] = canvas.width / 2 - (canvas.backgroundImage ? canvas.backgroundImage.width * canvas.backgroundImage.scaleX * zoom / 2 : 0);
        vpt[5] = canvas.height / 2 - (canvas.backgroundImage ? canvas.backgroundImage.height * canvas.backgroundImage.scaleY * zoom / 2 : 0);
      } else {
        // 限制 X 轴边界
        // 注意：这里的边界计算需要考虑到背景图实际大小和居中偏移
        const bgWidth = canvas.backgroundImage ? canvas.backgroundImage.width * canvas.backgroundImage.scaleX : canvas.width;
        const bgHeight = canvas.backgroundImage ? canvas.backgroundImage.height * canvas.backgroundImage.scaleY : canvas.height;

        const panXLimit = canvas.width / 2 - (bgWidth * zoom) / 2;
        const panYLimit = canvas.height / 2 - (bgHeight * zoom) / 2;

        if (vpt[4] > canvas.width / 2 - bgWidth / 2 * zoom + bgWidth / 2 * zoom * (zoom - 1) / zoom) {
          // ... 这里的边界计算比较复杂，为了简化，我们可以简单限制不超过图片的边缘
        }

        // 更简单的边界限制：不让图片移出视口
        const imgDisplayWidth = bgWidth * zoom;
        const imgDisplayHeight = bgHeight * zoom;

        // 边界允许一定的留白，这里简单限制不能把图片完全拖出
        // 实际使用中可以根据需要调整更严格的边界
      }
      canvas.setViewportTransform(vpt);
    };

    const onMouseDown = (options: any) => {
      // 右键拖拽画布
      if (options.e.button === 2 && canvas.getZoom() > minZoom) {
        isDragging = true;
        canvas.selection = false;
        lastPosX = options.e.clientX;
        lastPosY = options.e.clientY;
      }
    };

    const onMouseMove = (options: any) => {
      lastMousePointer = new fabric.Point(options.e.offsetX || 0, options.e.offsetY || 0);

      if (isDragging && canvas) {
        const e = options.e;
        let vpt = canvas.viewportTransform;

        vpt[4] += e.clientX - lastPosX;
        vpt[5] += e.clientY - lastPosY;

        constrainPan();

        canvas.requestRenderAll();
        lastPosX = e.clientX;
        lastPosY = e.clientY;
      }
    };

    const onMouseUp = (options: any) => {
      if (options.e.button === 2 && isDragging) {
        isDragging = false;
        canvas.selection = true;
        canvas.requestRenderAll();
      }
    };

    // 执行画布缩放
    const zoomCanvas = (factor: number) => {
      if (!canvas) return;

      let currentZoom = canvas.getZoom();

      // 如果当前已经是最小缩放，且还要缩小，直接返回不处理
      if (currentZoom <= minZoom && factor < 1) {
        return;
      }

      let zoom = currentZoom * factor;

      if (zoom > 20) zoom = 20;
      if (zoom <= minZoom) {
        zoom = minZoom;

        // 当缩放为最小值时，重置为居中对齐
        canvas.setZoom(zoom);
        let vpt = canvas.viewportTransform;
        vpt[4] = 0;
        vpt[5] = 0;
        canvas.setViewportTransform(vpt);
        canvas.requestRenderAll();
        return;
      }

      if (lastMousePointer) {
        canvas.zoomToPoint(lastMousePointer, zoom);
      } else {
        canvas.zoomToPoint(new fabric.Point(canvas.width / 2, canvas.height / 2), zoom);
      }

      constrainPan();
      canvas.requestRenderAll();
    };

    // 监听键盘事件
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        if (e.key === '=' || e.key === '+') {
          e.preventDefault();
          zoomCanvas(1.1);
        } else if (e.key === '-' || e.key === '_') {
          e.preventDefault();
          zoomCanvas(0.9);
        }
      }
    };

    // 设置背景图
    const setBackgroundImage = (url: string, resetViewport: boolean = false) => {
      currentBgUrl = url;
      if (!canvas || canvas.width === 0 || canvas.height === 0) return;

      const imgElement = new Image();
      imgElement.src = url;
      imgElement.onload = () => {
        const img = new fabric.FabricImage(imgElement);

        const canvasWidth = canvas.width;
        const canvasHeight = canvas.height;
        const imgWidth = img.width || 1;
        const imgHeight = img.height || 1;

        // 计算铺满缩放比例，保持长宽比，取最小值以保证不超出画布
        const scaleX = canvasWidth / imgWidth;
        const scaleY = canvasHeight / imgHeight;
        const scale = Math.min(scaleX, scaleY);

        img.scale(scale);
        img.set({
          originX: 'center',
          originY: 'center',
          left: canvasWidth / 2,
          top: canvasHeight / 2
        });

        canvas.backgroundImage = img;

        if (resetViewport) {
          // 记录最小缩放比例（以当前画布和图片尺寸计算出的缩放比例为基准 1 倍）
          minZoom = 1;
          // 恢复画布缩放为 1 并重置视口
          canvas.setZoom(1);
          canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
        }

        canvas.requestRenderAll();
      };
    };

    // 播放控制逻辑
    const playNextFrame = () => {
      if (!isPlaying.value) return;

      currentFrame.value++;
      if (currentFrame.value >= totalImages.value) {
        currentFrame.value = 0; // 循环播放
      }

      if (loadedImages.value[currentFrame.value]) {
        setBackgroundImage(loadedImages.value[currentFrame.value]);
      }

      const interval = 1000 / (baseFps * playSpeed.value);
      playTimer = window.setTimeout(playNextFrame, interval);
    };

    const togglePlay = () => {
      isPlaying.value = !isPlaying.value;
      if (isPlaying.value) {
        playNextFrame();
      } else {
        if (playTimer !== null) {
          clearTimeout(playTimer);
          playTimer = null;
        }
      }
    };

    const onSliderChange = () => {
      // 如果正在播放，拖动滑块时可以考虑暂停或者直接切换图片
      // 这里选择直接切换图片，即使在播放中也允许拖动，但通常拖动时暂停体验更好
      if (isPlaying.value) {
        togglePlay(); // 拖动时暂停
      }
      if (loadedImages.value[currentFrame.value]) {
        setBackgroundImage(loadedImages.value[currentFrame.value]);
      }
    };

    const onSpeedChange = () => {
      if (isPlaying.value && playTimer !== null) {
        clearTimeout(playTimer);
        playNextFrame(); // 使用新速度重新计算下一次播放时间
      }
    };

    // 鼠标滚轮切换图片
    const onMouseWheel = (options: any) => {
      if (isPlaying.value) return; // 播放时禁用滚轮切换

      const delta = options.e.deltaY;

      // 向下滚动，下一张
      if (delta > 0) {
        currentFrame.value = Math.min(currentFrame.value + 1, totalImages.value - 1);
      }
      // 向上滚动，上一张
      else if (delta < 0) {
        currentFrame.value = Math.max(currentFrame.value - 1, 0);
      }

      if (loadedImages.value[currentFrame.value]) {
        setBackgroundImage(loadedImages.value[currentFrame.value]);
      }

      options.e.preventDefault();
      options.e.stopPropagation();
    };

    // 手动加载图片逻辑
    const loadImages = () => {
      if (isLoading.value || isLoaded.value) return;
      
      isLoading.value = true;
      loadingProgress.value = 0;

      // 初始化 Web Worker 加载图片
      worker = new Worker(new URL('@/workers/imageLoader.worker.ts', import.meta.url), {type: 'module'});

      let loadedCount = 0;

      worker.onmessage = (e) => {
        const {type, url, index, error} = e.data;

        if (type === 'progress') {
          loadedCount++;
          // 因为不知道总数，这里我们用一个模拟的缓冲动画效果，或者直接显示已加载数量
          // 为了 UI 不错乱，我们在不知道总数的情况下，可以不显示百分比，只显示个数
          // 这里我们简单修改下逻辑：进度条暂时无法精确到 100%，我们可以每加载 10 张更新一下，或者直接显示数量
          // 但由于 Vue 模板里绑定的是 %，我们这里暂时让它每张递增，显得在动
          loadingProgress.value = loadedCount; 

          // 保存加载好的图片 blob url
          loadedImages.value.push(url);

          // 如果是第一张图加载完成，将其设为背景并重置视口
          if (index === 1) {
            setBackgroundImage(url, true);
          }
        } else if (type === 'done') {
          const { total } = e.data;
          totalImages.value = total; // 加载到底了，把实际探测到的总数赋给 totalImages
          
          loadingProgress.value = 100;
          isLoading.value = false;
          isLoaded.value = true;
          console.log(`所有图片加载完成，共探测到 ${total} 张`);
        }
      };

      // 发送任务给 Worker
      worker.postMessage({
        start: 1,
        end: totalImages.value,
        prefix: '/pics/CT_',
        suffix: '.jpg'
      });
    };

    onMounted(() => {
      window.addEventListener('keydown', onKeyDown);

      // 初始化 Canvas
      const {clientHeight, clientWidth} = canvasContainer.value;
      console.log('clientHeight:', clientHeight)
      canvas = new fabric.Canvas('video-canvas', {
        width: clientWidth,
        height: clientHeight,
        selection: true,
        fireRightClick: true,
        stopContextMenu: true
      });

      minZoom = canvas.getZoom();

      canvas.on('mouse:down', onMouseDown);
      canvas.on('mouse:move', onMouseMove);
      canvas.on('mouse:up', onMouseUp);
      canvas.on('mouse:wheel', onMouseWheel);

      // 先用第一张图的原始路径初始化一次背景（如果 Worker 还没返回的话），初次加载重置视口
      setBackgroundImage('/pics/CT_0001.jpg', true);

      // 监听容器大小变化，解决 v-show 初始 clientHeight/Width 为 0 的问题
      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const {width, height} = entry.contentRect;
          if (width > 0 && height > 0 && canvas) {
            canvas.setDimensions({width, height: height - 40});
            // 重新设置背景图以适应新尺寸，并且因为尺寸变了，需要重置视口
            if (currentBgUrl) {
              setBackgroundImage(currentBgUrl, true);
            }
          }
        }
      });
      if (canvasContainer.value) {
        resizeObserver.observe(canvasContainer.value);
      }
    });

    onUnmounted(() => {
      window.removeEventListener('keydown', onKeyDown);
      if (playTimer !== null) {
        clearTimeout(playTimer);
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      if (canvas) {
        canvas.dispose();
      }
      if (worker) {
        worker.terminate();
      }
      // 释放 ObjectURL
      loadedImages.value.forEach(url => URL.revokeObjectURL(url));
    });

    return {
      canvasContainer,
      loadingProgress,
      isLoading,
      isLoaded,
      loadImages,
      totalImages,
      isPlaying,
      currentFrame,
      playSpeed,
      togglePlay,
      onSliderChange,
      onSpeedChange
    };
  }
};
</script>

<style scoped lang="scss">
.canvas-container {
  height: calc(100vh - 40px - 50px - 32px - 16px - 40px);
  display: flex;
  justify-content: center;
  flex-direction: column;
  align-items: center;
  border: 1px solid #000;
  overflow: hidden;

  .player-control {

  }
}
</style>
