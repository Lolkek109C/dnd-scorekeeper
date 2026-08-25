export type Role = 'admin' | 'master' | 'user'
export type GameType = 'campaign' | 'oneshot'

export interface Scores {
  prep: number
  improv: number
  story: number
  players: number
  vibe: number
}

export interface Profile {
  id: string
  nickname: string
  role: Role
}

export interface Game {
  id: string
  title: string
  type: GameType
  created_by: string
  created_at: string
}

export interface Rating {
  id: string
  game_id: string
  author_id: string
  scores: Scores
  total: number
  created_at: string
}
