<template>
  <div class="grid-component" :style="style">
    <slot></slot>
  </div>
</template>

<script lang="ts">
import {computed} from "vue";

export default {
  name: "grid",
  props: {
    /** 通用 ———————————————————————————————— */
    /** 容器宽度 **/
    width: {
      type: String,
      default: 'auto'
    },
    /** 容器最小宽度 **/
    minWidth: {
      type: String,
      default: 'auto'
    },
    /** 容器高度 **/
    height: {
      type: String,
      default: 'auto'
    },
    /** 容器最小高度 **/
    minHeight: {
      type: String,
      default: 'auto'
    },
    /** 内边距 **/
    padding: {
      type: String,
      default: '0'
    },
    /** 外边距 **/
    margin: {
      type: String,
      default: '0'
    },
    /** grid 布局 ———————————————————————————————— */
    /** 平均排列，每列几行 **/
    rowNum: {
      type: [String, Number],
      default: 1,
    },
    /** 平均排列，每行几列 **/
    colNum: {
      type: [String, Number],
      default: 1,
    },
    /** 自适应排列，每行最小宽度 **/
    rowMin: {
      type: String,
      default: '',
    },
    /** 自适应排列，每列最小宽度 **/
    colMin: {
      type: String,
      default: '',
    },
    /** 不使用平均排列，自定义每列如何布局 **/
    rowTemp: {
      type: String,
      default: '',
    },
    /** 不使用平均排列，自定义每行如何布局 **/
    colTemp: {
      type: String,
      default: '',
    },
    /** 行间隙 **/
    rowGap: {
      type: String,
      default: '0',
    },
    /** 列间隙 **/
    colGap: {
      type: String,
      default: '0',
    },
    /** 子元素，行占比 **/
    rowSpan: {
      type: [String, Number],
      default: 1,
    },
    /** 子元素，行开始 **/
    rowStart: {
      type: [String, Number],
      default: 'auto',
    },
    /** 子元素，列占比 **/
    colSpan: {
      type: [String, Number],
      default: 1,
    },
    /** 子元素，列开始 **/
    colStart: {
      type: [String, Number],
      default: 'auto',
    },
    /** 水平对齐方式
     * start：对齐单元格的起始边缘。
     * end：对齐单元格的结束边缘。
     * center：单元格内部居中。
     * stretch：拉伸，占满单元格的整个宽度（默认值）。
     **/
    justify: {
      type: String,
      default: 'auto'
    },
    /** 垂直对齐方式
     * start：对齐单元格的起始边缘。
     * end：对齐单元格的结束边缘。
     * center：单元格内部居中。
     * stretch：拉伸，占满单元格的整个宽度（默认值）
     **/
    align: {
      type: String,
      default: 'auto'
    },
    /** 兼容 flex 布局 ———————————————————————————————— */
    /** 占比 **/
    flex: {
      type: [Number, String],
      default: 'none'
    },
  },
  setup(props, {emit}) {
    const style: any = computed(() => {
      const {
        width, minWidth, height, minHeight, padding, margin,
        rowNum, colNum, rowMin, colMin, rowTemp, colTemp, rowGap, colGap,
        rowSpan, rowStart, colSpan, colStart,
        justify, align,
        flex
      } = props
      const gridTemplateRows = rowTemp ? rowTemp : rowMin === '' ? `repeat(${rowNum},1fr)` : `repeat(auto-fill, minmax(${rowMin}, 1fr))`,
          gridTemplateColumns = colTemp ? colTemp : colMin === '' ? `repeat(${colNum},1fr)` : `repeat(auto-fill, minmax(${colMin}, 1fr))`

      //子元素占比，pc端模式，根据start与span
      let gridRow: string | number, gridColumn: string | number
      gridRow = rowStart === 'auto' ? `span ${rowSpan}` : `${rowStart} / span ${rowSpan}`
      gridColumn = colStart === 'auto' ? `span ${colSpan}` : `${colStart} / span ${colSpan}`
      return {
        width,
        minWidth,
        height,
        minHeight,
        padding,
        margin,
        gridTemplateRows,
        gridTemplateColumns,
        gridGap: `${rowGap} ${colGap}`,//行间隙 列间隙
        gridRow,
        gridColumn,
        justifyItems: justify,
        alignItems: align,
        flex,
      }
    })
    return {
      style
    }
  },
}
</script>

<style scoped lang="scss">
.grid-component {
  display: grid;
}
</style>
