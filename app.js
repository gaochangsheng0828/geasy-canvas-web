/*
 * Boot for the standalone canvas.
 *
 * The canvas component is the same React component the DSH plugin used.  Its
 * old entry point expected DSH's ModuleLoader and slot services; this file
 * provides just enough of them to capture the registered main panel and render
 * it into #app.  Everything DSH-specific (credentials, Host server, updater)
 * is replaced by the browser implementations in host.js / files.js / db.js.
 */
(function () {
  'use strict'

  const definition = {}
  window.__ModuleLoader__ = {
    load(def) {
      definition.value = def
    },
  }

  const THEME_KEY = 'geasy-canvas-theme'
  const prefsDefault = {}
  let bootBooted = false

  function applyTheme(mode) {
    if (mode === 'dark') document.body.setAttribute('data-ds-dark-theme', '')
    else document.body.removeAttribute('data-ds-dark-theme')
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', mode === 'dark' ? '#11151d' : '#eef1f6')
  }

  function initialTheme() {
    try {
      const saved = localStorage.getItem(THEME_KEY)
      if (saved === 'dark' || saved === 'light') return saved
    } catch {
      // Storage may be blocked in private windows; fall back to the OS.
    }
    try {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    } catch {
      return 'light'
    }
  }

  const theme = {
    setTheme(mode) {
      const next = mode === 'dark' ? 'dark' : 'light'
      try {
        localStorage.setItem(THEME_KEY, next)
      } catch {
        // Fine: the choice still applies to this page.
      }
      applyTheme(next)
    },
  }

  function setBootError(error) {
    const app = document.getElementById('app')
    if (!app) return
    app.innerHTML = ''
    const box = document.createElement('div')
    box.className = 'gc-boot'
    box.style.padding = '24px'
    box.style.textAlign = 'center'
    box.style.whiteSpace = 'pre-wrap'
    box.textContent = '画布打开失败：' + (error instanceof Error ? error.message : String(error))
    app.appendChild(box)
  }

  /* ------------------------------------------------------------------ *
   * First-run: choose the local image save directory
   * ------------------------------------------------------------------ */

  function installWelcome() {
    const welcome = document.getElementById('gc-welcome')
    const choose = document.getElementById('gc-welcome-choose')
    const info = document.getElementById('gc-welcome-status')
    const error = document.getElementById('gc-welcome-error')
    const skip = document.getElementById('gc-welcome-skip')
    if (welcome === null || choose === null || skip === null || info === null || error === null) return

    const finish = async () => {
      const old = await window.GeasyDB.kvGet('prefs')
      await window.GeasyDB.kvSet('prefs', { ...(old !== null && typeof old === 'object' ? old : {}), onboardingDone: true })
      welcome.hidden = true
    }

    choose.addEventListener('click', async () => {
      error.textContent = ''
      info.textContent = ''
      const supported = window.GeasyFiles?.state?.().supported !== false
      if (!supported) {
        error.textContent = '当前浏览器不支持选择本地文件夹。请改用 Chrome 或 Edge；也可以先在浏览器里使用，稍后到设置里再选。'
        return
      }
      choose.disabled = true
      const label = choose.textContent
      choose.textContent = '请选择文件夹…'
      try {
        await window.GeasyFiles.pickDirectory()
        await window.GeasyDB.requestPersistence()
        await finish()
      } catch (caught) {
        if (caught?.name === 'AbortError') {
          info.textContent = ''
        } else {
          error.textContent = caught instanceof Error ? caught.message : String(caught)
        }
      } finally {
        choose.disabled = false
        choose.textContent = label
      }
    })

    skip.addEventListener('click', () => {
      void finish()
    })

    // The browser picker is best supported when the prompt appears after a
    // user gesture; showing the card is not one, so no auto-open here.
    requestAnimationFrame(() => {
      try {
        if (!choose.disabled) choose.focus({ preventScroll: true })
      } catch {
        // ignore
      }
    })
  }

  async function maybeShowWelcome() {
    try {
      const prefs = await window.GeasyDB.kvGet('prefs')
      const state = window.GeasyFiles.state()
      if (state.selected) return
      if (prefs !== undefined && prefs !== null && prefs.onboardingDone === true) return
      const welcome = document.getElementById('gc-welcome')
      if (welcome === null) return
      if (state.supported === false) {
        const choose = document.getElementById('gc-welcome-choose')
        const skip = document.getElementById('gc-welcome-skip')
        const error = document.getElementById('gc-welcome-error')
        if (choose) {
          choose.disabled = true
          choose.textContent = '不支持选择目录'
        }
        if (skip) skip.textContent = '继续使用'
        if (error) error.textContent = '当前浏览器不支持选择本地目录。'
      }
      welcome.hidden = false
    } catch (error) {
      console.warn('[Geasy canvas] 无法检查首次设置：', error)
    }
  }

  /* ------------------------------------------------------------------ *
   * Usage guide: opened from Settings, and once on the first visit.
   * ------------------------------------------------------------------ */

  const GUIDE_SEEN_KEY = 'geasy-canvas-guide-seen'

  function hideGuide() {
    const guide = document.getElementById('gc-guide')
    if (guide === null) return
    guide.hidden = true
    try {
      window.localStorage.setItem(GUIDE_SEEN_KEY, '1')
    } catch {
      // Storage may be blocked; the guide still works.
    }
  }

  function showGuide() {
    const guide = document.getElementById('gc-guide')
    if (guide === null) return
    guide.hidden = false
    const button = document.getElementById('gc-guide-ok')
    if (button !== null) button.focus({ preventScroll: true })
  }

  function installGuide() {
    const guide = document.getElementById('gc-guide')
    if (guide === null) return
    document.getElementById('gc-guide-close')?.addEventListener('click', hideGuide)
    document.getElementById('gc-guide-ok')?.addEventListener('click', hideGuide)
    guide.addEventListener('pointerdown', (event) => {
      if (event.target === guide) hideGuide()
    })
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && guide.hidden === false) {
        event.preventDefault()
        event.stopPropagation()
        hideGuide()
      }
    }, true)
    window.GeasyShowGuide = showGuide
  }

  function maybeShowGuide() {
    try {
      if (window.localStorage.getItem(GUIDE_SEEN_KEY) === '1') return
    } catch {
      // Storage may be blocked; show the guide anyway.
    }
    showGuide()
  }

  /* ------------------------------------------------------------------ *
   * Service worker update prompt
   * ------------------------------------------------------------------ */

  const updater = {
    async install(registration) {
      const toast = document.getElementById('gc-update-toast')
      const text = document.getElementById('gc-update-text')
      const accept = document.getElementById('gc-update-reload')
      const dismiss = document.getElementById('gc-update-dismiss')
      if (toast === null || text === null || accept === null || dismiss === null) return

      let waiting = null
      let reloading = false
      let lastCheck = 0

      const show = (worker) => {
        waiting = worker
        toast.hidden = false
      }

      accept.addEventListener('click', () => {
        if (waiting !== null) {
          reloading = true
          waiting.postMessage({ type: 'SKIP_WAITING' })
        } else {
          window.location.reload()
        }
      })
      dismiss.addEventListener('click', () => {
        toast.hidden = true
      })

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (reloading) window.location.reload()
      })

      registration.addEventListener('updatefound', () => {
        const installing = registration.installing
        if (installing === null) return
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller !== null) {
            text.textContent = 'Geasy简单画布 有新版本，更新不会清掉本地画布。'
            show(installing)
          }
        })
      })

      if (registration.waiting !== null && navigator.serviceWorker.controller !== null) {
        text.textContent = 'Geasy简单画布 有新版本，更新不会清掉本地画布。'
        show(registration.waiting)
      }

      const activate = (worker) => {
        if (worker === null || worker === undefined) return false
        waiting = worker
        reloading = true
        worker.postMessage({ type: 'SKIP_WAITING' })
        window.setTimeout(() => {
          if (reloading) window.location.reload()
        }, 3000)
        return true
      }

      const check = async (force = false) => {
        if (navigator.onLine === false) return
        if (!force && Date.now() - lastCheck < 60_000) return
        lastCheck = Date.now()
        try {
          await registration.update()
        } catch {
          // Offline or flaky networks are not a user-facing error here.
        }
      }

      const installingWorker = async () => {
        if (registration.waiting !== null) return registration.waiting
        const installing = registration.installing
        if (installing === null) return null
        return await new Promise((resolve) => {
          let done = false
          const finish = (value) => {
            if (done) return
            done = true
            window.clearTimeout(timer)
            installing.removeEventListener('statechange', onChange)
            resolve(value)
          }
          const onChange = () => {
            if (installing.state === 'installed') finish(installing)
            else if (installing.state === 'redundant') finish(null)
          }
          const timer = window.setTimeout(() => finish(null), 8000)
          installing.addEventListener('statechange', onChange)
          onChange()
        })
      }

      const applyUpdate = async () => {
        if (waiting !== null) return activate(waiting)
        await check(true)
        if (waiting !== null) return activate(waiting)
        const worker = await installingWorker()
        return activate(worker)
      }

      window.GeasyUpdater = { check, applyUpdate, hasWaiting: () => waiting !== null }
      window.addEventListener('online', () => void check())
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void check()
      })
      // Let the initial paint finish before asking the network.
      setTimeout(() => void check(), 1500)
      setInterval(() => {
        if (document.visibilityState === 'visible') void check()
      }, 30 * 60 * 1000)
    },
  }

  async function installServiceWorker() {
    if (!('serviceWorker' in navigator)) return
    if (!window.isSecureContext) {
      console.warn('[Geasy canvas] Service Worker 需要 HTTPS 或 localhost；当前页面不会离线缓存。')
      return
    }
    try {
      const registration = await navigator.serviceWorker.register('./sw.js')
      await updater.install(registration)
    } catch (error) {
      console.warn('[Geasy canvas] Service Worker 注册失败（不影响在线使用）：', error)
    }
  }

  /* ------------------------------------------------------------------ *
   * Boot
   * ------------------------------------------------------------------ */

  async function boot() {
    if (bootBooted) return
    bootBooted = true
    try {
      applyTheme(initialTheme())
      await window.GeasyHost.init()
      await window.GeasyFiles.init()
      const def = definition.value
      if (def === undefined) throw new Error('画布模块没有加载。')
      if (typeof def.factory !== 'function') throw new Error('画布模块格式不对。')

      const plugin = def.factory((name) => {
        if (name === 'react') return window.React
        if (name === 'react-dom') return window.ReactDOM
        throw new Error(`未打包的依赖：${name}`)
      })

      const registered = {}
      const ctx = {
        get(name) {
          if (name === 'theme') return theme
          return undefined
        },
        effect(fn) {
          try {
            return fn()
          } catch (error) {
            console.error('[Geasy canvas] effect 失败：', error)
            return undefined
          }
        },
        slots: {
          inject(_name, fn) {
            return fn()
          },
          register(spec, component) {
            registered[spec.name] = { spec, component }
            return () => {
              delete registered[spec.name]
            }
          },
        },
      }

      plugin.apply(ctx)
      const main = registered.main?.component
      if (typeof main !== 'function') throw new Error('画布主面板没有注册。')
      const app = document.getElementById('app')
      app.innerHTML = ''
      const root = ReactDOM.createRoot(app)
      root.render(React.createElement(main, {}))
      window.GeasyRoot = root

      installWelcome()
      await maybeShowWelcome()
      installGuide()
      maybeShowGuide()
      void installServiceWorker()
    } catch (error) {
      console.error('[Geasy canvas] 启动失败：', error)
      setBootError(error)
    }
  }

  // The shared single-file build has no manifest file next to it. Give the
  // browser an inline install manifest so its normal "install app" flow can
  // create a desktop shortcut with the DSH plugin icon.
  function installShareManifest() {
    if (document.querySelector('link[rel="manifest"]') !== null) return
    const manifest = {
      name: 'Geasy简单画布',
      short_name: 'Geasy简单画布',
      start_url: window.location.href.split('#')[0],
      display: 'standalone',
      theme_color: '#3c6fd9',
      background_color: '#eef1f6',
      icons: [
        { src: 'https://gaochangsheng0828.github.io/geasy-canvas-web/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'https://gaochangsheng0828.github.io/geasy-canvas-web/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      ],
    }
    const link = document.createElement('link')
    link.rel = 'manifest'
    link.href = 'data:application/manifest+json;charset=utf-8,' + encodeURIComponent(JSON.stringify(manifest))
    document.head.appendChild(link)
  }

  installShareManifest()

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => void boot())
  else setTimeout(() => void boot(), 0)
})()
