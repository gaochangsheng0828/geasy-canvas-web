/*
 * IndexedDB for the standalone canvas.
 *
 * The DSH build kept the board document and the image files on the Host's
 * disk.  A static page has no Host, so both live here instead:
 *
 *   kv      small values: the board document, provider settings, the API key,
 *           onboarding state, and the remembered local-directory handle.
 *   assets  one record per picture: { id, blob, mime, width, height, size, at }.
 *   jobs    generation jobs, so an accidental refresh can report them as
 *           interrupted instead of leaving a card spinning forever.
 */
(function () {
  'use strict'

  const NAME = 'geasy-canvas-web'
  const VERSION = 1
  let opening = null

  function open() {
    if (opening !== null) return opening
    opening = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) {
        reject(new Error('这个浏览器不支持 IndexedDB，无法在本地保存画板。'))
        return
      }
      const request = indexedDB.open(NAME, VERSION)
      request.onupgradeneeded = () => {
        const database = request.result
        if (!database.objectStoreNames.contains('kv')) database.createObjectStore('kv')
        if (!database.objectStoreNames.contains('assets')) database.createObjectStore('assets', { keyPath: 'id' })
        if (!database.objectStoreNames.contains('jobs')) database.createObjectStore('jobs', { keyPath: 'id' })
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => {
        opening = null
        reject(request.error ?? new Error('无法打开本地画板数据库。'))
      }
      request.onblocked = () => {
        // Another tab is on an older version; the caller will see no success
        // and the page's error state will explain it.
      }
    })
    return opening
  }

  function result(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('IndexedDB 请求失败。'))
    })
  }

  function completed(transaction) {
    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB 事务失败。'))
      transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB 事务被中止（可能是浏览器存储空间不足）。'))
    })
  }

  async function kvGet(key) {
    const database = await open()
    return result(database.transaction('kv').objectStore('kv').get(key))
  }

  async function kvSet(key, value) {
    const database = await open()
    const transaction = database.transaction('kv', 'readwrite')
    transaction.objectStore('kv').put(value, key)
    await completed(transaction)
  }

  async function kvDelete(key) {
    const database = await open()
    const transaction = database.transaction('kv', 'readwrite')
    transaction.objectStore('kv').delete(key)
    await completed(transaction)
  }

  async function assetGet(id) {
    const database = await open()
    return result(database.transaction('assets').objectStore('assets').get(id))
  }

  async function assetPut(record) {
    const database = await open()
    const transaction = database.transaction('assets', 'readwrite')
    transaction.objectStore('assets').put(record)
    await completed(transaction)
  }

  async function assetDelete(ids) {
    const database = await open()
    const transaction = database.transaction('assets', 'readwrite')
    const store = transaction.objectStore('assets')
    for (const id of ids) store.delete(id)
    await completed(transaction)
  }

  async function assetAll() {
    const database = await open()
    const rows = await result(database.transaction('assets').objectStore('assets').getAll())
    return rows.sort((a, b) => (b.at ?? 0) - (a.at ?? 0))
  }

  async function jobPut(job) {
    const database = await open()
    const transaction = database.transaction('jobs', 'readwrite')
    transaction.objectStore('jobs').put(job)
    await completed(transaction)
  }

  async function jobDelete(ids) {
    const database = await open()
    const transaction = database.transaction('jobs', 'readwrite')
    const store = transaction.objectStore('jobs')
    for (const id of ids) store.delete(id)
    await completed(transaction)
  }

  async function jobAll() {
    const database = await open()
    return result(database.transaction('jobs').objectStore('jobs').getAll())
  }

  /** Ask the browser not to evict this origin's data under storage pressure. */
  async function requestPersistence() {
    try {
      if (navigator.storage?.persist) return await navigator.storage.persist()
    } catch {
      // The canvas still works without it; the export remains the durable backup.
    }
    return false
  }

  window.GeasyDB = {
    name: NAME,
    open,
    kvGet,
    kvSet,
    kvDelete,
    assetGet,
    assetPut,
    assetDelete,
    assetAll,
    jobPut,
    jobDelete,
    jobAll,
    requestPersistence,
  }
})()
