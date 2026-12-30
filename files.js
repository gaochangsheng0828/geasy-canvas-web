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

  const SHORTCUT_ICON_B64 = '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'

  const DB = window.GeasyDB
  const HANDLE_KEY = 'directoryHandle'
  const CANVAS_HANDLES_KEY = 'canvasFileHandles'
  const SHORTCUT_HANDLE_KEY = 'shortcutFileHandle'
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
  let shortcutHandle = null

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
    try {
      const storedShortcut = await DB.kvGet(SHORTCUT_HANDLE_KEY)
      if (storedShortcut && typeof storedShortcut === 'object') shortcutHandle = storedShortcut
    } catch {
      // A missing shortcut handle only means the next save asks once.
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

  function utf16leBytes(text) {
    const value = String(text)
    const bytes = new Uint8Array(value.length * 2)
    for (let index = 0; index < value.length; index += 1) {
      const code = value.charCodeAt(index)
      bytes[index * 2] = code & 0xff
      bytes[index * 2 + 1] = (code >>> 8) & 0xff
    }
    return bytes
  }

  function writeUint16(bytes, offset, value) {
    bytes[offset] = value & 0xff
    bytes[offset + 1] = (value >>> 8) & 0xff
  }

  function writeUint32(bytes, offset, value) {
    bytes[offset] = value & 0xff
    bytes[offset + 1] = (value >>> 8) & 0xff
    bytes[offset + 2] = (value >>> 16) & 0xff
    bytes[offset + 3] = (value >>> 24) & 0xff
  }

  /**
   * Build a real Windows Internet Shortcut (.lnk) in the browser.
   *
   * The target is stored in the URL shell item (the same layout Explorer's
   * "Create Shortcut" wizard writes), with the display name and an environment
   * icon location. A standard 4-byte terminal block closes the link.
   */
  function buildInternetShortcut(url, title, iconLocation) {
    const urlBytes = utf16leBytes(url)
    const titleBytes = utf16leBytes(title)
    const iconBytes = utf16leBytes(iconLocation)
    const envIcon = String(iconLocation).replace(/,-?\d+$/u, '')
    const envAnsi = new Uint8Array(260)
    for (let index = 0; index < Math.min(envIcon.length, 259); index += 1) {
      envAnsi[index] = envIcon.charCodeAt(index) & 0xff
    }
    const envWide = new Uint8Array(520)
    envWide.set(utf16leBytes(envIcon).subarray(0, 518), 0)
    const itemSize = 12 + urlBytes.length
    const idListSize = 20 + itemSize + 2
    const total = 76 + 2 + idListSize + 2 + titleBytes.length + 2 + iconBytes.length + 788 + 4
    const bytes = new Uint8Array(total)
    writeUint32(bytes, 0, 0x4c)
    bytes.set([0x01, 0x14, 0x02, 0x00, 0x00, 0x00, 0x00, 0x00, 0xc0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x46], 4)
    writeUint32(bytes, 20, 0x60c5)
    let offset = 76
    writeUint16(bytes, offset, idListSize)
    offset += 2
    bytes.set([0x14, 0x00, 0x1f, 0x68, 0x80, 0x53, 0x1c, 0x87, 0xa0, 0x42, 0x69, 0x10, 0xa2, 0xea, 0x08, 0x00, 0x2b, 0x30, 0x30, 0x9d], offset)
    offset += 20
    writeUint16(bytes, offset, itemSize)
    offset += 2
    bytes.set([0x61, 0x80, 0x00, 0x00, 0x00, 0x00], offset)
    offset += 6
    bytes.set(urlBytes, offset)
    offset += urlBytes.length
    offset += 4
    writeUint16(bytes, offset, 0)
    offset += 2
    writeUint16(bytes, offset, title.length)
    offset += 2
    bytes.set(titleBytes, offset)
    offset += titleBytes.length
    writeUint16(bytes, offset, iconLocation.length)
    offset += 2
    bytes.set(iconBytes, offset)
    offset += iconBytes.length
    writeUint32(bytes, offset, 0x314)
    offset += 4
    writeUint32(bytes, offset, 0xa0000007)
    offset += 4
    bytes.set(envAnsi, offset)
    offset += 260
    bytes.set(envWide, offset)
    offset += 520
    writeUint32(bytes, offset, 0)
    return bytes
  }

  async function createDesktopShortcut(url, title) {
    const icon = Uint8Array.from(atob(SHORTCUT_ICON_B64), (char) => char.charCodeAt(0))
    const iconPath = '%USERPROFILE%\\Downloads\\geasy-canvas.ico'
    const shortcut = buildInternetShortcut(url, title, iconPath)
    let iconDownloaded = false
    try {
      iconDownloaded = window.localStorage.getItem('geasy-canvas-shortcut-icon') === '1'
    } catch {
      iconDownloaded = false
    }
    if (!iconDownloaded) {
      browserDownload('geasy-canvas.ico', new Blob([icon], { type: 'image/x-icon' }))
      try {
        window.localStorage.setItem('geasy-canvas-shortcut-icon', '1')
      } catch {
        // The download still happened; only the one-time marker was unavailable.
      }
    }
    if (typeof window.showSaveFilePicker !== 'function') {
      browserDownload(`${title}.lnk`, new Blob([shortcut], { type: 'application/octet-stream' }))
      return `${title}.lnk`
    }
    let handle = shortcutHandle
    if (handle !== null) {
      let permission = await queryFile(handle)
      if (permission !== 'granted' && typeof handle.requestPermission === 'function') {
        try {
          permission = await handle.requestPermission({ mode: 'readwrite' })
        } catch {
          permission = 'prompt'
        }
      }
      if (permission !== 'granted') handle = null
    }
    if (handle === null) {
      handle = await window.showSaveFilePicker({
        suggestedName: `${title}.lnk`,
        startIn: 'desktop',
        types: [{ description: 'Windows 快捷方式', accept: { 'application/octet-stream': ['.lnk'] } }],
      })
      shortcutHandle = handle
      try {
        await DB.kvSet(SHORTCUT_HANDLE_KEY, handle)
      } catch {
        // The shortcut is still written; only the remembered target is lost.
      }
    }
    const writable = await handle.createWritable()
    try {
      await writable.write(new Blob([shortcut], { type: 'application/octet-stream' }))
    } finally {
      await writable.close()
    }
    return typeof handle.name === 'string' && handle.name !== '' ? handle.name : `${title}.lnk`
  }

  window.GeasyFiles = {
    init,
    subscribe,
    state: snapshot,
    pickDirectory,
    revealDirectory,
    createDesktopShortcut,
    buildInternetShortcut,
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
