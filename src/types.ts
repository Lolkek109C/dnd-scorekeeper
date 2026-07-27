export type EntryType = 'campaign' | 'oneshot'
export interface Scores { prep: number; improv: number; story: number; players: number; vibe: number }
export interface Folder { id: string; name: string; createdAt: string }
export interface Entry { id: string; createdAt: string; master: string; type: EntryType; title: string; folderId?: string; scores: Scores; total: number }
export interface Store { folders: Folder[]; entries: Entry[] }
