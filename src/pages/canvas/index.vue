<template>
  <div class="canvas-container w-full h-full" ref="canvasContainer">
    <canvas id="canvas"></canvas>
    <grid margin="0 10px" width="50px" row-gap="10px">
      <button class="tool" :class="{ active: currentMode === 'mouse' }" @click="setMode('mouse')">鼠标</button>
      <button class="tool" :class="{ active: currentMode === 'pencil' }" @click="setMode('pencil')">铅笔</button>
      <div>
        <button class="tool w-full" :class="{ active: currentMode === 'brush' }" @click="setMode('brush')">刷子</button>
        <div v-if="currentMode === 'brush'" class="brush-settings">
          <label>{{ brushSize }}</label>
          <input type="range" v-model.number="brushSize" min="5" max="50" step="1" @input="updateBrushSize" />
        </div>
      </div>
      <div>
        <button class="tool w-full" :class="{ active: currentMode === 'eraser' }" @click="setMode('eraser')">橡皮</button>
        <div v-if="currentMode === 'eraser'" class="brush-settings">
          <label>{{ eraserSize }}</label>
          <input type="range" v-model.number="eraserSize" min="5" max="50" step="1" @input="updateEraserSize" />
        </div>
      </div>
    </grid>
  </div>
</template>

<script lang="ts">
import {onMounted, onUnmounted, ref} from 'vue';
import * as fabric from 'fabric';
import * as turf from '@turf/turf';
import bgImageUrl from '@/assets/勾画靶区.png';
import Grid from "@/components/Grid/index.vue";


