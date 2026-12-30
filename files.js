/*
 * Local image directory.
 *
 * Browsers cannot write to arbitrary folders by themselves.  The File System
 * Access API (Chromium: Chrome / Edge) lets the user grant one directory; the
 * handle is remembered in IndexedDB and reused after a reload.  When the
 * browser has no such API, the app still works: downloads fall back to the
 * browser's normal download folder.
 *
 * Two entry points:
 *   saveBlob(name, blob, { interactive })  — explicit "save image" actions.
 *   mirrorAsset(name, blob)                — a quiet copy of every new image
 *                                             when the grant is already active.
 */
(function () {
  'use strict'


  const DB = window.GeasyDB
  const HANDLE_KEY = 'directoryHandle'
  const CANVAS_HANDLES_KEY = 'canvasFileHandles'
  const state = {
    supported: typeof window.showDirectoryPicker === 'function',
    handle: null,
    name: '',
    permission: 'none',
  }
  const listeners = new Set()
  const canvasHandles = new Map()
  const canvasPermissions = new Map()
  const canvasListeners = new Map()

  function snapshot() {
    return {
      supported: state.supported,
      name: state.name,
      permission: state.permission,
      selected: state.handle !== null,
    }
  }

  function emit() {
    const value = snapshot()
    for (const listener of listeners) {
      try {
        listener(value)
      } catch {
        // A broken listener must not block the directory operation itself.
      }
    }
  }

  function subscribe(listener) {
    listeners.add(listener)
    try {
      listener(snapshot())
    } catch {
      // ignore
    }
    return () => listeners.delete(listener)
  }

  function canvasSnapshot(canvasId) {
    const handle = canvasHandles.get(canvasId)
    return {
      selected: handle !== undefined,
      name: typeof handle?.name === 'string' ? handle.name : '',
      permission: handle === undefined ? 'none' : (canvasPermissions.get(canvasId) ?? 'prompt'),
    }
  }

  function emitCanvas(canvasId) {
    const listenersForCanvas = canvasListeners.get(canvasId)
    if (listenersForCanvas === undefined) return
    const value = canvasSnapshot(canvasId)
    for (const listener of listenersForCanvas) {
      try {
        listener(value)
      } catch {
        // A broken listener must not block the file write itself.
      }
    }
  }

  function subscribeCanvas(canvasId, listener) {
    let listenersForCanvas = canvasListeners.get(canvasId)
    if (listenersForCanvas === undefined) {
      listenersForCanvas = new Set()
      canvasListeners.set(canvasId, listenersForCanvas)
    }
    listenersForCanvas.add(listener)
    try {
      listener(canvasSnapshot(canvasId))
    } catch {
      // ignore
    }
    return () => {
      listenersForCanvas.delete(listener)
      if (listenersForCanvas.size === 0) canvasListeners.delete(canvasId)
    }
  }

  async function queryFile(handle) {
    try {
      if (typeof handle?.queryPermission === 'function') {
        return await handle.queryPermission({ mode: 'readwrite' })
      }
    } catch {
      // A handle that cannot be queried needs a user-authorized save.
    }
    return 'prompt'
  }

  async function query(handle) {
    try {
      if (typeof handle.queryPermission === 'function') {
        return await handle.queryPermission({ mode: 'readwrite' })
      }
    } catch {
      // Fall through: without a permission query an old handle cannot be used
      // silently, only after a fresh pick.
    }
    return 'prompt'
  }

  async function init() {
    let stored
    try {
      stored = await DB.kvGet(HANDLE_KEY)
    } catch {
      stored = undefined
    }
    if (stored && typeof stored === 'object' && typeof stored.name === 'string') {
      state.handle = stored
      state.name = stored.name
      state.permission = await query(stored)
    }
    let storedFiles
    try {
      storedFiles = await DB.kvGet(CANVAS_HANDLES_KEY)
    } catch {
      storedFiles = undefined
    }
    if (storedFiles !== null && typeof storedFiles === 'object' && !Array.isArray(storedFiles)) {
      for (const [canvasId, handle] of Object.entries(storedFiles)) {
        if (typeof canvasId !== 'string' || handle === null || typeof handle !== 'object') continue
        canvasHandles.set(canvasId, handle)
        canvasPermissions.set(canvasId, await queryFile(handle))
      }
    }
    emit()
    return snapshot()
  }

  async function persist(handle) {
    try {
      await DB.kvSet(HANDLE_KEY, handle)
    } catch (error) {
      // A handle could not be cloned (older browser); the selection still works
      // for this tab, it just will not survive a reload.
      console.warn('[Geasy canvas] 无法记住本地保存目录：', error)
    }
  }

  async function persistCanvasHandles() {
    try {
      await DB.kvSet(CANVAS_HANDLES_KEY, Object.fromEntries(canvasHandles))
    } catch (error) {
      // A handle could not be cloned (older browser); this tab can still write
      // until it closes, but the location will not survive a reload.
      console.warn('[Geasy canvas] 无法记住画布保存位置：', error)
    }
  }

  async function remember(handle) {
    state.handle = handle
    state.name = typeof handle?.name === 'string' ? handle.name : '已选目录'
    state.permission = await query(handle)
    if (state.permission !== 'granted' && typeof handle.requestPermission === 'function') {
      try {
        state.permission = await handle.requestPermission({ mode: 'readwrite' })
      } catch {
        // The caller sees the permission state and can ask again from a click.
      }
    }
    await persist(handle)
    emit()
    return snapshot()
  }

  async function pickDirectory() {
    if (!state.supported) {
      throw new Error('当前浏览器不支持选择本地目录。')
    }
    const handle = await window.showDirectoryPicker({
      id: 'geasy-canvas-images',
      mode: 'readwrite',
      startIn: 'pictures',
    })
    return await remember(handle)
  }

  async function grantPermission() {
    if (state.handle === null) return 'none'
    let permission = await query(state.handle)
    if (permission !== 'granted' && typeof state.handle.requestPermission === 'function') {
      try {
        permission = await state.handle.requestPermission({ mode: 'readwrite' })
      } catch {
        permission = 'prompt'
      }
    }
    state.permission = permission
    emit()
    return permission
  }

  async function clearDirectory() {
    state.handle = null
    state.name = ''
    state.permission = 'none'
    try {
      await DB.kvDelete(HANDLE_KEY)
    } catch {
      // The in-memory state is gone either way; the next init re-reads.
    }
    emit()
  }

  async function revealDirectory() {
    if (state.handle === null) throw new Error('尚未选择图片保存目录。')
    if (typeof window.showDirectoryPicker !== 'function') throw new Error('当前浏览器不支持打开本地目录。')
    try {
      await window.showDirectoryPicker({ id: 'geasy-canvas-images', mode: 'read', startIn: state.handle })
      return true
    } catch (error) {
      if (error?.name === 'AbortError') return false
      throw error
    }
  }

  function safeName(name) {
    const fallback = 'image.png'
    let text = typeof name === 'string' && name.trim() !== '' ? name.trim() : fallback
    const dot = text.lastIndexOf('.')
    const stem = dot > 0 ? text.slice(0, dot) : text
    const ext = dot > 0 ? text.slice(dot) : ''
    const safeStem = stem
      .replace(/[\\/:*?"<>|\u0000-\u001f]/gu, '_')
      .replace(/^\.+/u, '_')
      .replace(/[. ]+$/u, '')
      .slice(0, 120) || 'image'
    const safeExt = ext.replace(/[\\/:*?"<>|\u0000-\u001f]/gu, '').slice(0, 16)
    return safeStem + (safeExt || (dot > 0 ? '' : '.png'))
  }

  async function write(handle, fileName, blob) {
    const name = safeName(fileName)
    const file = await handle.getFileHandle(name, { create: true })
    const writable = await file.createWritable()
    try {
      await writable.write(blob)
    } finally {
      await writable.close()
    }
    return name
  }

  function browserDownload(fileName, blob) {
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = safeName(fileName)
    anchor.style.display = 'none'
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    setTimeout(() => URL.revokeObjectURL(url), 30_000)
    return anchor.download
  }

  /**
   * Save a blob.  With a granted directory the file lands there; otherwise
   * an explicit save falls back to the browser's download behaviour.
   */
  async function saveBlob(fileName, blob, options = {}) {
    const interactive = options.interactive === true
    const name = safeName(fileName)
    if (state.handle !== null) {
      let permission = await query(state.handle)
      if (permission !== 'granted' && interactive && typeof state.handle.requestPermission === 'function') {
        try {
          permission = await state.handle.requestPermission({ mode: 'readwrite' })
        } catch {
          permission = 'prompt'
        }
      }
      state.permission = permission
      emit()
      if (permission === 'granted') {
        try {
          const written = await write(state.handle, name, blob)
          return { mode: 'dir', name: written }
        } catch (error) {
          if (!interactive) throw error
          // The directory may have been removed; tell the user rather than
          // quietly putting a file somewhere they did not choose.
          throw new Error(`无法写入「${state.name}」：${error instanceof Error ? error.message : String(error)}`)
        }
      }
      if (!interactive) return { mode: 'none', name }
    }
    if (!interactive) return { mode: 'none', name }
    const downloaded = browserDownload(name, blob)
    return { mode: 'download', name: downloaded }
  }

  /**
   * Copy a newly stored image into the selected folder, when the permission
   * is already there.  Never opens a permission prompt or triggers a browser
   * download — those would happen on an ordinary generation/edit action.
   */
  async function mirrorAsset(fileName, blob) {
    if (state.handle === null) return { mode: 'none' }
    let permission = await query(state.handle)
    state.permission = permission
    emit()
    if (permission !== 'granted') return { mode: 'none' }
    try {
      const name = await write(state.handle, fileName, blob)
      return { mode: 'dir', name }
    } catch (error) {
      console.warn('[Geasy canvas] 自动保存图片到本地目录失败：', error)
      return { mode: 'error', error: String(error?.message ?? error) }
    }
  }

  /**
   * Write the canvas autosave into the chosen image folder.
   *
   * Autosave never prompts for a permission: without an already granted
   * directory it reports `no-directory` / `no-permission` so the panel can
   * show "未保存" instead of pretending the document reached the folder.
   */
  async function saveDocument(fileName, text) {
    if (state.handle === null) {
      const error = new Error('尚未选择图片保存目录。')
      error.code = 'no-directory'
      throw error
    }
    const permission = await query(state.handle)
    const changed = state.permission !== permission
    state.permission = permission
    if (changed) emit()
    if (permission !== 'granted') {
      const error = new Error('图片保存目录没有写入权限。')
      error.code = 'no-permission'
      throw error
    }
    const name = await write(state.handle, fileName, new Blob([String(text)], { type: 'application/json' }))
    return { mode: 'dir', name }
  }

  /**
   * Choose (or re-authorize) the save file for one canvas.
   *
   * Only this interactive path opens the browser save dialog. Subsequent
   * automatic saves reuse the remembered handle without prompting.
   */
  async function authorizeCanvasFile(canvasId, suggestedName) {
    if (typeof canvasId !== 'string' || canvasId === '') throw new Error('画布不存在。')
    let handle = canvasHandles.get(canvasId)
    if (handle === undefined) {
      if (typeof window.showSaveFilePicker !== 'function') throw new Error('当前浏览器不支持选择画布保存位置。')
      handle = await window.showSaveFilePicker({
        suggestedName: typeof suggestedName === 'string' && suggestedName.trim() !== '' ? suggestedName.trim() : '画布.json',
        types: [{ description: 'Geasy 画布文件', accept: { 'application/json': ['.json'] } }],
      })
      canvasHandles.set(canvasId, handle)
      await persistCanvasHandles()
      canvasPermissions.set(canvasId, 'granted')
      emitCanvas(canvasId)
      return canvasSnapshot(canvasId)
    }
    let permission = await queryFile(handle)
    if (permission !== 'granted' && typeof handle.requestPermission === 'function') {
      try {
        permission = await handle.requestPermission({ mode: 'readwrite' })
      } catch {
        permission = 'prompt'
      }
    }
    const changed = canvasPermissions.get(canvasId) !== permission
    canvasPermissions.set(canvasId, permission)
    if (changed) emitCanvas(canvasId)
    if (permission !== 'granted') {
      const error = new Error('没有该画布保存位置的写入权限。')
      error.code = 'no-permission'
      throw error
    }
    return canvasSnapshot(canvasId)
  }

  /** Quietly write one canvas to its already chosen file. Never opens a dialog. */
  async function saveCanvasDocument(canvasId, text) {
    const handle = canvasHandles.get(canvasId)
    if (handle === undefined) return { mode: 'none', reason: 'no-file' }
    const permission = await queryFile(handle)
    const changed = canvasPermissions.get(canvasId) !== permission
    canvasPermissions.set(canvasId, permission)
    if (changed) emitCanvas(canvasId)
    if (permission !== 'granted') return { mode: 'none', reason: 'permission' }
    try {
      const writable = await handle.createWritable()
      try {
        await writable.write(new Blob([String(text)], { type: 'application/json' }))
      } finally {
        await writable.close()
      }
      return { mode: 'file', name: typeof handle.name === 'string' && handle.name !== '' ? handle.name : '画布.json' }
    } catch (error) {
      if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') {
        canvasPermissions.set(canvasId, 'prompt')
        emitCanvas(canvasId)
        return { mode: 'none', reason: 'permission' }
      }
      return { mode: 'error', error: String(error?.message ?? error) }
    }
  }

  /** Forget a closed canvas's save location; the user's file on disk is kept. */
  async function forgetCanvasFile(canvasId) {
    const existed = canvasHandles.delete(canvasId)
    canvasPermissions.delete(canvasId)
    if (existed) {
      await persistCanvasHandles()
      emitCanvas(canvasId)
    }
  }

  /**
   * Write every picture already stored in IndexedDB into the chosen folder.
   * Files whose name already exists are left alone (the name is the content
   * hash, so an existing file is the same picture). Returns how many new files
   * were written; throws when there is no writable folder.
   */
  async function copyAllAssets() {
    if (state.handle === null) throw new Error('尚未选择本地保存目录。')
    if (state.permission !== 'granted') throw new Error('没有写入该目录的权限。')
    const rows = await DB.assetAll()
    let written = 0
    for (const row of rows) {
      if (!row?.blob || typeof row.id !== 'string') continue
      try {
        await state.handle.getFileHandle(row.id)
        continue
      } catch {
        // not there yet — write it below
      }
      await write(state.handle, row.id, row.blob)
      written += 1
    }
    return written
  }

  window.GeasyFiles = {
    init,
    subscribe,
    state: snapshot,
    pickDirectory,
    revealDirectory,
    grantPermission,
    clearDirectory,
    saveBlob,
    mirrorAsset,
    saveDocument,
    canvasState: canvasSnapshot,
    subscribeCanvas,
    authorizeCanvasFile,
    saveCanvasDocument,
    forgetCanvasFile,
    copyAllAssets,
    safeName,
    browserDownload,
  }
})()
