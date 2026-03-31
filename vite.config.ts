import {ConfigEnv, loadEnv, defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
import {resolve} from 'path';
import WindiCSS from 'vite-plugin-windicss'

const pathResolve = (dir: string): any => {
    return resolve(__dirname, dir);
};
const alias: Record<string, string> = {
    //配置后可使用@作为src
    '@': pathResolve('src'),
};

const viteConfig = defineConfig((mode: ConfigEnv) => {
    return {
        plugins: [
            vue(),
            WindiCSS()
        ],
        resolve: {alias},
        // 服务器配置
        server: {
            host: '0.0.0.0',
            // port: env.VITE_PORT as unknown as number,
            open: true,
            // ssr: false,
            terserOptions: {
                // 生产环境移除console
                compress: {
                    drop_console: true,
                    drop_debugger: true,
                },
            },
            //设置代理
            proxy: {
                // [env.VITE_API_BASE]: {
                //     target: env.VITE_API_HTTP_URL,
                //     ws: false,
                //     changeOrigin: true,
                //     rewrite: (path) => path.replace(env.VITE_API_BASE, ''),
                // },
            }
        },
        build: {
            outDir: 'dist',
            sourcemap: false,
            chunkSizeWarningLimit: 1500,
            rollupOptions: {
                output: {
                    entryFileNames: `assets/[name].${new Date().getTime()}.js`,
                    chunkFileNames: `assets/[name].${new Date().getTime()}.js`,
                    assetFileNames: `assets/[name].${new Date().getTime()}.[ext]`,
                    compact: true,
                    manualChunks: {
                        vue: ['vue', 'vue-router'],
                        echarts: ['echarts'],
                    },
                },
            },
        },
        css: {
            preprocessorOptions: {
                css: {
                    charset: false
                },
                scss: {
                    api: 'modern-compiler'
                },
            }
        },
        define: {
            __VUE_I18N_LEGACY_API__: JSON.stringify(false),
            __VUE_I18N_FULL_INSTALL__: JSON.stringify(false),
            __INTLIFY_PROD_DEVTOOLS__: JSON.stringify(false),
        },
    }
})
export default viteConfig