export default {
  components: {Grid},
  setup() {
    const canvasContainer = ref()
    let canvas: any = null;
    let minZoom = 1;

    // 当前整体工具模式: 'mouse' (鼠标/框选模式) 或 'pencil' (多边形打点模式) 或 'brush' (涂抹模式)
    const currentMode = ref('mouse');

    // 笔刷设置
    const brushSize = ref(20);
    const updateBrushSize = () => {
      if (canvas && currentMode.value === 'brush') {
        canvas.freeDrawingBrush.width = brushSize.value;
      }
    };

    // 橡皮设置
    const eraserSize = ref(20);
    const updateEraserSize = () => {
      if (canvas && currentMode.value === 'eraser') {
        if (canvas.freeDrawingBrush && 'width' in canvas.freeDrawingBrush) {
          canvas.freeDrawingBrush.width = eraserSize.value;
        }
      }
    };

    const setMode = (mode: string) => {
      currentMode.value = mode;
      if (!canvas) return;

      if (mode === 'mouse') {
        // 鼠标模式：允许框选，允许多边形被选中，清空未画完的多边形
        canvas.isDrawingMode = false;
        canvas.selection = true;
        canvas.forEachObject((obj: any) => {
          if (obj.type === 'polygon') {
            obj.selectable = true;
            obj.evented = true;
          }
        });
        // 清理未完成的绘制
        if (points.length > 0) {
          clearTempPolygon();
          canvas.requestRenderAll();
        }
      } else if (mode === 'pencil') {
        // 铅笔模式：禁止框选，禁止选中已有的多边形
        canvas.isDrawingMode = false;
        canvas.selection = false;
        canvas.discardActiveObject();
        if (isEditMode) exitEditMode();
        canvas.forEachObject((obj: any) => {
          if (obj.type === 'polygon') {
            obj.selectable = false;
            obj.evented = false;
          }
        });
        canvas.requestRenderAll();
      } else if (mode === 'brush') {
        // 刷子模式：开启自由绘制，禁止选中已有对象
        canvas.isDrawingMode = true;
        canvas.selection = false;
        canvas.discardActiveObject();
        if (isEditMode) exitEditMode();
        canvas.forEachObject((obj: any) => {
          if (obj.type === 'polygon') {
            obj.selectable = false;
            obj.evented = false;
          }
        });
        
        // 配置自由绘制的笔刷
        canvas.freeDrawingBrush = new fabric.PencilBrush(canvas);
        canvas.freeDrawingBrush.color = 'rgba(0, 255, 255, 0.5)';
        canvas.freeDrawingBrush.width = brushSize.value;
        canvas.requestRenderAll();
      } else if (mode === 'eraser') {
        // 橡皮模式：使用白色半透明笔刷模拟擦除，通过 Turf.js 实现真正的多边形布尔差集
        canvas.isDrawingMode = true;
        canvas.selection = false;
        canvas.discardActiveObject();
        if (isEditMode) exitEditMode();
        
        canvas.forEachObject((obj: any) => {
          if (obj.type === 'polygon') {
            obj.selectable = false;
            obj.evented = false;
            obj.erasable = true;
          }
        });

        canvas.freeDrawingBrush = new fabric.PencilBrush(canvas);
        canvas.freeDrawingBrush.color = 'rgba(255, 255, 255, 0.8)';
        canvas.freeDrawingBrush.width = eraserSize.value;
        canvas.requestRenderAll();
      }
    };

    // 多边形绘制状态
    let points: any[] = [];
    let lines: any[] = [];
    let activeLine: any = null;
    let circles: any[] = [];

    // 鼠标当前所在位置，用于以鼠标为中心缩放
    let lastMousePointer: fabric.Point | null = null;

    // 编辑模式状态
    let isEditMode = false;
    let editCircles: any[] = [];
    let activePolygon: any = null;

    // --- 拖拽画布状态 ---
    let isDragging = false;
    let lastPosX = 0;
    let lastPosY = 0;

    // 限制画布拖拽边界
    const constrainPan = () => {
      if (!canvas) return;
      const zoom = canvas.getZoom();
      let vpt = canvas.viewportTransform;
      
      if (zoom <= 1) {
        vpt[4] = 0;
        vpt[5] = 0;
      } else {
        // 限制 X 轴边界
        if (vpt[4] > 0) {
          vpt[4] = 0;
        } else if (vpt[4] < canvas.width * (1 - zoom)) {
          vpt[4] = canvas.width * (1 - zoom);
        }

        // 限制 Y 轴边界
        if (vpt[5] > 0) {
          vpt[5] = 0;
        } else if (vpt[5] < canvas.height * (1 - zoom)) {
          vpt[5] = canvas.height * (1 - zoom);
        }
      }
      canvas.setViewportTransform(vpt);
    };

    // 清理正在绘制的多边形临时对象
    const clearTempPolygon = () => {
      lines.forEach(line => canvas?.remove(line));
      circles.forEach(circle => canvas?.remove(circle));
      if (activeLine) canvas?.remove(activeLine);
      points = [];
      lines = [];
      circles = [];
      activeLine = null;
    };

    // 添加多边形点
    const addPoint = (options: any) => {
      // 只有在铅笔模式下才允许打点
      if (currentMode.value !== 'pencil') return;

      if (isEditMode) return;
      if (options.target && (options.target.type === 'polygon' || options.target.type === 'circle')) return;
      if (!canvas) return;

      const pointer = canvas.getScenePoint ? canvas.getScenePoint(options.e) : canvas.getPointer(options.e);
      const point = new fabric.Point(pointer.x, pointer.y);

      if (points.length > 2) {
        const firstPoint = points[0];
        const dist = Math.sqrt(Math.pow(pointer.x - firstPoint.x, 2) + Math.pow(pointer.y - firstPoint.y, 2));
        if (dist < 10) {
          generatePolygon();
          return;
        }
      }

      points.push(point);

      // 画顶点圆圈
      const circle = new fabric.Circle({
        radius: 4,
        fill: 'blue',
        left: pointer.x,
        top: pointer.y,
        // originX: 'center',
        // originY: 'center',
        hasControls: false,
        hasBorders: false,
        selectable: false,
        evented: false // 禁用事件，避免干扰点击
      });
      circles.push(circle);
      canvas.add(circle);

      // 画固定的线
      if (points.length > 1) {
        const prevPoint = points[points.length - 2];
        const line = new fabric.Line([prevPoint.x, prevPoint.y, pointer.x, pointer.y], {
          strokeWidth: 2,
          fill: '#00ffff',
          stroke: '#00ffff',
          // originX: 'center',
          // originY: 'center',
          selectable: false,
          evented: false
        });
        lines.push(line);
        canvas.add(line);
      }

      // 初始化活动线（跟随鼠标）
      if (activeLine) {
        canvas.remove(activeLine);
      }
      activeLine = new fabric.Line([pointer.x, pointer.y, pointer.x, pointer.y], {
        strokeWidth: 2,
        fill: '#00ffff',
        stroke: '#00ffff',
        // originX: 'center',
        // originY: 'center',
        selectable: false,
        evented: false,
        strokeDashArray: [5, 5] // 虚线
      });
      canvas.add(activeLine);
    };

    const onMouseDown = (options: any) => {
      // 检查是否为右键点击
      if (options.e.button === 2) {
        // 只有在鼠标模式且画布放大的情况下才允许拖拽
        if (currentMode.value === 'mouse' && canvas.getZoom() > 1) {
          isDragging = true;
          canvas.selection = false; // 拖拽时临时关闭框选
          lastPosX = options.e.clientX;
          lastPosY = options.e.clientY;
        }
        return;
      }
      addPoint(options);
    };

    const onMouseUp = (options: any) => {
      if (options.e.button === 2 && isDragging) {
        isDragging = false;
        if (currentMode.value === 'mouse') {
          canvas.selection = true; // 恢复框选
        }
        canvas.requestRenderAll();
      }
    };

    // 监听自由绘制完成事件（松开鼠标后触发）
    const extractPolygonFromPath = (pathObj: any, brushWidth: number) => {
      pathObj.setCoords();
      const bound = pathObj.getBoundingRect();
      const padding = brushWidth + 10;
      
      const offscreenCanvas = document.createElement('canvas');
      offscreenCanvas.width = bound.width + padding * 2;
      offscreenCanvas.height = bound.height + padding * 2;
      const ctx = offscreenCanvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return null;
      
      ctx.translate(-bound.left + padding, -bound.top + padding);
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = brushWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      
      const p2d = new Path2D();
      if (pathObj.path && pathObj.path.length > 0) {
        pathObj.path.forEach((cmd: any) => {
          if (cmd[0] === 'M') p2d.moveTo(cmd[1], cmd[2]);
          else if (cmd[0] === 'L') p2d.lineTo(cmd[1], cmd[2]);
          else if (cmd[0] === 'Q') p2d.quadraticCurveTo(cmd[3], cmd[4], cmd[3], cmd[4]);
          else if (cmd[0] === 'C') p2d.bezierCurveTo(cmd[1], cmd[2], cmd[3], cmd[4], cmd[5], cmd[6]);
        });
      }
      ctx.stroke(p2d);
      ctx.fillStyle = '#000000';
      ctx.fill(p2d);
      
      const imgData = ctx.getImageData(0, 0, offscreenCanvas.width, offscreenCanvas.height);
      const data = imgData.data;
      const width = offscreenCanvas.width;
      const height = offscreenCanvas.height;
      
      const getPixel = (x: number, y: number) => {
        if (x < 0 || x >= width || y < 0 || y >= height) return 0;
        return data[(y * width + x) * 4 + 3];
      };

      let startX = -1, startY = -1;
      let found = false;
      for (let y = 0; y < height && !found; y++) {
        for (let x = 0; x < width && !found; x++) {
          if (getPixel(x, y) > 0) {
            startX = x;
            startY = y;
            found = true;
          }
        }
      }

      if (startX === -1) return null;

      const dirX = [1, 1, 0, -1, -1, -1, 0, 1];
      const dirY = [0, 1, 1, 1, 0, -1, -1, -1];
      
      const outlinePoints: any[] = [];
      let currX = startX;
      let currY = startY;
      let prevDir = 7;
      let stepCount = 0;
      const maxSteps = width * height;

      while (stepCount < maxSteps) {
        outlinePoints.push({
          x: currX + bound.left - padding,
          y: currY + bound.top - padding
        });

        let nextDir = (prevDir + 2) % 8;
        let nextX = currX;
        let nextY = currY;
        let moved = false;

        for (let i = 0; i < 8; i++) {
          const testDir = (nextDir + i) % 8;
          const testX = currX + dirX[testDir];
          const testY = currY + dirY[testDir];

          if (getPixel(testX, testY) > 0) {
            nextX = testX;
            nextY = testY;
            prevDir = (testDir + 4) % 8;
            moved = true;
            break;
          }
        }

        if (!moved || (nextX === startX && nextY === startY)) break;
        currX = nextX;
        currY = nextY;
        stepCount++;
      }

      const simplifiedPoints: any[] = [];
      const sampleStep = Math.max(Math.floor(brushWidth / 2), 5); 
      for (let i = 0; i < outlinePoints.length; i += sampleStep) {
        simplifiedPoints.push(outlinePoints[i]);
      }
      
      if (simplifiedPoints.length > 0) {
        const last = simplifiedPoints[simplifiedPoints.length - 1];
        const first = simplifiedPoints[0];
        const dist = Math.sqrt(Math.pow(last.x - first.x, 2) + Math.pow(last.y - first.y, 2));
        if (dist > sampleStep * 2) {
            simplifiedPoints.push({x: first.x, y: first.y});
        }
      }

      if (simplifiedPoints.length < 3) return null;
      return simplifiedPoints;
    };

    const createFabricPolygon = (pts: any[]) => {
      return new fabric.Polygon(pts, {
        fill: 'rgba(0, 255, 255, 0.3)',
        stroke: '#00ffff',
        strokeWidth: 2,
        objectCaching: false,
        transparentCorners: false,
        cornerColor: 'rgba(102, 153, 255, 0.5)',
        cornerStyle: 'rect',
        erasable: true,
        selectable: true,
        hasBorders: true,
        hasControls: true
      });
    };

    const closeRing = (pts: any[]) => {
      const ring = pts.map(p => [p.x, p.y]);
      const first = ring[0];
      const last = ring[ring.length - 1];
      if (first[0] !== last[0] || first[1] !== last[1]) {
        ring.push([...first]);
      }
      return ring;
    };

    const applyEraserToPolygons = (eraserPoints: any[]) => {
      const eraserRing = closeRing(eraserPoints);
      if (eraserRing.length < 4) return;
      
      let eraserTurfPoly;
      try {
        eraserTurfPoly = turf.polygon([eraserRing]);
      } catch (e) {
        console.error(e);
        return;
      }

      const objects = [...canvas.getObjects('polygon')];
      for (const obj of objects) {
        if (!obj.erasable) continue;
        
        const matrix = obj.calcTransformMatrix();
        const absPoints = obj.points.map((p: any) => {
           return fabric.util.transformPoint(
              new fabric.Point(p.x - obj.pathOffset.x, p.y - obj.pathOffset.y),
              matrix
           );
        });
        
        const objRing = closeRing(absPoints);
        if (objRing.length < 4) continue;
        
        let objTurfPoly;
        try {
           objTurfPoly = turf.polygon([objRing]);
        } catch (e) {
           continue;
        }
        
        let diff;
        try {
          diff = turf.difference(turf.featureCollection([objTurfPoly, eraserTurfPoly]));
        } catch (e) {
          console.error("Turf difference error:", e);
          continue;
        }
        
        if (!diff) {
          canvas.remove(obj);
          continue;
        }
        
        const newPolygons: any[] = [];
        if (diff.geometry.type === 'Polygon') {
          newPolygons.push(diff.geometry.coordinates[0]);
        } else if (diff.geometry.type === 'MultiPolygon') {
          diff.geometry.coordinates.forEach(coords => {
            newPolygons.push(coords[0]);
          });
        }
        
        canvas.remove(obj);
        
        newPolygons.forEach(ring => {
          const pts = ring.slice(0, -1).map((p: number[]) => ({x: p[0], y: p[1]}));
          if (pts.length >= 3) {
            const newPoly = createFabricPolygon(pts);
            canvas.add(newPoly);
          }
        });
      }
    };

    const onPathCreated = (e: any) => {
      if (currentMode.value !== 'brush' && currentMode.value !== 'eraser') return;
      
      const pathObj = e.path;
      const bWidth = currentMode.value === 'brush' ? brushSize.value : eraserSize.value;
      
      const simplifiedPoints = extractPolygonFromPath(pathObj, bWidth);
      canvas.remove(pathObj);

      if (!simplifiedPoints) return;

      if (currentMode.value === 'brush') {
        const polygon = createFabricPolygon(simplifiedPoints);
        canvas.add(polygon);
        canvas.discardActiveObject(); // 刷子画完后不选中
        setMode('mouse');
      } else if (currentMode.value === 'eraser') {
        applyEraserToPolygons(simplifiedPoints);
        canvas.discardActiveObject(); // 橡皮擦完后不选中
        // 橡皮擦完后保留橡皮模式，不自动切换回鼠标模式
        // setMode('mouse'); 
      }
    };

    // 鼠标移动更新活动线及记录位置
    const onMouseMove = (options: any) => {
      // 记录鼠标在视口中的位置，供缩放使用（zoomToPoint 需要视口坐标）
      lastMousePointer = new fabric.Point(options.e.offsetX || 0, options.e.offsetY || 0);

      // --- 新增拖拽画布逻辑 ---
      if (isDragging) {
        const e = options.e;
        let vpt = canvas.viewportTransform;
        
        vpt[4] += e.clientX - lastPosX;
        vpt[5] += e.clientY - lastPosY;
        
        constrainPan(); // 应用边界限制
        
        canvas.requestRenderAll();
        lastPosX = e.clientX;
        lastPosY = e.clientY;
        return; // 拖拽时不再处理后续的多边形虚线逻辑
      }

      // 获取场景坐标，用于多边形活动线的终点
      const scenePointer = canvas.getScenePoint ? canvas.getScenePoint(options.e) : canvas.getPointer(options.e);

      if (currentMode.value !== 'pencil' || isEditMode || !canvas || !activeLine || points.length === 0) return;
      
      activeLine.set({x2: scenePointer.x, y2: scenePointer.y});
      canvas.requestRenderAll();
    };

    // 生成最终的闭合多边形
    const generatePolygon = () => {
      if (!canvas || points.length < 3) return;

      const polygon = createFabricPolygon(points);

      // 清理临时线和点
      clearTempPolygon();

      canvas.add(polygon);
      canvas.discardActiveObject(); // 多边形画完后不选中
      
      // 生成后自动切回鼠标模式
      setMode('mouse');
    };

    // 切换多边形的编辑状态 (双击进入/退出编辑模式)
    const toggleEditMode = () => {
      // 只有在鼠标模式下才允许双击编辑
      if (currentMode.value !== 'mouse') return;

      const target = canvas?.getActiveObject();
      if (!target || target.type !== 'polygon') return;

      if (isEditMode && activePolygon === target) {
        exitEditMode();
      } else {
        enterEditMode(target);
      }
    };

    const enterEditMode = (polygon: any) => {
      if (isEditMode) exitEditMode();

      isEditMode = true;
      activePolygon = polygon;
      // 编辑模式下：关闭多边形自身的交互（控制框、拖拽、选中）
      polygon.selectable = false;
      polygon.evented = false;
      polygon.hasBorders = false;
      polygon.hasControls = false;

      // 提前获取多边形的变换矩阵，避免在循环中重复计算
      const matrix = polygon.calcTransformMatrix();

      // 为多边形的每个顶点生成一个可拖拽的小圆圈
      polygon.points.forEach((point: any, index: number) => {
        // 计算顶点在画布上的绝对坐标
        // 注意：这里的 point.x / point.y 是相对于 polygon.pathOffset 的
        const absPoint = fabric.util.transformPoint(
            new fabric.Point(point.x - polygon.pathOffset.x, point.y - polygon.pathOffset.y),
            matrix
        );

        const circle = new fabric.Circle({
          radius: 6,
          fill: 'blue',
          left: absPoint.x,
          top: absPoint.y,
          originX: 'center',
          originY: 'center',
          hasControls: false,
          hasBorders: false,
          selectable: true,
          // 记录这是哪个多边形的哪个顶点
          polygonRef: polygon,
          pointIndex: index
        });

        editCircles.push(circle);
        canvas.add(circle);
      });

      canvas.requestRenderAll();
    };

    const exitEditMode = () => {
      if (!isEditMode) return;

      if (activePolygon) {
        // 在退出编辑模式前，修正包围盒
        // 我们需要保持多边形的绝对位置不变，同时更新其内部边界
        
        // 1. 获取所有点在画布上的绝对坐标
        const matrix = activePolygon.calcTransformMatrix();
        
        const absolutePoints = activePolygon.points.map((p: any) => {
           return fabric.util.transformPoint(
              new fabric.Point(p.x - activePolygon.pathOffset.x, p.y - activePolygon.pathOffset.y),
              matrix
           );
        });

        // 2. 找到这些绝对坐标的边界（最小和最大 x/y）
        const minX = Math.min(...absolutePoints.map((p: any) => p.x));
        const maxX = Math.max(...absolutePoints.map((p: any) => p.x));
        const minY = Math.min(...absolutePoints.map((p: any) => p.y));
        const maxY = Math.max(...absolutePoints.map((p: any) => p.y));

        // 3. 根据边界重新计算宽高和绝对左上角中心位置
        const width = maxX - minX;
        const height = maxY - minY;
        const left = minX + width / 2;
        const top = minY + height / 2;

        // 4. 重置 points 数组
        const newPoints = absolutePoints.map((p: any) => ({
          x: p.x - minX,
          y: p.y - minY
        }));

        // 5. 应用这些新属性
        activePolygon.set({
          points: newPoints,
          width: width,
          height: height,
          pathOffset: { x: width / 2, y: height / 2 },
          left: left,
          top: top,
          scaleX: 1, 
          scaleY: 1,
          angle: 0,
          skewX: 0,
          skewY: 0,
          flipX: false,
          flipY: false
        });

        // 重新初始化并计算多边形内部缓存
        activePolygon._calcDimensions();
        activePolygon.setCoords();

        // 退出编辑模式：恢复多边形的交互（控制框、拖拽、选中）
        activePolygon.selectable = true;
        activePolygon.evented = true;
        activePolygon.hasBorders = true;
        activePolygon.hasControls = true;
      }

      editCircles.forEach(c => canvas.remove(c));
      editCircles = [];
      isEditMode = false;
      activePolygon = null;

      // 退出编辑模式后取消选中所有元素
      canvas.discardActiveObject();
      canvas.requestRenderAll();
    };

    // 监听顶点圆圈的拖拽事件，实时更新多边形形状
    const onObjectMoving = (e: any) => {
      const target = e.target;
      if (isEditMode && target && target.type === 'circle' && target.polygonRef) {
        const shape = target.polygonRef;
        const index = target.pointIndex;

        // 将圆圈的绝对坐标转换回图形的相对坐标
        const invertedMatrix = fabric.util.invertTransform(shape.calcTransformMatrix());
        const localPoint = fabric.util.transformPoint(
            new fabric.Point(target.left, target.top),
            invertedMatrix
        );

        // 更新多边形的 points
        shape.points[index].x = localPoint.x + shape.pathOffset.x;
        shape.points[index].y = localPoint.y + shape.pathOffset.y;

        canvas.requestRenderAll();
      }
    };

    // 监听点击画布其他区域退出编辑模式
    const onSelectionCleared = () => {
      if (isEditMode) {
        exitEditMode();
      }
    };

    // 执行画布缩放
    const zoomCanvas = (factor: number) => {
      if (!canvas) return;
      
      let zoom = canvas.getZoom();
      zoom *= factor;
      
      // 限制缩放比例范围，最小状态为初始默认画布大小（1倍）
      if (zoom > 20) zoom = 20;
      if (zoom <= 1) {
        zoom = 1;
        // 缩小到默认大小时，重置视口偏移，防止画面跑偏
        canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
        canvas.requestRenderAll();
        return;
      }
      
      // 以鼠标最后所在位置为中心进行缩放
      if (lastMousePointer) {
        canvas.zoomToPoint(lastMousePointer, zoom);
      } else {
        // 如果没有移动过鼠标，则以画布中心为基准
        canvas.zoomToPoint(new fabric.Point(canvas.width / 2, canvas.height / 2), zoom);
      }

      constrainPan(); // 缩放后强制限制边界，防止缩小时内容偏离画布
      canvas.requestRenderAll();
    };

    // 监听键盘事件
    const onKeyDown = (e: KeyboardEvent) => {
      // 处理 Ctrl+ 和 Ctrl- 缩放
      if (e.ctrlKey || e.metaKey) {
        if (e.key === '=' || e.key === '+') {
          e.preventDefault(); // 阻止浏览器默认缩放
          zoomCanvas(1.1); // 放大 10%
          return;
        } else if (e.key === '-' || e.key === '_') {
          e.preventDefault();
          zoomCanvas(0.9); // 缩小 10%
          return;
        }
      }

      if (e.key === 'Escape') {
        // 如果处于编辑模式，则退出编辑模式
        if (isEditMode) {
          exitEditMode();
        }
        // 否则如果正在绘制多边形（有未闭合的点），则清空本次绘制
        else if (points.length > 0) {
          clearTempPolygon();
          canvas.requestRenderAll();
        }
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        // 如果按下了删除键，删除当前选中的对象（多边形）
        // 避免在编辑模式下误删整个多边形（虽然编辑模式下多边形本身不可选，但为了安全起见加个判断）
        if (!isEditMode) {
          const activeObjects = canvas.getActiveObjects();
          if (activeObjects && activeObjects.length > 0) {
            activeObjects.forEach((obj: any) => {
              canvas.remove(obj);
            });
            canvas.discardActiveObject();
            canvas.requestRenderAll();
          }
        }
      }
    };



    onMounted(() => {
      window.addEventListener('keydown', onKeyDown);
      const {clientHeight, clientWidth} = canvasContainer.value


      canvas = new fabric.Canvas('canvas', {
        width: clientWidth - 50 - 20,
        height: clientHeight,
        isDrawingMode: false, // 默认不开启铅笔
        selection: true, // 允许框选和选中对象
        fireRightClick: true, // 允许触发右键事件
        stopContextMenu: true // 阻止默认右键菜单
      });

      minZoom = canvas.getZoom();

      canvas.on('mouse:down', onMouseDown);
      canvas.on('mouse:move', onMouseMove);
      canvas.on('mouse:up', onMouseUp);
      canvas.on('mouse:dblclick', toggleEditMode);
      canvas.on('object:moving', onObjectMoving);
      canvas.on('selection:cleared', onSelectionCleared);
      
      // 监听自由绘制事件
      canvas.on('path:created', onPathCreated);

      // 加载并设置背景图
      const imgElement = new Image();
      imgElement.src = bgImageUrl;
      imgElement.onload = () => {
        const img = new fabric.FabricImage(imgElement);

        // 计算缩放比例，使得图片能够完全覆盖画布（类似 object-fit: cover）
        const canvasWidth = canvas.width;
        const canvasHeight = canvas.height;
        const imgWidth = img.width || 1;
        const imgHeight = img.height || 1;

        const scaleX = canvasWidth / imgWidth;
        const scaleY = canvasHeight / imgHeight;
        // 取最大比例，确保图片能铺满整个画布
        const scale = Math.max(scaleX, scaleY);

        img.scale(scale);

        // 居中显示背景图
        img.set({
          originX: 'center',
          originY: 'center',
          left: canvasWidth / 2,
          top: canvasHeight / 2
        });

        canvas.backgroundImage = img;
        canvas.requestRenderAll();
      };
    });

    onUnmounted(() => {
      window.removeEventListener('keydown', onKeyDown);

      if (canvas) {
        canvas.dispose();
      }
    });

    return {
      canvasContainer,
      currentMode,
      setMode,
      brushSize,
      updateBrushSize,
      eraserSize,
      updateEraserSize
    };
  }
};
</script>

<style scoped lang="scss">
.canvas-container {
  display: flex;
  justify-content: center;
  align-items: center;
  border: 1px solid #000;
  overflow: hidden;
  height: calc(100vh - 40px - 50px - 32px - 16px);

  .brush-settings {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    font-size: 12px;
    //margin-top: 10px;

    input[type="range"] {
      width: 100%;
    }
  }

  .tool {
    padding: 4px 6px;
    border-radius: 4px;
    background-color: #e5e7eb;

    &.active {
      background-color: #888;
      color: #fff;
    }
  }
}
</style>
