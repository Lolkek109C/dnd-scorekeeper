import type { Store } from '../types'
const KEY = 'dnd-scorekeeper-data'
export const emptyStore: Store = { folders: [], entries: [] }
export const loadStore = (): Store => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || emptyStore } catch { return emptyStore } }
export const saveStore = (store: Store) => localStorage.setItem(KEY, JSON.stringify(store))
