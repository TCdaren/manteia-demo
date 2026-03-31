import {defineStore} from 'pinia';

export const useTagConfig = defineStore('tagConfig', {
    state: (): TagConfig => ({
        visitedViews: [],
        cachedViews: [],
    }),
    actions: {
        addView(view: any) {
            this.addVisitedView(view)
            this.addCachedView(view)
        },
        addVisitedView(view: any) {
            if (this.visitedViews.some(v => v.path === view.path)) return
            this.visitedViews.push(
                Object.assign({}, view, {
                    title: view.meta.title || 'no-name'
                })
            )
        },
        addCachedView(view: any) {
            if (this.cachedViews.includes(view.name)) return
            if (!view.meta.noCache) {
                this.cachedViews.push(view.name)
            }
        },
        delView(view: any) {
            return new Promise(resolve => {
                this.delVisitedView(view)
                this.delCachedView(view)
                resolve({
                    visitedViews: [...this.visitedViews],
                    cachedViews: [...this.cachedViews]
                })
            })
        },
        delVisitedView(view: any) {
            for (let [i, v] of this.visitedViews.entries()) {
                if (v.path === view.path) {
                    this.visitedViews.splice(i, 1)
                    break
                }
            }
        },
        delCachedView(view: any) {
            const index = this.cachedViews.indexOf(view.name)
            index > -1 && this.cachedViews.splice(index, 1)
        },
        delOthersViews(view: any) {
            return new Promise(resolve => {
                this.delOthersVisitedViews(view)
                this.delOtherCachedViews(view)
                resolve({
                    visitedViews: [...this.visitedViews],
                    cachedViews: [...this.cachedViews]
                })
            })
        },
        delOthersVisitedViews(view: any) {
            this.visitedViews = this.visitedViews.filter(v => {
                return v.meta.affix || v.path === view.path
            })
        },
        delOtherCachedViews(view: any) {
            const index = this.cachedViews.indexOf(view.name)
            if (index > -1) {
                this.cachedViews = this.cachedViews.slice(index, index + 1)
            } else {
                this.cachedViews = []
            }
        },
        delAllViews() {
            return new Promise(async (resolve, reject) => {
                try {
                    this.delAllVisitedViews()
                    this.delAllCachedViews()
                    resolve({
                        visitedViews: [...this.visitedViews],
                        cachedViews: [...this.cachedViews]
                    })
                } catch (err) {
                    reject(err)
                }

            })
        },
        delAllVisitedViews() {
            this.visitedViews = this.visitedViews.filter(tag => tag.meta.affix)
        },
        delAllCachedViews() {
            this.cachedViews = []
        },
        updateVisitedView(view: any) {
            if (view != null) {
                for (let v of this.visitedViews) {
                    if (v.path === view.path) {
                        v = Object.assign(v, view)
                        break
                    }
                }
            }
        },
    }
})