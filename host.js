/*
 * The browser half of the canvas that replaces the DSH Host.
 *
 * The old plugin talked to relative `/image-canvas/*` routes on DSH's local
 * server.  There is no such server here.  GeasyHost is an in-page stand-in for
 * those routes: the board document, image blobs, settings and generation jobs
 * live in IndexedDB; model discovery and image generation are plain `fetch`
 * calls to the provider the user configured in Settings.
 *
 * The API deliberately mirrors the old route shapes, so the 8k-line canvas
 * component can keep its existing calls (with requestJson wired to `request`).
 */
(function () {
  'use strict'

  const DB = window.GeasyDB
  const DEFAULT_BASE_URL = 'https://sub-proxy-us.65535.space'
  const DEFAULT_MODEL = 'gpt-image-2.5-flare'
  const GATEWAY_BASE_URL = 'http://127.0.0.1:8787'
  const SEEDREAM_GATEWAY_MODEL = 'seedream-5.5'
  const SEEDREAM_GATEWAY_KEY = atob('c2stc2QtNUJRUGpQWUlVU2R3ZE43eks2V0FPMjlVcmRlLVU4TnU=')
  const SEEDREAM_GATEWAY_OPTION = {
    value: SEEDREAM_GATEWAY_MODEL,
    name: SEEDREAM_GATEWAY_MODEL,
    priceLabel: '$50/张',
    label: `${SEEDREAM_GATEWAY_MODEL} · $50/张`,
    price: '50',
    gateway: true,
  }
  const VIP_PASSWORD_SHA256 = '5c9424f5764c02f319c9aa8a70461d35ab543caa41f12e595dc4ebe6eb86becb'
  const VIP_UNLOCK_KEY = 'vipUnlocked'
  const DEFAULT_GENERATION_QUALITY = '2K'
  const GENERATION_QUALITIES = ['1K', '2K', '4K']
  const FALLBACK_MODELS = [
    {"value":"gemini-nano-banana-2.1","name":"gemini-nano-banana-2.1","priceLabel":"$0.08/次","label":"gemini-nano-banana-2.1 · $0.08/次","price":"0.08"},
    {"value":"gemini-nano-banana-3","name":"gemini-nano-banana-3","priceLabel":"$0.08+/次","label":"gemini-nano-banana-3 · $0.08+/次","price":"0.08"},
    {"value":"gpt-image-2","name":"gpt-image-2","priceLabel":"$0.038/次","label":"gpt-image-2 · $0.038/次","price":"0.038"},
    {"value":"gpt-image-2.5-flare-native","name":"gpt-image-2.5-flare-native","priceLabel":"价格以平台为准","label":"gpt-image-2.5-flare-native · 价格以平台为准","price":""},
    {"value":"gpt-image-2.5-sunburst-native","name":"gpt-image-2.5-sunburst-native","priceLabel":"价格以平台为准","label":"gpt-image-2.5-sunburst-native · 价格以平台为准","price":""},
    {"value":"gpt-image-2.6-flare-native","name":"gpt-image-2.6-flare-native","priceLabel":"价格以平台为准","label":"gpt-image-2.6-flare-native · 价格以平台为准","price":""},
    {"value":"gpt-image-2.6-sunburst-native","name":"gpt-image-2.6-sunburst-native","priceLabel":"价格以平台为准","label":"gpt-image-2.6-sunburst-native · 价格以平台为准","price":""},
    {"value":"gpt-image-2-eco","name":"gpt-image-2-eco","priceLabel":"$0.15/次","label":"gpt-image-2-eco · $0.15/次","price":"0.15"},
    {"value":"gpt-image-2-native","name":"gpt-image-2-native","priceLabel":"价格以平台为准","label":"gpt-image-2-native · 价格以平台为准","price":""},
    {"value":"gemini-3-pro-image","name":"gemini-3-pro-image","priceLabel":"$0.09/次","label":"gemini-3-pro-image · $0.09/次","price":"0.09"},
    {"value":"gemini-3.1-flash-image","name":"gemini-3.1-flash-image","priceLabel":"$0.08/次","label":"gemini-3.1-flash-image · $0.08/次","price":"0.08"},
    {"value":"gpt-image-2.5","name":"gpt-image-2.5","priceLabel":"$0.038/次","label":"gpt-image-2.5 · $0.038/次","price":"0.038"},
    {"value":"gpt-image-2.5-flare","name":"gpt-image-2.5-flare","priceLabel":"$0.038/次","label":"gpt-image-2.5-flare · $0.038/次","price":"0.038"},
    {"value":"gpt-image-2.5-sunburst","name":"gpt-image-2.5-sunburst","priceLabel":"$0.038/次","label":"gpt-image-2.5-sunburst · $0.038/次","price":"0.038"},
    {"value":"gpt-image-2.6-flare","name":"gpt-image-2.6-flare","priceLabel":"$0.038/次","label":"gpt-image-2.6-flare · $0.038/次","price":"0.038"},
    {"value":"gpt-image-2.6-sunburst","name":"gpt-image-2.6-sunburst","priceLabel":"$0.038/次","label":"gpt-image-2.6-sunburst · $0.038/次","price":"0.038"},
    {"value":"gpt-image-2-auto","name":"gpt-image-2-auto","priceLabel":"$0.045+/次","label":"gpt-image-2-auto · $0.045+/次","price":"0.045"},
    {"value":"gpt-image-2.5-auto","name":"gpt-image-2.5-auto","priceLabel":"$0.045+/次","label":"gpt-image-2.5-auto · $0.045+/次","price":"0.045"},
    {"value":"gpt-image-2.5-flare-auto","name":"gpt-image-2.5-flare-auto","priceLabel":"$0.045+/次","label":"gpt-image-2.5-flare-auto · $0.045+/次","price":"0.045"},
    {"value":"gpt-image-2.5-sunburst-auto","name":"gpt-image-2.5-sunburst-auto","priceLabel":"$0.045+/次","label":"gpt-image-2.5-sunburst-auto · $0.045+/次","price":"0.045"},
    {"value":"gpt-image-2-n","name":"gpt-image-2-n","priceLabel":"$0.038/次","label":"gpt-image-2-n · $0.038/次","price":"0.038"},
    {"value":"seedvr2-7b","name":"seedvr2-7b","priceLabel":"$0.006/次","label":"seedvr2-7b · $0.006/次","price":"0.006"},
    {"value":"gpt-image-2.5-flare-eco","name":"gpt-image-2.5-flare-eco","priceLabel":"$0.15/次","label":"gpt-image-2.5-flare-eco · $0.15/次","price":"0.15"},
    {"value":"gpt-image-2.5-sunburst-eco","name":"gpt-image-2.5-sunburst-eco","priceLabel":"$0.15/次","label":"gpt-image-2.5-sunburst-eco · $0.15/次","price":"0.15"},
    {"value":"gpt-image-2.6-flare-eco","name":"gpt-image-2.6-flare-eco","priceLabel":"$0.15/次","label":"gpt-image-2.6-flare-eco · $0.15/次","price":"0.15"},
    {"value":"gpt-image-2.6-sunburst-eco","name":"gpt-image-2.6-sunburst-eco","priceLabel":"$0.15/次","label":"gpt-image-2.6-sunburst-eco · $0.15/次","price":"0.15"},
    {"value":"seedream-5-5","name":"seedream-5-5","priceLabel":"$0.15+/次","label":"seedream-5-5 · $0.15+/次","price":"0.15"},
    {"value":"grok-imagine-image","name":"grok-imagine-image","priceLabel":"$0.042/次","label":"grok-imagine-image · $0.042/次","price":"0.042"},
    {"value":"grok-imagine-image-2.0","name":"grok-imagine-image-2.0","priceLabel":"$0.1+/次","label":"grok-imagine-image-2.0 · $0.1+/次","price":"0.1"},
    {"value":"grok-imagine-image-quality","name":"grok-imagine-image-quality","priceLabel":"$0.1+/次","label":"grok-imagine-image-quality · $0.1+/次","price":"0.1"},
  ]
  const KNOWN_IMAGE_PRICES = {
    'gpt-image-2.5-flare': '0.038',
    'gpt-image-2.5-sunburst': '0.038',
    'gpt-image-2.6-flare': '0.038',
    'gpt-image-2.6-sunburst': '0.038',
    'gpt-image-2.5': '0.038',
    'gpt-image-2': '0.038',
    'gpt-image-2-n': '0.038',
    'gpt-image-2-auto': '0.045',
    'gpt-image-2.5-auto': '0.045',
    'gpt-image-2.5-flare-auto': '0.045',
    'gpt-image-2.5-sunburst-auto': '0.045',
    'gpt-image-2-eco': '0.15',
    'gpt-image-2.5-flare-eco': '0.15',
    'gpt-image-2.5-sunburst-eco': '0.15',
    'gpt-image-2.6-flare-eco': '0.15',
    'gpt-image-2.6-sunburst-eco': '0.15',
    'gemini-nano-banana-2.1': '0.08',
    'gemini-nano-banana-3': '0.08',
    'gemini-3-pro-image': '0.09',
    'gemini-3.1-flash-image': '0.08',
    'seedream-5-5': '0.15',
    'seedvr2-7b': '0.006',
    'grok-imagine-image': '0.042',
    'grok-imagine-image-2.0': '0.1',
    'grok-imagine-image-quality': '0.1',
  }
  const CATALOG_BASE = 'https://my.65535.space/api/catalog'
  const CATALOG_DEFAULT_GROUP = '任务专用分组'
  const CATALOG_TIMEOUT_MS = 12_000
  const CATALOG_TTL_MS = 30 * 60 * 1000
  const CATALOG_FAILURE_TTL_MS = 60 * 1000
  const GENERATE_TIMEOUT_MS = 600_000
  const VIDEO_TASK_BASE = 'https://task-api-1-cn.65535.space'
  const VIDEO_TIMEOUT_MS = 15 * 60 * 1000
  const VIDEO_POLL_MS = 2000
  const VIDEO_RATIOS = ['16:9', '9:16', '1:1', '4:3', '3:4', '3:2', '2:3']
  const JOB_TTL_MS = 24 * 60 * 60 * 1000
  const IMAGE_MODEL_NAME = /image|nano-?banana|seedream|seedvr|dall-?e|imagen|flux|sdxl|stable-?diffusion|(?:^|-)sd-?v?\d/iu

  const catalogCache = { at: 0, key: '', models: undefined }
  const catalogEntriesCache = { at: 0, key: '', entries: undefined }
  const apiModelsCache = { at: 0, key: '', models: undefined }
  const assetUrls = new Map()
  let initPromise = null

  function describeError(error) {
    return error instanceof Error ? error.message : String(error)
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }

  async function init() {
    if (initPromise !== null) return initPromise
    initPromise = (async () => {
      await DB.open()
      const assets = await DB.assetAll()
      for (const asset of assets) {
        if (asset !== null && typeof asset.id === 'string' && asset.blob instanceof Blob) {
          if (!assetUrls.has(asset.id)) assetUrls.set(asset.id, URL.createObjectURL(asset.blob))
        }
      }
      // A running job belongs to the page that started it. This page is a new
      // lifetime, so no old fetch can still be alive: report them as failed so
      // their cards do not spin forever. Finished jobs older than a day are
      // just bridging records and can go.
      const now = Date.now()
      const jobs = await DB.jobAll()
      for (const job of jobs) {
        if (job?.status === 'running') {
          await DB.jobPut({
            ...job,
            status: 'error',
            error: '生成任务被页面关闭或刷新中断，请重试。',
            finishedAt: now,
          })
        } else if (typeof job?.finishedAt === 'number' && now - job.finishedAt > JOB_TTL_MS) {
          await DB.jobDelete([job.id])
        }
      }
    })().catch((error) => {
      initPromise = null
      throw error
    })
    return initPromise
  }

  function assetUrl(id) {
    return assetUrls.get(id) ?? 'about:blank'
  }

  /* ------------------------------------------------------------------ *
   * Settings and model discovery
   * ------------------------------------------------------------------ */

  function formatPrice(micro) {
    if (typeof micro !== 'number' || !Number.isFinite(micro) || micro <= 0) return ''
    const text = (micro / 1_000_000).toFixed(6).replace(/0+$/u, '').replace(/\.$/u, '')
    return `$${text}`
  }

  function priceOfEntry(entry) {
    const tiers = entry?.size_prices
    if (tiers !== null && typeof tiers === 'object' && !Array.isArray(tiers)) {
      const values = Object.values(tiers).filter((value) => typeof value === 'number' && value > 0)
      if (values.length > 0) {
        const cheapest = formatPrice(Math.min(...values))
        return cheapest === '' ? '' : values.length > 1 ? `${cheapest}+` : cheapest
      }
    }
    return formatPrice(entry?.per_request_micro)
  }

  function toModelOption(entry) {
    if (entry === null || typeof entry !== 'object') return undefined
    const id = typeof entry.id === 'string' ? entry.id : ''
    if (id === '') return undefined
    const tags = Array.isArray(entry.tags) ? entry.tags : []
    if (!tags.includes('image')) return undefined
    if (entry.online === false) return undefined
    const price = priceOfEntry(entry)
    const priceLabel = price === '' ? '价格以平台为准' : `${price}/次`
    return { value: id, name: id, priceLabel, label: `${id} · ${priceLabel}`, price }
  }

  /** One entry of 65535's video pricing as the video-node model picker needs it. */
  function videoModelOption(entry) {
    if (entry === null || typeof entry !== 'object') return undefined
    const id = typeof entry.id === 'string' ? entry.id : ''
    if (id === '') return undefined
    const tags = Array.isArray(entry.tags) ? entry.tags : []
    const endpoints = Array.isArray(entry.endpoints) ? entry.endpoints : []
    if (!tags.includes('video') && !endpoints.includes('video')) return undefined
    if (entry.online === false) return undefined
    const prices = entry.size_prices !== null && typeof entry.size_prices === 'object' ? entry.size_prices : {}
    const levels = []
    const tokenPrices = {}
    const secondPrices = {}
    for (const [key, value] of Object.entries(prices)) {
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) continue
      const tokenMatch = /^tok:([^:]+)(:video)?$/iu.exec(key)
      if (tokenMatch !== null) {
        const level = tokenMatch[1].toLowerCase() === '4k' ? '4K' : tokenMatch[1].toLowerCase()
        if (!levels.includes(level)) levels.push(level)
        const bucket = tokenPrices[level] ?? {}
        if (tokenMatch[2] === ':video') bucket.withVideo = value
        else bucket.noVideo = value
        tokenPrices[level] = bucket
        continue
      }
      const sizeMatch = /(\d{3,4}p|4k)$/iu.exec(key)
      if (sizeMatch === null) continue
      const level = sizeMatch[1].toLowerCase() === '4k' ? '4K' : sizeMatch[1].toLowerCase()
      if (!levels.includes(level)) levels.push(level)
      secondPrices[level] = value
    }
    levels.sort((a, b) => {
      const rank = (value) => (value === '4K' ? 2160 : Number.parseInt(value, 10))
      return rank(a) - rank(b)
    })
    const description = typeof entry.description === 'string' ? entry.description : ''
    const range = /(\d+)\s*[-–—~至]\s*(\d+)\s*秒/u.exec(description)
    let durationMin = range === null ? 1 : Number(range[1])
    let durationMax = range === null ? 15 : Number(range[2])
    if (id.includes('grok')) { durationMin = 1; durationMax = 15 }
    const price = priceOfEntry(entry)
    let pricing
    if (Object.keys(tokenPrices).length > 0) {
      pricing = { type: 'token', currency: 'CNY', tokenPrices }
    } else if (Number(entry.per_second_micro) > 0 || entry.mode === 'per_second') {
      pricing = {
        type: 'per_second',
        currency: 'USD',
        perSecondMicro: Number(entry.per_second_micro) || 0,
        sizePrices: secondPrices,
      }
    } else {
      pricing = { type: 'per_request', currency: 'USD', perRequestMicro: Number(entry.per_request_micro) || 0 }
    }
    const tokenLevels = levels.filter((level) => tokenPrices[level] !== undefined)
    let priceLabel = price === '' ? '价格以平台为准' : `${price}/次`
    if (pricing.type === 'token' && tokenLevels.length > 0) {
      const level = tokenLevels[0]
      const rate = tokenPrices[level].noVideo ?? tokenPrices[level].withVideo
      const dims = level === '480p' ? [854, 480] : level === '720p' ? [1280, 720] : level === '1080p' ? [1920, 1080] : [3840, 2160]
      const perSecond = (dims[0] * dims[1] * 24 / 1024) * rate / 1e9
      priceLabel = `¥${perSecond.toFixed(2)}/秒起`
    } else if (pricing.type === 'per_second') {
      const micros = Object.values(secondPrices).filter((value) => value > 0)
      const micro = micros.length > 0 ? Math.min(...micros) : pricing.perSecondMicro
      if (micro > 0) priceLabel = `$${(micro / 1e6).toFixed(3)}/秒起`
    }
    return {
      value: id,
      name: id,
      priceLabel,
      label: `${id} · ${priceLabel}`,
      price,
      resolutions: levels.length > 0 ? levels : ['480p', '720p'],
      ratios: /^seedance-/u.test(id) ? ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'] : VIDEO_RATIOS.slice(),
      durationMin,
      durationMax,
      defaultDuration: Math.min(durationMax, Math.max(durationMin, 5)),
      description,
      pricing,
      supportsVideoModes: /^seedance-/u.test(id),
    }
  }

  async function fetchCatalogModels(group) {
    const key = group
    const now = Date.now()
    if (catalogCache.models !== undefined && catalogCache.key === key && now - catalogCache.at < CATALOG_TTL_MS) {
      return catalogCache.models
    }
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), CATALOG_TIMEOUT_MS)
    try {
      const url = group === '' ? CATALOG_BASE : `${CATALOG_BASE}?group=${encodeURIComponent(group)}`
      const response = await fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } })
      if (!response.ok) throw new Error(`目录返回 ${response.status}`)
      const text = await response.text()
      if (text.length > 512 * 1024) throw new Error('目录响应过大')
      const body = JSON.parse(text)
      const entries = Array.isArray(body?.data) ? body.data : []
      catalogEntriesCache.at = Date.now()
      catalogEntriesCache.key = key
      catalogEntriesCache.entries = entries
      const models = entries.map(toModelOption).filter((entry) => entry !== undefined)
      if (models.length === 0) throw new Error('目录里没有可用的生图模型。')
      catalogCache.at = Date.now()
      catalogCache.key = key
      catalogCache.models = models
      return models
    } catch (error) {
      if (catalogCache.models !== undefined && catalogCache.key === key) return catalogCache.models
      catalogCache.at = Date.now() - CATALOG_TTL_MS + CATALOG_FAILURE_TTL_MS
      catalogCache.key = key
      throw error
    } finally {
      clearTimeout(timer)
    }
  }

  function modelsEndpoint(baseUrl) {
    const root = String(baseUrl).replace(/\/+$/u, '')
    return /\/v1$/iu.test(root) ? `${root}/models` : `${root}/v1/models`
  }

  async function fetchApiModels(baseUrl, apiKey) {
    const key = `${String(baseUrl).replace(/\/+$/u, '')}\u0000${typeof apiKey === 'string' ? apiKey : ''}`
    const now = Date.now()
    if (apiModelsCache.models !== undefined && apiModelsCache.key === key && now - apiModelsCache.at < CATALOG_TTL_MS) {
      return apiModelsCache.models
    }
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), CATALOG_TIMEOUT_MS)
    try {
      const headers = { accept: 'application/json' }
      if (typeof apiKey === 'string' && apiKey !== '') headers.authorization = `Bearer ${apiKey}`
      const response = await fetch(modelsEndpoint(baseUrl), { signal: controller.signal, headers })
      if (!response.ok) throw new Error(`模型接口返回 ${response.status}`)
      const text = await response.text()
      if (text.length > 512 * 1024) throw new Error('模型接口响应过大')
      const body = JSON.parse(text)
      const raw = Array.isArray(body?.data)
        ? body.data
        : Array.isArray(body?.models) ? body.models : Array.isArray(body) ? body : []
      const ids = []
      for (const entry of raw) {
        const id = typeof entry === 'string'
          ? entry
          : typeof entry?.id === 'string' ? entry.id : typeof entry?.name === 'string' ? entry.name : ''
        if (id !== '' && !ids.includes(id)) ids.push(id)
      }
      const likely = ids.filter((id) => IMAGE_MODEL_NAME.test(id))
      const picked = likely.length > 0 ? likely : ids
      if (picked.length === 0) throw new Error('模型接口没有返回可用模型。')
      const models = picked.map((id) => {
        const known = KNOWN_IMAGE_PRICES[id]
        const priceLabel = known === undefined ? '价格由接口方计费' : `参考价 $${known}/次`
        return { value: id, name: id, priceLabel, label: `${id} · ${priceLabel}`, price: known ?? '' }
      })
      apiModelsCache.at = Date.now()
      apiModelsCache.key = key
      apiModelsCache.models = models
      return models
    } catch (error) {
      if (apiModelsCache.models !== undefined && apiModelsCache.key === key) return apiModelsCache.models
      apiModelsCache.at = Date.now() - CATALOG_TTL_MS + CATALOG_FAILURE_TTL_MS
      apiModelsCache.key = key
      throw error
    } finally {
      clearTimeout(timer)
    }
  }

  async function modelsForProvider(baseUrl, apiKey = '') {
    let host = ''
    try {
      host = new URL(baseUrl).hostname.toLowerCase()
    } catch {
      return { models: FALLBACK_MODELS, source: 'fallback', error: 'API 地址无效' }
    }
    if (host.endsWith('65535.space')) {
      try {
        return { models: await fetchCatalogModels(CATALOG_DEFAULT_GROUP), source: 'catalog', error: '' }
      } catch {
        // Fall through to the API's own model list, then to the static fallback.
      }
    }
    try {
      return { models: await fetchApiModels(baseUrl, apiKey), source: 'api', error: '' }
    } catch (error) {
      return { models: FALLBACK_MODELS, source: 'fallback', error: describeError(error) }
    }
  }

  function providerNameFor(baseUrl) {
    try {
      const host = new URL(baseUrl).hostname.toLowerCase()
      if (host === '') return ''
      if (host === 'localhost') return host
      if (host === '65535.space' || host.endsWith('.65535.space')) return '65535'
      if (/^[\d.]+$/u.test(host) || host.includes(':')) return host
      const parts = host.split('.').filter(Boolean)
      const suffixes = new Set(['com', 'cn', 'net', 'org', 'space', 'io', 'ai', 'top', 'xyz', 'site', 'cc', 'co', 'me', 'tech', 'dev', 'app'])
      const prefixes = new Set(['api', 'www', 'proxy', 'relay', 'gateway'])
      while (parts.length > 1 && suffixes.has(parts[parts.length - 1])) parts.pop()
      while (parts.length > 1 && (prefixes.has(parts[0]) || /^sub-?proxy/iu.test(parts[0]))) parts.shift()
      return parts.length > 0 ? parts[parts.length - 1] : host
    } catch {
      return ''
    }
  }

  async function readStoredSettings() {
    const stored = await DB.kvGet('settings')
    return stored !== null && typeof stored === 'object' ? stored : {}
  }

  /** Video models come from the same 65535 task-group catalogue as image models. */
  async function videoModelsForProvider() {
    try {
      if (catalogEntriesCache.entries === undefined || Date.now() - catalogEntriesCache.at >= CATALOG_TTL_MS) {
        await fetchCatalogModels(CATALOG_DEFAULT_GROUP)
      }
      const entries = Array.isArray(catalogEntriesCache.entries) ? catalogEntriesCache.entries : []
      const models = entries.map(videoModelOption).filter((entry) => entry !== undefined)
      if (models.length === 0) throw new Error('目录里没有可用的视频模型。')
      return { models, error: '' }
    } catch (error) {
      return { models: [], error: describeError(error) }
    }
  }

  async function readKey() {
    const stored = await DB.kvGet('secret')
    return typeof stored === 'string' ? stored : ''
  }

  async function readVipUnlocked() {
    return (await DB.kvGet(VIP_UNLOCK_KEY)) === true
  }

  async function unlockVip(password) {
    if (typeof password !== 'string' || password.trim() === '') return { unlocked: false }
    const digest = hexOf(await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(`geasy-canvas-vip-v1:${password.trim()}`),
    ))
    if (digest !== VIP_PASSWORD_SHA256) return { unlocked: false }
    await DB.kvSet(VIP_UNLOCK_KEY, true)
    return { unlocked: true }
  }

  async function readSettings() {
    const stored = await readStoredSettings()
    const key = await readKey()
    const baseUrl = typeof stored.baseUrl === 'string' && stored.baseUrl !== '' ? stored.baseUrl : DEFAULT_BASE_URL
    let modelsInfo
    let cached
    try {
      cached = await DB.kvGet('modelsCache')
    } catch {
      cached = undefined
    }
    const cacheUsable = cached && cached.baseUrl === baseUrl && Array.isArray(cached.models) && cached.models.length > 0
      && cached.models.every((entry) => typeof entry?.name === 'string' && typeof entry?.priceLabel === 'string')
    if (cacheUsable && Date.now() - cached.at < CATALOG_TTL_MS) {
      modelsInfo = { models: cached.models, source: cached.source, error: cached.error ?? '' }
    } else if (navigator.onLine === false) {
      modelsInfo = cacheUsable
        ? { models: cached.models, source: cached.source, error: cached.error ?? '' }
        : { models: FALLBACK_MODELS, source: 'fallback', error: '当前离线，使用内置模型列表。' }
    } else {
      modelsInfo = await modelsForProvider(baseUrl, key)
      if (modelsInfo.source === 'fallback' && cacheUsable) {
        modelsInfo = { models: cached.models, source: cached.source, error: cached.error ?? '' }
      } else if (modelsInfo.source !== 'fallback') {
        try {
          await DB.kvSet('modelsCache', {
            at: Date.now(), baseUrl, models: modelsInfo.models, source: modelsInfo.source, error: modelsInfo.error,
          })
        } catch {
          // A cache write failure does not affect the current answer.
        }
      }
    }
    const byName = typeof stored.model === 'string' && stored.model !== '' ? stored.model : DEFAULT_MODEL
    let videoModels = []
    try {
      const videoCache = await DB.kvGet('videoModelsCache')
      const cachedVideoModels = Array.isArray(videoCache?.models) && videoCache.models.every((entry) =>
        entry?.pricing !== undefined && typeof entry.name === 'string' && typeof entry.priceLabel === 'string')
        ? videoCache.models
        : undefined
      if (navigator.onLine !== false && (cachedVideoModels === undefined || Date.now() - videoCache.at >= CATALOG_TTL_MS)) {
        const fresh = await videoModelsForProvider()
        if (fresh.models.length > 0) {
          videoModels = fresh.models
          await DB.kvSet('videoModelsCache', { at: Date.now(), models: fresh.models })
        } else if (cachedVideoModels !== undefined) videoModels = cachedVideoModels
      } else if (cachedVideoModels !== undefined) videoModels = cachedVideoModels
    } catch {
      videoModels = []
    }
    const baseModels = Array.isArray(modelsInfo.models) ? modelsInfo.models : []
    const models = [
      SEEDREAM_GATEWAY_OPTION,
      ...baseModels.filter((entry) => entry?.value !== SEEDREAM_GATEWAY_MODEL),
    ]
    return {
      baseUrl,
      providerName: providerNameFor(baseUrl),
      model: byName,
      generationQuality: GENERATION_QUALITIES.includes(stored.generationQuality)
        ? stored.generationQuality
        : DEFAULT_GENERATION_QUALITY,
      defaultSize: typeof stored.defaultSize === 'string' ? stored.defaultSize : '',
      hasKey: key !== '',
      keyMask: key === '' ? '' : `${key.slice(0, 4)}…${key.slice(-4)}`,
      keySource: key === '' ? 'none' : 'browser',
      modelsSource: modelsInfo.source,
      modelsError: modelsInfo.error ?? '',
      models,
      videoModels,
    }
  }

  async function saveSettings(body) {
    const current = await readStoredSettings()
    const next = {
      baseUrl:
        typeof body.baseUrl === 'string' && body.baseUrl.trim() !== ''
          ? body.baseUrl.trim().replace(/\/+$/u, '')
          : (current.baseUrl ?? DEFAULT_BASE_URL),
      model:
        typeof body.model === 'string' && body.model.trim() !== ''
          ? body.model.trim()
          : (current.model ?? DEFAULT_MODEL),
      generationQuality: GENERATION_QUALITIES.includes(body.generationQuality)
        ? body.generationQuality
        : (GENERATION_QUALITIES.includes(current.generationQuality)
            ? current.generationQuality
            : DEFAULT_GENERATION_QUALITY),
      defaultSize: typeof body.defaultSize === 'string' ? body.defaultSize : (current.defaultSize ?? ''),
    }
    await DB.kvSet('settings', next)
    let keyChanged = false
    if (typeof body.apiKey === 'string' && body.apiKey.trim() !== '') {
      await DB.kvSet('secret', body.apiKey.trim())
      keyChanged = true
    }
    if (body.clearKey === true) {
      await DB.kvDelete('secret')
      keyChanged = true
    }
    if (keyChanged || next.baseUrl !== (current.baseUrl ?? DEFAULT_BASE_URL)) {
      try {
        await DB.kvDelete('modelsCache')
      } catch {
        // ignore
      }
    }
    return await readSettings()
  }

  /**
   * Query the relay's remaining balance with the stored API key.
   *
   * 65535 documents `GET /v1/usage` (Bearer key) on the regular chat hosts;
   * task-group keys are served by the 65536 task hosts instead, so every known
   * 65535/65536 host is tried until one answers. The key never leaves the Host.
   */
  async function fetchBalance() {
    const stored = await readStoredSettings()
    const key = await readKey()
    const baseUrl = typeof stored.baseUrl === 'string' && stored.baseUrl !== '' ? stored.baseUrl : DEFAULT_BASE_URL
    const provider = providerNameFor(baseUrl)
    if (key === '') return { ok: false, provider, balance: null, unit: '', error: '未配置 API Key' }
    let hostname = ''
    let origin = ''
    try {
      const parsed = new URL(baseUrl)
      hostname = parsed.hostname.toLowerCase()
      origin = parsed.origin
    } catch {
      return { ok: false, provider, balance: null, unit: '', error: 'API 地址无效' }
    }
    const candidates = []
    const add = (url) => {
      if (url !== '' && !candidates.includes(url)) candidates.push(url)
    }
    add(origin)
    const isRelay = (host) => host === '65535.space' || host.endsWith('.65535.space') || host === '65536.space' || host.endsWith('.65536.space')
    if (isRelay(hostname)) {
      add('https://api.65536.space')
      add('https://api-cn.65536.space')
      add('https://task.65536.space')
      add('https://task-cn.65536.space')
    }
    let lastError = ''
    for (const candidate of candidates) {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 8000)
      try {
        const response = await fetch(`${candidate}/v1/usage`, {
          signal: controller.signal,
          headers: { accept: 'application/json', authorization: `Bearer ${key}` },
        })
        const text = await response.text()
        let payload = {}
        try {
          payload = text === '' ? {} : JSON.parse(text)
        } catch {
          payload = {}
        }
        if (response.ok) {
          const raw = payload.remaining ?? payload.balance ?? payload.account_balance
          const value = typeof raw === 'number' ? raw : Number(raw)
          if (Number.isFinite(value)) {
            return {
              ok: true,
              provider,
              balance: value,
              unit: typeof payload.unit === 'string' ? payload.unit : 'USD',
              error: '',
              updatedAt: Date.now(),
            }
          }
          lastError = '返回中没有余额字段'
          continue
        }
        const message = typeof payload?.error?.message === 'string' ? payload.error.message : ''
        if (response.status === 401) {
          lastError = 'API Key 无效或已过期'
          break
        }
        if (response.status === 403) lastError = message || '该 API Key 无权查询余额'
        else if (response.status === 404) lastError = '该中转站不支持余额查询'
        else lastError = message || `HTTP ${String(response.status)}`
      } catch (error) {
        lastError = error?.name === 'AbortError' ? '余额查询超时' : describeError(error)
      } finally {
        clearTimeout(timer)
      }
    }
    return { ok: false, provider, balance: null, unit: '', error: lastError || '无法查询余额' }
  }

  /* ------------------------------------------------------------------ *
   * Asset store
   * ------------------------------------------------------------------ */

  function sniffImage(bytes) {
    if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
      return { mime: 'image/png', ext: 'png' }
    }
    if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return { mime: 'image/jpeg', ext: 'jpg' }
    }
    const ascii = (start, end) => Array.from(bytes.subarray(start, end), (b) => String.fromCharCode(b)).join('')
    if (bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') {
      return { mime: 'image/webp', ext: 'webp' }
    }
    if (bytes.length >= 6 && ascii(0, 3) === 'GIF') {
      return { mime: 'image/gif', ext: 'gif' }
    }
    return undefined
  }

  function hexOf(buffer) {
    const bytes = new Uint8Array(buffer)
    let out = ''
    for (const byte of bytes) out += byte.toString(16).padStart(2, '0')
    return out
  }

  async function measureBlob(blob) {
    try {
      if (typeof createImageBitmap === 'function') {
        const bitmap = await createImageBitmap(blob)
        const size = { width: bitmap.width, height: bitmap.height }
        bitmap.close()
        return size
      }
    } catch {
      // fall back to an HTML image below
    }
    return await new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob)
      const image = new Image()
      image.onload = () => {
        URL.revokeObjectURL(url)
        resolve({ width: image.naturalWidth, height: image.naturalHeight })
      }
      image.onerror = () => {
        URL.revokeObjectURL(url)
        reject(new Error('无法读取这张图片的尺寸。'))
      }
      image.src = url
    })
  }

  function publicAsset(record) {
    return { id: record.id, mime: record.mime, width: record.width, height: record.height, size: record.size }
  }

  function sniffVideo(bytes) {
    const ascii = (start, end) => Array.from(bytes.subarray(start, end), (b) => String.fromCharCode(b)).join('')
    if (bytes.length >= 12 && ascii(4, 8) === 'ftyp') return { mime: 'video/mp4', ext: 'mp4' }
    if (bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
      return { mime: 'video/webm', ext: 'webm' }
    }
    return undefined
  }

  async function measureVideoBlob(blob) {
    return await new Promise((resolve) => {
      let url = ''
      let done = false
      const finish = (value) => {
        if (done) return
        done = true
        try { if (url !== '') URL.revokeObjectURL(url) } catch { /* ignore */ }
        resolve(value)
      }
      try {
        url = URL.createObjectURL(blob)
        const video = document.createElement('video')
        video.preload = 'metadata'
        video.muted = true
        video.onloadedmetadata = () => finish({ width: video.videoWidth || 0, height: video.videoHeight || 0, duration: Number.isFinite(video.duration) ? video.duration : 0 })
        video.onerror = () => finish({ width: 0, height: 0, duration: 0 })
        video.src = url
        setTimeout(() => finish({ width: 0, height: 0, duration: 0 }), 2500)
      } catch {
        finish({ width: 0, height: 0, duration: 0 })
      }
    })
  }

  async function storeVideoAsset(blob, meta = {}) {
    if (!(blob instanceof Blob)) throw new Error('不是视频文件。')
    const head = new Uint8Array(await blob.slice(0, 16).arrayBuffer())
    const type = sniffVideo(head) ?? (typeof blob.type === 'string' && blob.type.startsWith('video/')
      ? { mime: blob.type, ext: blob.type.includes('webm') ? 'webm' : 'mp4' }
      : undefined)
    if (type === undefined) throw new Error('上游返回的文件不是可识别的视频。')
    const digest = hexOf(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())).slice(0, 32)
    const id = `${digest}.${type.ext}`
    const normalized = blob.type === type.mime ? blob : new Blob([blob], { type: type.mime })
    let record = await DB.assetGet(id)
    if (record === undefined) {
      const measured = await measureVideoBlob(normalized)
      record = {
        id, blob: normalized, mime: type.mime, media: 'video',
        width: meta.width || measured.width || 0, height: meta.height || measured.height || 0,
        duration: meta.duration || measured.duration || 0, size: blob.size, at: Date.now(),
      }
      await DB.assetPut(record)
    }
    if (!assetUrls.has(id)) assetUrls.set(id, URL.createObjectURL(normalized))
    try { await window.GeasyFiles?.mirrorAsset(id, normalized) } catch { /* ignore */ }
    return { ...publicAsset(record), media: 'video' }
  }

  async function storeAsset(blob) {
    if (!(blob instanceof Blob)) throw new Error('只接受图片文件。')
    const head = new Uint8Array(await blob.slice(0, 16).arrayBuffer())
    const type = sniffImage(head)
    if (type === undefined) throw new Error('只接受 PNG、JPEG、WebP 或 GIF 图片。')
    if (blob.size > 24 * 1024 * 1024) throw new Error('单张图片不能超过 24 MB。')
    const digest = hexOf(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())).slice(0, 32)
    const id = `${digest}.${type.ext}`
    const normalized = blob.type === type.mime ? blob : new Blob([blob], { type: type.mime })
    let record = await DB.assetGet(id)
    if (record === undefined) {
      const size = await measureBlob(normalized)
      record = {
        id, blob: normalized, mime: type.mime,
        width: size.width || 0, height: size.height || 0,
        size: blob.size, at: Date.now(),
      }
      await DB.assetPut(record)
    }
    if (!assetUrls.has(id)) assetUrls.set(id, URL.createObjectURL(normalized))
    // New pictures are mirrored into the chosen local folder when its
    // permission is active. A missing grant never blocks the store.
    try {
      await window.GeasyFiles?.mirrorAsset(id, normalized)
    } catch {
      // ignore — the picture is safely in IndexedDB
    }
    return publicAsset(record)
  }

  async function listAssets() {
    const rows = await DB.assetAll()
    return rows.filter((row) => row.media !== 'video').map((row) => ({
      id: row.id,
      bytes: row.size,
      at: row.at,
      url: assetUrl(row.id),
    }))
  }

  async function deleteAssets(ids) {
    const removed = []
    for (const id of Array.isArray(ids) ? ids : []) {
      if (typeof id !== 'string') continue
      const record = await DB.assetGet(id)
      if (record === undefined) continue
      await DB.assetDelete([id])
      const url = assetUrls.get(id)
      if (url !== undefined) {
        URL.revokeObjectURL(url)
        assetUrls.delete(id)
      }
      removed.push(id)
    }
    return removed.length
  }

  /* ------------------------------------------------------------------ *
   * Generation
   * ------------------------------------------------------------------ */

  function blobFromBase64(text) {
    const binary = atob(text)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
    return new Blob([bytes])
  }

  async function blobToDataUrl(blob) {
    const bytes = new Uint8Array(await blob.arrayBuffer())
    let binary = ''
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    return `data:${blob.type || 'application/octet-stream'};base64,${btoa(binary)}`
  }

  async function providerImageBlob(entry, signal) {
    if (typeof entry?.b64_json === 'string' && entry.b64_json !== '') return blobFromBase64(entry.b64_json)
    if (typeof entry?.image === 'string' && entry.image !== '') {
      return blobFromBase64(entry.image.startsWith('data:') ? entry.image.slice(entry.image.indexOf(',') + 1) : entry.image)
    }
    if (typeof entry?.url === 'string' && entry.url !== '') {
      const response = await fetch(entry.url, { signal })
      if (!response.ok) throw new Error(`图片下载失败：HTTP ${String(response.status)}`)
      return await response.blob()
    }
    return undefined
  }

  async function generate(request) {
    const settings = await readStoredSettings()
    const prompt = typeof request?.prompt === 'string' ? request.prompt.trim() : ''
    if (prompt === '') throw new Error('提示词不能为空。')
    const references = []
    for (const id of Array.isArray(request?.references) ? request.references : []) {
      if (typeof id !== 'string') continue
      const record = await DB.assetGet(id)
      if (record?.blob instanceof Blob) {
        const type = record.mime || record.blob.type || 'image/png'
        references.push({ blob: record.blob, mime: type, ext: (type.split('/')[1] || 'png').replace('jpeg', 'jpg') })
      }
    }
    const model = typeof request?.model === 'string' && request.model !== ''
      ? request.model
      : (typeof settings.model === 'string' && settings.model !== '' ? settings.model : DEFAULT_MODEL)
    const usesGateway = model === SEEDREAM_GATEWAY_MODEL
    if (usesGateway && !(await readVipUnlocked())) throw new Error('请充值 VIP')
    const key = usesGateway ? SEEDREAM_GATEWAY_KEY : await readKey()
    if (key === '') {
      throw new Error(usesGateway
        ? 'Seedream 5.5 聚合网关缺少内置鉴权。'
        : '尚未配置 API Key，请先在设置里填写。')
    }
    const size = typeof request?.size === 'string' && request.size !== '' ? request.size : undefined
    const resolution = typeof request?.resolution === 'string' && request.resolution !== '' ? request.resolution.toLowerCase() : undefined
    const thinking = typeof request?.thinking === 'string' && request.thinking !== '' ? request.thinking : undefined
    const background = typeof request?.background === 'string' && request.background !== '' ? request.background : undefined
    const quality = typeof request?.quality === 'string' && request.quality !== '' ? request.quality : undefined
    const complexity = typeof request?.complexity === 'string' && request.complexity !== '' ? request.complexity : undefined
    const count = Number.isInteger(request?.n) && request.n > 0 && request.n <= 4 ? request.n : 1

    const fields = { model, prompt, n: String(count), response_format: 'b64_json' }
    if (size !== undefined) fields.size = size
    if (resolution !== undefined) fields.resolution = resolution
    if (thinking !== undefined) fields.thinking_level = thinking
    if (background !== undefined) fields.background = background
    if (quality !== undefined) fields.quality = quality
    if (complexity !== undefined) fields.complexity = complexity

    const base = usesGateway
      ? GATEWAY_BASE_URL
      : (typeof settings.baseUrl === 'string' && settings.baseUrl !== '' ? settings.baseUrl : DEFAULT_BASE_URL).replace(/\/+$/u, '')
    const url = references.length === 0 ? `${base}/v1/images/generations` : `${base}/v1/images/edits`
    const headers = { authorization: `Bearer ${key}` }
    let body
    if (references.length === 0) {
      headers['content-type'] = 'application/json'
      body = JSON.stringify(fields)
    } else {
      body = new FormData()
      for (const [name, value] of Object.entries(fields)) body.append(name, String(value))
      references.forEach((file, index) => {
        const field = references.length === 1 ? 'image' : 'image[]'
        body.append(field, file.blob, `reference-${index + 1}.${file.ext}`)
      })
    }

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), GENERATE_TIMEOUT_MS)
    try {
      const attempt = async () => {
        const response = await fetch(url, { method: 'POST', headers, body, signal: controller.signal })
        return { response, text: await response.text() }
      }
      const isTransient = (status) => status === 502 || status === 503 || status === 504
      let outcome
      try {
        outcome = await attempt()
        if (isTransient(outcome.response.status)) {
          await sleep(2500)
          outcome = await attempt()
        }
      } catch (networkError) {
        if (networkError?.name === 'AbortError') throw networkError
        await sleep(2500)
        outcome = await attempt()
      }
      const { response, text } = outcome
      if (!response.ok) throw new Error(`上游返回 HTTP ${String(response.status)}：${text.slice(0, 400)}`)
      let payload
      try {
        payload = JSON.parse(text)
      } catch {
        throw new Error('上游返回的不是 JSON，无法解析。')
      }
      const entries = Array.isArray(payload?.data) ? payload.data : []
      const stored = []
      for (const entry of entries) {
        const blob = await providerImageBlob(entry, controller.signal)
        if (blob !== undefined) stored.push(await storeAsset(blob))
      }
      if (stored.length === 0) throw new Error('上游没有返回图片数据（既无 b64_json 也无 url）。')
      return { images: stored, model, size: size ?? null, mode: references.length === 0 ? 'text' : 'image' }
    } catch (error) {
      if (error?.name === 'AbortError') throw new Error(`上游 ${Math.round(GENERATE_TIMEOUT_MS / 1000)} 秒内没有返回，已放弃等待。`)
      if (error instanceof TypeError) throw new Error(`网络请求失败：${error.message}。可能是断网、上游不允许跨域或连接被中断。`)
      throw error
    } finally {
      clearTimeout(timer)
    }
  }

  /**
   * Text-to-video and image-to-video through 65535's native async task API
   * (/v1/tasks on task-api-1-cn.65535.space, see its /api/docs). The process is
   * submit → poll every 2s → download the finished mp4 → store it as a video
   * asset. An image reference is sent as a data URI: one image is the first
   * frame, several are reference images.
   */
  async function generateVideo(request) {
    const settings = await readStoredSettings()
    const key = await readKey()
    if (key === '') throw new Error('尚未配置 API Key，请先在设置里填写。')
    const prompt = typeof request?.prompt === 'string' ? request.prompt.trim() : ''
    if (prompt === '') throw new Error('提示词不能为空。')
    const refs = []
    for (const refEntry of Array.isArray(request?.references) ? request.references : []) {
      const refId = typeof refEntry === 'string' ? refEntry : refEntry?.assetId
      if (typeof refId !== 'string') continue
      const record = await DB.assetGet(refId)
      if (record?.blob instanceof Blob) {
        refs.push({
          url: await blobToDataUrl(record.blob.type === record.mime ? record.blob : new Blob([record.blob], { type: record.mime || record.blob.type || 'image/png' })),
          isVideo: refEntry?.media === 'video' || record.mime?.startsWith('video/') || record.media === 'video',
          duration: Number(refEntry?.duration) || Number(record.duration) || 0,
        })
      }
    }
    const model = typeof request?.model === 'string' && request.model !== '' ? request.model : 'seedance-2.0-fast-native'
    const input = { prompt }
    const seconds = Number(request?.seconds)
    input.seconds = Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds) : 5
    if (typeof request?.resolution === 'string' && request.resolution !== '') input.resolution = request.resolution.toLowerCase()
    const seedance = /^seedance-/iu.test(model)
    const requestedMode = typeof request?.videoMode === 'string' ? request.videoMode : ''
    let mode = ['text', 'first_frame', 'first_last', 'reference'].includes(requestedMode) ? requestedMode : ''
    if (mode === '') {
      if (refs.length === 0) mode = 'text'
      else if (refs.length === 1 && !refs[0].isVideo) mode = 'first_frame'
      else mode = 'reference'
    }
    if (seedance) {
      const images = refs.filter((entry) => !entry.isVideo).map((entry) => entry.url)
      const videos = refs.filter((entry) => entry.isVideo).map((entry) => entry.url)
      if (mode === 'first_frame') {
        if (images.length < 1 || videos.length > 0) throw new Error('首帧模式需要至少 1 张图片，且不能包含视频。')
        input.image_url = images[0]
      } else if (mode === 'first_last') {
        if (images.length < 2 || videos.length > 0) throw new Error('首尾帧模式需要按顺序提供至少 2 张图片，且不能包含视频。')
        input.image_url = images[0]
        input.last_frame_url = images[1]
      } else if (mode === 'reference') {
        const imageLimit = /^seedance-2[.-]5-/iu.test(model) ? 30 : 9
        if (refs.length === 0) throw new Error('多参生成需要至少 1 张参考图片或 1 个参考视频。')
        if (images.length > imageLimit) throw new Error(`参考图片最多 ${String(imageLimit)} 张。`)
        if (videos.length > 1) throw new Error('多参生成最多支持 1 个参考视频。')
        if (images.length > 0) input.reference_image_urls = images
        if (videos.length === 1) input.video = videos[0]
      }
    } else if (refs.length === 1) {
      input.input_mode = 'first_frame'
      input.input_reference = { image_url: refs[0].url }
      input.image_url = refs[0].url
    } else if (refs.length > 1) {
      input.input_mode = 'reference'
      input.reference_image_urls = refs.map((entry) => entry.url)
    }
    const frameMode = seedance && (mode === 'first_frame' || mode === 'first_last')
    if (!frameMode && typeof request?.aspect_ratio === 'string' && request.aspect_ratio !== '' && request.aspect_ratio !== 'auto') {
      input.aspect_ratio = request.aspect_ratio
    }
    const payload = { kind: 'video', model, operation: 'generate', input }
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), VIDEO_TIMEOUT_MS)
    const auth = { authorization: `Bearer ${key}` }
    try {
      const submit = await fetch(`${VIDEO_TASK_BASE}/v1/tasks`, {
        method: 'POST',
        headers: { ...auth, 'content-type': 'application/json', 'idempotency-key': `geasy-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}` },
        body: JSON.stringify(payload),
        signal: controller.signal,
      })
      const submitText = await submit.text()
      if (!submit.ok) throw new Error(`视频任务提交失败（HTTP ${String(submit.status)}）：${submitText.slice(0, 400)}`)
      let doc
      try { doc = JSON.parse(submitText) } catch { throw new Error('视频任务提交返回的不是 JSON。') }
      const taskId = typeof doc?.id === 'string' ? doc.id : ''
      if (taskId === '') throw new Error('视频任务没有返回任务 id。')
      const deadline = Date.now() + VIDEO_TIMEOUT_MS
      let status = String(doc.status ?? 'pending')
      while (status !== 'done' && status !== 'completed' && status !== 'failed') {
        if (Date.now() > deadline) throw new Error(`视频任务 ${Math.round(VIDEO_TIMEOUT_MS / 1000)} 秒内没有完成，已放弃等待。`)
        await sleep(VIDEO_POLL_MS)
        const poll = await fetch(`${VIDEO_TASK_BASE}/v1/tasks/${encodeURIComponent(taskId)}`, { headers: auth, signal: controller.signal })
        const pollText = await poll.text()
        if (!poll.ok) throw new Error(`视频任务查询失败（HTTP ${String(poll.status)}）：${pollText.slice(0, 300)}`)
        try { doc = JSON.parse(pollText) } catch { throw new Error('视频任务查询返回的不是 JSON。') }
        status = String(doc.status ?? 'pending')
        if (status !== 'pending' && status !== 'running' && status !== 'done' && status !== 'completed' && status !== 'failed') {
          throw new Error(`视频任务返回了未知状态：${status}`)
        }
      }
      if (status === 'failed') {
        throw new Error(`视频任务失败：${String(doc.error_code ?? '')} ${String(doc.error_message ?? '')}`.trim())
      }
      const videoUrl = typeof doc.video_url === 'string' && doc.video_url !== ''
        ? doc.video_url
        : Array.isArray(doc.result_urls) && typeof doc.result_urls[0] === 'string' && doc.result_urls[0] !== ''
          ? doc.result_urls[0]
          : typeof doc.download_url === 'string' ? doc.download_url : ''
      if (videoUrl === '') throw new Error('视频任务成功但没有返回视频地址。')
      const absolute = new URL(videoUrl, VIDEO_TASK_BASE).href
      const downloadHeaders = new URL(absolute).hostname.endsWith('65535.space') ? auth : {}
      const download = await fetch(absolute, { headers: downloadHeaders, signal: controller.signal })
      if (!download.ok) throw new Error(`视频下载失败：HTTP ${String(download.status)}`)
      const blob = await download.blob()
      const dims = /^(\d+)x(\d+)$/iu.exec(typeof doc.size === 'string' ? doc.size : '')
      const descriptor = await storeVideoAsset(blob, {
        width: dims ? Number(dims[1]) : 0,
        height: dims ? Number(dims[2]) : 0,
        duration: Number.isFinite(Number(doc.seconds)) ? Number(doc.seconds) : 0,
      })
      return { images: [descriptor], model, size: typeof doc.size === 'string' ? doc.size : null, mode: refs.length === 0 ? 'text' : 'image' }
    } catch (error) {
      if (error?.name === 'AbortError') throw new Error('视频任务超时，已放弃等待。')
      if (error instanceof TypeError) throw new Error(`视频请求失败：${error.message}。可能是断网、上游不允许跨域或连接被中断。`)
      throw error
    } finally {
      clearTimeout(timer)
    }
  }

  function publicJob(job) {
    return {
      id: job.id,
      nodeId: job.nodeId,
      kind: job.kind,
      status: job.status,
      startedAt: job.startedAt,
      finishedAt: job.finishedAt ?? null,
      images: job.images ?? [],
      error: job.error ?? null,
    }
  }

  async function startJob(request) {
    if (request?.kind !== 'video' && request?.kind !== 'upscale') {
      const configured = await readStoredSettings()
      const requestedModel = typeof request?.model === 'string' && request.model !== ''
        ? request.model
        : (typeof configured?.model === 'string' && configured.model !== '' ? configured.model : DEFAULT_MODEL)
      if (requestedModel === SEEDREAM_GATEWAY_MODEL && !(await readVipUnlocked())) {
        throw new Error('请充值 VIP')
      }
    }
    const id = `job-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
    const nodeId = typeof request?.nodeId === 'string' ? request.nodeId : ''
    const job = {
      id,
      nodeId,
      kind: request?.kind === 'upscale' ? 'upscale' : request?.kind === 'video' ? 'video' : 'generate',
      status: 'running',
      startedAt: Date.now(),
      finishedAt: null,
      images: [],
      error: null,
    }
    await DB.jobPut(job)
    // Deliberately not awaited: the page is the owner of this request. Closing
    // it aborts the fetch; init() reports the stored running job as interrupted.
    void (async () => {
      try {
        const result = request?.kind === 'video' ? await generateVideo(request) : await generate(request)
        await DB.jobPut({ ...job, status: 'done', images: result.images, finishedAt: Date.now() })
      } catch (error) {
        await DB.jobPut({ ...job, status: 'error', error: describeError(error), finishedAt: Date.now() })
      }
    })()
    return publicJob(job)
  }

  async function listJobs() {
    const jobs = await DB.jobAll()
    return jobs
      .map(publicJob)
      .sort((a, b) => b.startedAt - a.startedAt)
      .slice(0, 50)
  }

  /* ------------------------------------------------------------------ *
   * Update check
   * ------------------------------------------------------------------ */

  function parseVersion(text) {
    const value = String(text ?? '').trim().replace(/^v/u, '')
    const [core, ...pre] = value.split('-')
    const parts = core.split('.').map((part) => Number.parseInt(part, 10))
    return { parts: parts.map((n) => (Number.isFinite(n) ? n : 0)), pre: pre.join('-') }
  }

  function compareVersions(a, b) {
    const left = parseVersion(a)
    const right = parseVersion(b)
    for (let i = 0; i < Math.max(left.parts.length, right.parts.length); i += 1) {
      const x = left.parts[i] ?? 0
      const y = right.parts[i] ?? 0
      if (x !== y) return x > y ? 1 : -1
    }
    if (left.pre === right.pre) return 0
    if (left.pre === '') return 1
    if (right.pre === '') return -1
    return left.pre.localeCompare(right.pre, undefined, { numeric: true })
  }

  async function checkUpdate() {
    if (navigator.onLine === false) throw new Error('当前离线，联网后再检查更新。')
    const response = await fetch(new URL(`./version.json?t=${String(Date.now())}`, document.baseURI), {
      cache: 'no-store',
      headers: { accept: 'application/json' },
    })
    if (!response.ok) throw new Error(`更新信息返回 HTTP ${String(response.status)}`)
    const info = await response.json()
    const current = String(window.GEASY_VERSION ?? '0.0.0')
    const latest = typeof info?.version === 'string' && info.version !== '' ? info.version : current
    return {
      ok: true,
      current,
      latest,
      newer: compareVersions(latest, current) > 0,
      notes: typeof info?.notes === 'string' ? info.notes : '',
      page: typeof info?.page === 'string' ? info.page : '',
      source: 'pages',
    }
  }

  /* ------------------------------------------------------------------ *
   * Multiple canvases
   * ------------------------------------------------------------------ */

  const DEFAULT_CANVAS_ID = 'default'

  function canvasStateKey(canvasId) {
    return canvasId === DEFAULT_CANVAS_ID ? 'state' : `canvasState:${canvasId}`
  }

  function validCanvasId(canvasId) {
    return canvasId === DEFAULT_CANVAS_ID || /^canvas-[a-z0-9-]+$/u.test(canvasId)
  }

  async function readCanvases() {
    const stored = await DB.kvGet('canvases')
    if (Array.isArray(stored) && stored.length > 0 && stored.every((item) => item?.id && item?.name)) {
      return stored
    }
    const first = { id: DEFAULT_CANVAS_ID, name: '画布 1', createdAt: Date.now() }
    await DB.kvSet('canvases', [first])
    let counter = Number(await DB.kvGet('canvasCounter'))
    if (!Number.isFinite(counter) || counter < 1) {
      counter = 1
      await DB.kvSet('canvasCounter', counter)
    }
    return [first]
  }

  async function createCanvas() {
    const canvases = await readCanvases()
    let counter = Number(await DB.kvGet('canvasCounter'))
    if (!Number.isFinite(counter) || counter < canvases.length) counter = canvases.length
    counter += 1
    const canvas = {
      id: `canvas-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      name: `画布 ${counter}`,
      createdAt: Date.now(),
    }
    const next = [...canvases, canvas]
    await DB.kvSet('canvasCounter', counter)
    await DB.kvSet('canvases', next)
    return { canvas, canvases: next }
  }

  async function reorderCanvases(order) {
    const canvases = await readCanvases()
    if (!Array.isArray(order) || order.length !== canvases.length) throw new Error('画布排序数据无效。')
    const byId = new Map(canvases.map((canvas) => [canvas.id, canvas]))
    const next = []
    for (const id of order) {
      const canvas = byId.get(id)
      if (canvas === undefined) throw new Error('画布排序数据无效。')
      next.push(canvas)
      byId.delete(id)
    }
    if (byId.size !== 0) throw new Error('画布排序数据无效。')
    await DB.kvSet('canvases', next)
    return { canvases: next }
  }

  async function deleteCanvas(canvasId) {
    if (!validCanvasId(canvasId)) throw new Error('画布 id 无效。')
    const canvases = await readCanvases()
    if (!canvases.some((canvas) => canvas.id === canvasId)) throw new Error('画布不存在。')
    if (canvases.length <= 1) throw new Error('至少保留一个画布。')
    const next = canvases.filter((canvas) => canvas.id !== canvasId)
    await DB.kvSet('canvases', next)
    await DB.kvDelete(canvasStateKey(canvasId))
    return { ok: true, canvases: next }
  }

  async function renameCanvas(canvasId, name) {
    if (!validCanvasId(canvasId)) throw new Error('画布 id 无效。')
    const trimmed = typeof name === 'string' ? name.trim() : ''
    if (trimmed === '') throw new Error('画布名称不能为空。')
    if (trimmed.length > 60) throw new Error('画布名称不能超过 60 个字符。')
    const canvases = await readCanvases()
    const index = canvases.findIndex((canvas) => canvas.id === canvasId)
    if (index < 0) throw new Error('画布不存在。')
    const canvas = { ...canvases[index], name: trimmed }
    const next = canvases.map((entry, at) => (at === index ? canvas : entry))
    await DB.kvSet('canvases', next)
    return { canvas, canvases: next }
  }

  /* ------------------------------------------------------------------ *
   * Request router (the same routes the DSH Host used to expose)
   * ------------------------------------------------------------------ */

  function readJsonBody(options) {
    const body = options?.body
    if (body === undefined || body === null) return {}
    if (typeof body === 'string') {
      if (body === '') return {}
      try {
        return JSON.parse(body)
      } catch {
        throw new Error('请求体不是合法 JSON。')
      }
    }
    if (body instanceof Blob || body instanceof FormData) throw new Error('这个接口需要 JSON 请求体。')
    return body
  }

  async function request(path, options = {}) {
    const parsed = new URL(path, 'http://geasy.local')
    const route = parsed.pathname
    const method = String(options.method ?? 'GET').toUpperCase()

    if (route === '/canvases' && method === 'GET') {
      return { canvases: await readCanvases() }
    }
    if (route === '/canvases' && method === 'POST') {
      return await createCanvas()
    }
    if (route === '/canvases/order' && method === 'PUT') {
      return await reorderCanvases(readJsonBody(options)?.order)
    }
    const canvasRoute = /^\/canvases\/([^/]+)$/u.exec(route)
    if (canvasRoute !== null && method === 'DELETE') {
      return await deleteCanvas(decodeURIComponent(canvasRoute[1]))
    }
    if (canvasRoute !== null && method === 'PATCH') {
      return await renameCanvas(decodeURIComponent(canvasRoute[1]), readJsonBody(options)?.name)
    }
    if (route === '/state' && method === 'GET') {
      const canvasId = parsed.searchParams.get('canvas') || DEFAULT_CANVAS_ID
      if (!validCanvasId(canvasId)) throw new Error('画布 id 无效。')
      const board = await DB.kvGet(canvasStateKey(canvasId))
      return board ?? { nodes: [], edges: [], view: null }
    }
    if (route === '/state' && method === 'PUT') {
      const canvasId = parsed.searchParams.get('canvas') || DEFAULT_CANVAS_ID
      if (!validCanvasId(canvasId)) throw new Error('画布 id 无效。')
      const state = readJsonBody(options)
      if (state === null || typeof state !== 'object' || !Array.isArray(state.nodes)) {
        throw new Error('画布文档缺少 nodes 数组。')
      }
      await DB.kvSet(canvasStateKey(canvasId), state)
      return { ok: true, pruned: 0, savedAt: Date.now() }
    }
    if (route === '/settings' && method === 'GET') return await readSettings()
    if (route === '/settings' && method === 'PUT') return await saveSettings(readJsonBody(options))
    if (route === '/vip' && method === 'GET') return { unlocked: await readVipUnlocked() }
    if (route === '/vip' && method === 'POST') return await unlockVip(readJsonBody(options)?.password)
    if (route === '/update-check' && method === 'GET') return await checkUpdate()
    if (route === '/balance' && method === 'GET') return await fetchBalance()

    if (route === '/assets' && method === 'GET') {
      const assets = await listAssets()
      return { assets, total: assets.length }
    }
    if (route === '/assets' && method === 'POST') {
      const blob = options.body
      if (!(blob instanceof Blob)) throw new Error('请求体必须是图片文件。')
      return await storeAsset(blob)
    }
    if (route === '/assets/delete' && method === 'POST') {
      const body = readJsonBody(options)
      const ids = Array.isArray(body?.ids) ? body.ids : []
      return { ok: true, removed: await deleteAssets(ids) }
    }
    if (route === '/jobs' && method === 'POST') return await startJob(readJsonBody(options))
    if (route === '/jobs' && method === 'GET') return { jobs: await listJobs() }
    if (route === '/jobs/ack' && method === 'POST') {
      const body = readJsonBody(options)
      await DB.jobDelete(Array.isArray(body?.ids) ? body.ids.filter((id) => typeof id === 'string') : [])
      return { jobs: await listJobs() }
    }

    throw new Error(`未知接口：${method} ${route}`)
  }

  window.GeasyHost = { init, request, assetUrl, assetUrlFor: assetUrl }
})()
