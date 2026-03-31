<template>
  <div class="three-container w-full h-full relative flex flex-col bg-[#222]">
    <!-- 控制栏 -->
    <div class="h-10 w-full bg-[#333] flex items-center px-4 shrink-0 shadow-md z-10">
      <button
        class="px-4 py-1 text-white rounded text-sm transition-colors"
        :class="isLoaded || isLoading ? 'bg-gray-500 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'"
        @click="loadModel"
        :disabled="isLoaded || isLoading"
      >
        {{ isLoaded ? '模型已加载' : (isLoading ? `加载中 ${loadingProgress}%` : '加载3D模型') }}
      </button>
      
      <div v-if="errorMsg" class="ml-4 text-red-500 text-sm">
        {{ errorMsg }}
      </div>
    </div>

    <!-- 3D 渲染容器 -->
    <div class="flex-grow w-full relative" ref="canvasContainer">
      <!-- 实时坐标显示 -->
      <div v-if="isLoaded" class="absolute top-4 left-4 bg-black/60 text-green-400 font-mono text-sm p-3 rounded pointer-events-none z-10 border border-green-500/30">
        <div class="font-bold text-white mb-1">Camera Position:</div>
        <div>X: {{ cameraPos.x }}</div>
        <div>Y: {{ cameraPos.y }}</div>
        <div>Z: {{ cameraPos.z }}</div>
        <div class="font-bold text-white mt-2 mb-1">Controls Target:</div>
        <div>X: {{ targetPos.x }}</div>
        <div>Y: {{ targetPos.y }}</div>
        <div>Z: {{ targetPos.z }}</div>
      </div>

      <!-- Loading 遮罩 -->
      <div v-if="isLoading" class="absolute inset-0 flex flex-col items-center justify-center bg-black/50 z-20">
        <div class="w-48 h-2 bg-gray-700 rounded-full overflow-hidden">
          <div class="h-full bg-blue-500 transition-all duration-300" :style="{ width: `${loadingProgress}%` }"></div>
        </div>
        <div class="text-white mt-2 text-sm">正在加载并解析模型数据... {{ loadingProgress }}%</div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { ref, onMounted, onUnmounted, shallowRef } from 'vue';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export default {
  name: 'ThreeWorkspace',
  setup() {
    const canvasContainer = ref<HTMLElement | null>(null);
    const isLoading = ref(false);
    const isLoaded = ref(false);
    const loadingProgress = ref(0);
    const errorMsg = ref('');
    
    // 实时坐标数据
    const cameraPos = ref({ x: '2.97', y: '-249.47', z: '521.23' });
    const targetPos = ref({ x: '-13.74', y: '-115.56', z: '-30.76' });

    // Three.js 核心对象使用 shallowRef 避免被 Vue 的响应式系统劫持，导致性能问题
    const scene = shallowRef<THREE.Scene | null>(null);
    const camera = shallowRef<THREE.PerspectiveCamera | null>(null);
    const renderer = shallowRef<THREE.WebGLRenderer | null>(null);
    const controls = shallowRef<OrbitControls | null>(null);
    let animationFrameId = 0;
    let resizeObserver: ResizeObserver | null = null;
    let worker: Worker | null = null;

    // 初始化 Three.js 基础场景
    const initThreeJs = () => {
      if (!canvasContainer.value) return;

      const width = canvasContainer.value.clientWidth;
      const height = canvasContainer.value.clientHeight;

      // 1. 创建场景
      scene.value = new THREE.Scene();
      // 设置背景色
      scene.value.background = new THREE.Color('#2b2b2b');

      // 2. 创建相机
      camera.value = new THREE.PerspectiveCamera(45, width / height, 0.1, 10000);
      // 根据心脏模型通常的大小，把相机放远一点
      camera.value.position.set(0, 50, 300);

      // 3. 创建渲染器
      renderer.value = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.value.setSize(width, height);
      renderer.value.setPixelRatio(window.devicePixelRatio);
      // 允许阴影
      renderer.value.shadowMap.enabled = true;
      renderer.value.shadowMap.type = THREE.PCFSoftShadowMap;
      canvasContainer.value.appendChild(renderer.value.domElement);

      // 4. 添加控制器 (鼠标拖拽旋转、滚轮缩放)
      controls.value = new OrbitControls(camera.value, renderer.value.domElement);
      controls.value.enableDamping = true; // 开启阻宁感
      controls.value.dampingFactor = 0.05;

      // 5. 添加光源
      // 环境光
      const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
      scene.value.add(ambientLight);

      // 平行光 (模拟太阳光)
      const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
      directionalLight.position.set(100, 200, 100);
      directionalLight.castShadow = true;
      scene.value.add(directionalLight);
      
      // 辅助光源，照亮暗部
      const fillLight = new THREE.DirectionalLight(0xffffff, 0.3);
      fillLight.position.set(-100, -50, -100);
      scene.value.add(fillLight);

      // 6. 开启渲染循环
      animate();
    };

    // 渲染循环
    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      if (controls.value) controls.value.update();
      
      // 更新坐标显示
      if (camera.value && isLoaded.value) {
        cameraPos.value = {
          x: camera.value.position.x.toFixed(2),
          y: camera.value.position.y.toFixed(2),
          z: camera.value.position.z.toFixed(2)
        };
      }
      
      if (controls.value && isLoaded.value) {
        targetPos.value = {
          x: controls.value.target.x.toFixed(2),
          y: controls.value.target.y.toFixed(2),
          z: controls.value.target.z.toFixed(2)
        };
      }

      if (renderer.value && scene.value && camera.value) {
        renderer.value.render(scene.value, camera.value);
      }
    };

    // 处理窗口大小变化
    const onResize = (width: number, height: number) => {
      if (width > 0 && height > 0 && camera.value && renderer.value) {
        camera.value.aspect = width / height;
        camera.value.updateProjectionMatrix();
        renderer.value.setSize(width, height);
      }
    };

    // 点击加载按钮触发
    const loadModel = () => {
      if (isLoading.value || isLoaded.value) return;
      
      isLoading.value = true;
      errorMsg.value = '';
      loadingProgress.value = 0;

      // 初始化 Worker 下载模型文件
      worker = new Worker(new URL('@/workers/modelLoader.worker.ts', import.meta.url), { type: 'module' });

      worker.onmessage = async (e) => {
        const { type, progress, data, error } = e.data;

        if (type === 'progress') {
          // 由于模型文件通常比较大，我们让下载占前 80% 的进度
          loadingProgress.value = Math.floor(progress * 0.8);
        } else if (type === 'done') {
          // Worker 传回来的 data 是一个 ArrayBuffer
          try {
            loadingProgress.value = 85; // 开始解析
            
            // 使用 FBXLoader 解析 ArrayBuffer
            const loader = new FBXLoader();
            // 设置资源路径，以便 FBXLoader 在解析内部材质引用时能找到对应的贴图
            // 假设 fbx 文件内部引用贴图的路径是相对的
            loader.setPath('/heart/'); 
            
            // parse 方法需要 (ArrayBuffer, 基础路径)
            const object = loader.parse(data, '/heart/');
            
            loadingProgress.value = 95; // 解析完成，准备添加到场景

            // 调整模型属性
            object.traverse((child: any) => {
              if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
                
                // 如果模型材质较暗，可以稍微提升亮度
                if (child.material) {
                  // child.material.transparent = true;
                  // child.material.opacity = 0.9;
                  child.material.side = THREE.DoubleSide; // 渲染双面
                }
              }
            });

            // 自动居中并缩放模型以适应视野
            const box = new THREE.Box3().setFromObject(object);
            const center = box.getCenter(new THREE.Vector3());
            const size = box.getSize(new THREE.Vector3());
            
            // 将模型居中
            object.position.x += (object.position.x - center.x);
            object.position.y += (object.position.y - center.y);
            object.position.z += (object.position.z - center.z);
            
            // 将模型添加到场景
            if (scene.value) {
              scene.value.add(object);
            }
            
            // 使用之前记录的完美视角坐标直接还原画面
            if (camera.value && controls.value) {
              // 还原相机位置
              camera.value.position.set(2.97, -249.47, 521.23);
              
              // 还原控制器的焦点（你看向的地方，或者说是模型旋转的中心点）
              // 之前我们自动居中后，target 是 (0,0,0)，但如果你拖拽平移(右键)过，target 也会变
              // 这里我们假设焦点依然在中心附近，或者你可以根据接下来 UI 上的提示记录下 target 的值填入
              controls.value.target.set(-13.74, -115.56, -30.76); 
              
              // 必须调用 update 才能让设置生效
              controls.value.update();
            }

            loadingProgress.value = 100;
            isLoading.value = false;
            isLoaded.value = true;
            
          } catch (err) {
            console.error('FBX 解析失败:', err);
            errorMsg.value = '模型解析失败，请检查文件格式是否正确。';
            isLoading.value = false;
          }
        } else if (type === 'error') {
          console.error('Worker 加载失败:', error);
          errorMsg.value = '网络请求失败，无法加载模型文件。';
          isLoading.value = false;
        }
      };

      // 触发 Worker 去加载 public/heart/heart.fbx
      worker.postMessage({ url: '/heart/heart.fbx' });
    };

    onMounted(() => {
      // 解决 v-show 初始高度为 0 的问题
      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const { width, height } = entry.contentRect;
          if (width > 0 && height > 0) {
            if (!renderer.value) {
              // 只有当容器有实际宽高时才初始化
              initThreeJs();
            } else {
              onResize(width, height);
            }
          }
        }
      });

      if (canvasContainer.value) {
        resizeObserver.observe(canvasContainer.value);
      }
    });

    onUnmounted(() => {
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      if (resizeObserver) resizeObserver.disconnect();
      if (worker) worker.terminate();
      
      // 清理 WebGL 内存
      if (renderer.value) {
        renderer.value.dispose();
        if (canvasContainer.value && renderer.value.domElement) {
          canvasContainer.value.removeChild(renderer.value.domElement);
        }
      }
      if (scene.value) {
        scene.value.traverse((object: any) => {
          if (object.isMesh) {
            object.geometry.dispose();
            if (object.material) {
              if (Array.isArray(object.material)) {
                object.material.forEach((mat: any) => mat.dispose());
              } else {
                object.material.dispose();
              }
            }
          }
        });
      }
    });

    return {
      canvasContainer,
      isLoading,
      isLoaded,
      loadingProgress,
      errorMsg,
      cameraPos,
      targetPos,
      loadModel
    };
  }
};
</script>

<style scoped lang="scss">
.three-container {
  height: calc(100vh - 40px - 50px - 32px - 16px - 20px);
  border: 1px solid #000;
  border-radius: 8px;
  overflow: hidden;
}
</style>