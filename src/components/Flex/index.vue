<template>
  <div :style="style">
    <slot></slot>
  </div>
</template>

<script lang="ts">
import {computed} from "vue";

export default {
  name: "flex",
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
    /** 容器最大宽度 **/
    maxWidth: {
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
    /** 容器最大高度 **/
    maxHeight: {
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
    /** flex 布局 ———————————————————————————————— */
    /** 是否开启 inline-flex **/
    inline: {
      type: Boolean,
      default: false
    },
    /** 主轴方向 **/
    column: {
      type: Boolean,
      default: false
    },
    /** 占比 **/
    flex: {
      type: [Number, String],
      default: 'none'
    },
    /** 主轴对齐方式 **/
    justify: {
      type: String,
      default: 'start'
    },
    /** 次轴对齐方式 **/
    align: {
      type: String,
      default: 'start'
    },
    /** 可否换行 **/
    wrap: {
      type: Boolean,
      default: false
    },
    /** 兼容 Grid 布局 ———————————————————————————————— */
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
  },
  setup(props, {emit}) {
    const style: any = computed(() => {
      const {
        width, minWidth, maxWidth, height, minHeight, maxHeight, padding, margin,
        inline, column, flex, justify, align, wrap,
        rowSpan, colSpan, rowStart, colStart
      } = props

      //子元素占比，pc端模式，根据start与span
      let gridRow: string | number, gridColumn: string | number
      gridRow = rowStart === 'auto' ? `span ${rowSpan}` : `${rowStart} / span ${rowSpan}`
      gridColumn = colStart === 'auto' ? `span ${colSpan}` : `${colStart} / span ${colSpan}`
      return {
        display: inline ? 'inline-flex' : 'flex',
        width,
        minWidth,
        maxWidth,
        height,
        minHeight,
        maxHeight,
        padding,
        margin,
        flexDirection: column ? 'column' : 'row',
        flex,
        justifyContent: justify,
        alignItems: align,
        flexWrap: wrap ? 'wrap' : 'no-wrap',
        gridRow,
        gridColumn,
      }
    })
    return {
      style
    }
  }
}
</script>

<style scoped lang="scss">
</style>
