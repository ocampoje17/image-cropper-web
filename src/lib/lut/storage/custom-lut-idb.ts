import type { Lut3D, StoredCustomLut } from '../types'
import { LUT_IDB_NAME, LUT_IDB_STORE, LUT_IDB_VERSION } from './keys'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(LUT_IDB_NAME, LUT_IDB_VERSION)
    req.onerror = () => reject(req.error ?? new Error('IDB open failed'))
    req.onsuccess = () => resolve(req.result)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(LUT_IDB_STORE)) {
        db.createObjectStore(LUT_IDB_STORE, { keyPath: 'id' })
      }
    }
  })
}

type StoredRow = {
  id: string
  name: string
  category: Lut3D['category']
  source: Lut3D['source']
  size: number
  /** float32 buffer */
  data: ArrayBuffer
  createdAt: number
}

function lutToRow(lut: Lut3D, createdAt = Date.now()): StoredRow {
  return {
    id: lut.id,
    name: lut.name,
    category: lut.category,
    source: lut.source,
    size: lut.size,
    data: lut.data.buffer.slice(
      lut.data.byteOffset,
      lut.data.byteOffset + lut.data.byteLength,
    ) as ArrayBuffer,
    createdAt,
  }
}

function rowToLut(row: StoredRow): StoredCustomLut {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    source: row.source,
    size: row.size,
    data: new Float32Array(row.data),
    createdAt: row.createdAt,
  }
}

export async function idbSaveCustomLut(lut: Lut3D): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LUT_IDB_STORE, 'readwrite')
    tx.objectStore(LUT_IDB_STORE).put(lutToRow(lut))
    tx.oncomplete = () => {
      db.close()
      resolve()
    }
    tx.onerror = () => {
      db.close()
      reject(tx.error)
    }
  })
}

export async function idbGetCustomLut(id: string): Promise<StoredCustomLut | null> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LUT_IDB_STORE, 'readonly')
    const req = tx.objectStore(LUT_IDB_STORE).get(id)
    req.onsuccess = () => {
      db.close()
      const row = req.result as StoredRow | undefined
      resolve(row ? rowToLut(row) : null)
    }
    req.onerror = () => {
      db.close()
      reject(req.error)
    }
  })
}

export async function idbListCustomLuts(): Promise<StoredCustomLut[]> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LUT_IDB_STORE, 'readonly')
    const req = tx.objectStore(LUT_IDB_STORE).getAll()
    req.onsuccess = () => {
      db.close()
      const rows = (req.result as StoredRow[]) ?? []
      resolve(rows.map(rowToLut))
    }
    req.onerror = () => {
      db.close()
      reject(req.error)
    }
  })
}

export async function idbDeleteCustomLut(id: string): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LUT_IDB_STORE, 'readwrite')
    tx.objectStore(LUT_IDB_STORE).delete(id)
    tx.oncomplete = () => {
      db.close()
      resolve()
    }
    tx.onerror = () => {
      db.close()
      reject(tx.error)
    }
  })
}

export function storedToLut3D(s: StoredCustomLut): Lut3D {
  return {
    id: s.id,
    name: s.name,
    category: s.category,
    size: s.size,
    data: s.data,
    source: s.source,
  }
}
