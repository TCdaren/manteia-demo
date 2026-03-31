<template>
  <button v-if="route.path!=='/home'" class="position-button" @click="goBack">返回</button>
  <router-view/>
</template>
<script lang="ts">
import router from "@/router";
import { useRoute } from 'vue-router'

export default {
  setup(props, {emit}) {
    const route=useRoute()
    const goBack = () => {
      router.push('/home')
    }
    return {
      goBack,
      route
    }
  },
}
</script>

<style lang="scss">
html, body, #app {
  margin: 0;
  height: 100vh;
  width: 100vw;
  background-color: var(--el-fill-color);
  color: var(--el-text-color-primary);
  overflow: hidden;
  //background-color: var(--color-fill-2);
  //color: var(--color-text-1);
}
.position-button{
  position: absolute;
  right: 0;
  top: 0;
  background-color: aliceblue;
}
</style>
