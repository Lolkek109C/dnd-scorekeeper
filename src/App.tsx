import { AnimatePresence, motion } from 'framer-motion'
import { Archive, ChevronLeft, ChevronRight, FolderPlus, Library, Plus, Search, Shield, Sparkles, Users, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { Game, GameType, Profile, Rating, Role, Scores } from './types'
import { supabase } from './lib/supabase'
import { getTotal } from './utils/scoreCalculator'

const criteria: { key: keyof Scores; title: string; hint: string }[] = [
  { key: 'prep', title: 'Соответствие жанру', hint: 'Передаёт ли игра настроение и правила своего жанра.' },
  { key: 'improv', title: 'Взаимодействие', hint: 'Насколько живо ведущий развивает идеи игроков.' },
  { key: 'story', title: 'Адаптивность мастера', hint: 'Умение менять сюжет при неожиданных решениях группы.' },
  { key: 'players', title: 'Адаптивность мастера', hint: 'Учёт темпа, интересов и комфорта игроков.' },
  { key: 'vibe', title: 'Атмосфера / вайб', hint: 'Общее настроение вечера — ключевой множитель итоговой оценки.' },
]
const initialScores: Scores = { prep: 7, improv: 7, story: 7, players: 7, vibe: 7 }
const date = (value: string) => new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium' }).format(new Date(value))
const average = (items: Rating[]) => items.length ? Math.round(items.reduce((sum, item) => sum + item.total, 0) / items.length) : 0

export default function App() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [games, setGames] = useState<Game[]>([])
  const [ratings, setRatings] = useState<Rating[]>([])
  const [tab, setTab] = useState<'evaluation' | 'library'>('evaluation')
  const [loading, setLoading] = useState(true)
  const [collapsed, setCollapsed] = useState(false)
  const [toast, setToast] = useState('')
  const [gameDialog, setGameDialog] = useState(false)
  const [selectedGame, setSelectedGame] = useState<Game | null>(null)
  const notify = (text: string) => { setToast(text); window.setTimeout(() => setToast(''), 3000) }

  const loadData = async (userId: string) => {
    const [profileResult, profilesResult, gamesResult, ratingsResult] = await Promise.all([
      supabase.from('profiles').select('id,nickname,role').eq('id', userId).single(),
      supabase.from('profiles').select('id,nickname,role').order('nickname'),
      supabase.from('games').select('*').order('created_at', { ascending: false }),
      supabase.from('ratings').select('*').order('created_at', { ascending: false }),
    ])
    if (profileResult.error) throw profileResult.error
    setProfile(profileResult.data as Profile)
    setProfiles((profilesResult.data ?? []) as Profile[])
    setGames((gamesResult.data ?? []) as Game[])
    setRatings((ratingsResult.data ?? []) as Rating[])
  }

  useEffect(() => {
    void supabase.auth.getUser().then(async ({ data }) => {
      if (data.user) await loadData(data.user.id).catch(() => notify('Не удалось загрузить библиотеку'))
      setLoading(false)
    })
  }, [])

  const isCreator = profile?.role === 'master' || profile?.role === 'admin'
  const nickById = (id: string) => profiles.find(item => item.id === id)?.nickname ?? 'Неизвестный игрок'
  const refresh = async () => { if (profile) await loadData(profile.id) }

  if (loading) return <div className="boot">Загружаем Quest Score…</div>
  if (!profile) return <NicknameGate onReady={async id => { await loadData(id); notify('Добро пожаловать в Quest Score') }} />

  return <main className={`shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
    <aside className="side">
      <div className="brand"><div className="brand-icon"><Sparkles size={19}/></div><div><b>Quest Score</b><span>Оценки мастеров</span></div></div>
      <button className="curtain" aria-label="Свернуть меню" onClick={() => setCollapsed(!collapsed)}>{collapsed ? <ChevronRight size={17}/> : <ChevronLeft size={17}/>}</button>
      <nav>
        <button className={tab === 'evaluation' ? 'nav-active' : ''} onClick={() => setTab('evaluation')}><Plus size={19}/><span>Оценка</span></button>
        <button className={tab === 'library' ? 'nav-active' : ''} onClick={() => setTab('library')}><Library size={19}/><span>Библиотека</span><em>{games.length}</em></button>
      </nav>
      <div className="side-tip"><Sparkles size={18}/><p><b>Хорошая игра —<br/>это приключение.</b><br/><span>Оставьте впечатление о партии.</span></p></div>
      <div className="account"><div className="avatar">{profile.nickname.slice(0, 1).toUpperCase()}</div><div><b>{profile.nickname}</b><span>{roleTitle(profile.role)}</span></div></div>
    </aside>
    <section className="content">
      <header><div><p className="eyebrow">{tab === 'evaluation' ? 'ОБЩАЯ БИБЛИОТЕКА' : 'ИГРЫ МАСТЕРОВ'}</p><h1>{tab === 'evaluation' ? 'Оцените партию' : 'Библиотека игр'}</h1></div><div className="header-mark">D20</div></header>
      <AnimatePresence mode="wait">
        {tab === 'evaluation'
          ? <motion.div key="evaluation" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><Evaluation games={games} profile={profile} onSave={async (gameId, scores) => { const total = getTotal(scores); const { error } = await supabase.from('ratings').insert({ game_id: gameId, author_id: profile.id, scores, total }); if (error) return notify('Не удалось сохранить оценку'); await refresh(); notify('Оценка добавлена в общую библиотеку') }}/></motion.div>
          : <motion.div key="library" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><LibraryPage games={games} ratings={ratings} profiles={profiles} user={profile} creator={isCreator} nickById={nickById} onCreate={() => setGameDialog(true)} onOpen={setSelectedGame} onGrant={async target => { const { error } = await supabase.from('profiles').update({ role: 'master' }).eq('id', target.id); if (error) return notify('Не удалось выдать роль'); await refresh(); notify(`${target.nickname} теперь мастер`) }}/></motion.div>}
      </AnimatePresence>
    </section>
    <AnimatePresence>{gameDialog && <GameDialog close={() => setGameDialog(false)} onCreate={async (title, type) => { const { error } = await supabase.from('games').insert({ title, type, created_by: profile.id }); if (error) return notify('Не удалось создать игру'); await refresh(); setGameDialog(false); notify(type === 'campaign' ? 'Кампейн создан' : 'Ваншот создан') }}/>}</AnimatePresence>
    <AnimatePresence>{selectedGame && <GameDetails game={selectedGame} ratings={ratings.filter(item => item.game_id === selectedGame.id)} nickById={nickById} close={() => setSelectedGame(null)}/>}</AnimatePresence>
    <AnimatePresence>{toast && <motion.div className="toast" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }}>{toast}</motion.div>}</AnimatePresence>
  </main>
}

function NicknameGate({ onReady }: { onReady: (id: string) => Promise<void> }) {
  const [nickname, setNickname] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const submit = async () => {
    const name = nickname.trim()
    if (!/^[\p{L}\p{N}_-]{3,24}$/u.test(name)) return setError('Используйте 3–24 буквы, цифры, «_» или «-».')
    setPending(true); setError('')
    const { data, error: authError } = await supabase.auth.signInAnonymously({ options: { data: { nickname: name } } })
    if (authError || !data.user) { setPending(false); setError('Этот ник уже занят или анонимный вход ещё не включён в Supabase.') ; return }
    try { await onReady(data.user.id) } catch { setError('Профиль не создан. Проверьте SQL-настройку базы.') } finally { setPending(false) }
  }
  return <main className="gate"><section><div className="brand-icon"><Sparkles/></div><p className="eyebrow">ДОБРО ПОЖАЛОВАТЬ</p><h1>Quest Score</h1><p>Выберите уникальный ник. Он будет показан рядом с вашими оценками.</p><input autoFocus value={nickname} maxLength={24} onChange={event => setNickname(event.target.value)} onKeyDown={event => event.key === 'Enter' && void submit()} placeholder="Ваш ник"/><small>{error || 'Ник нельзя будет изменить после регистрации.'}</small><button className="primary" disabled={pending} onClick={() => void submit()}>{pending ? 'Создаём профиль…' : 'Войти'}</button></section></main>
}

function Evaluation({ games, profile, onSave }: { games: Game[]; profile: Profile; onSave: (gameId: string, scores: Scores) => Promise<void> }) {
  const [gameId, setGameId] = useState(''); const [scores, setScores] = useState(initialScores); const [saving, setSaving] = useState(false)
  const total = getTotal(scores)
  const game = games.find(item => item.id === gameId)
  const save = async () => { if (!gameId) return; setSaving(true); await onSave(gameId, scores); setSaving(false) }
  return <div className="evaluation-grid"><div className="form-area"><section className="panel intro"><span className="step">01</span><div><h2>Выберите игру</h2><p>Кампейны и ваншоты создают мастера. Ваша оценка будет видна всем.</p></div><label>Игра<select value={gameId} onChange={event => setGameId(event.target.value)}><option value="">Выберите кампейн или ваншот</option>{games.map(item => <option value={item.id} key={item.id}>{item.type === 'campaign' ? 'Кампейн' : 'Ваншот'} · {item.title}</option>)}</select></label>{game && <div className="chosen-game"><span>{game.type === 'campaign' ? 'КАМПЕЙН' : 'ВАНШОТ'}</span><b>{game.title}</b><small>Оценку оставляет: {profile.nickname}</small></div>}</section><section className="panel scores"><span className="step">02</span><div><h2>Впечатления от игры</h2><p>Пять критериев по шкале от 1 до 10.</p></div>{criteria.map((item, index) => <div className={`score ${item.key === 'vibe' ? 'vibe-score' : ''}`} key={item.key}><div><b>{item.title}</b><small>{item.hint}</small></div><input aria-label={item.title} type="range" min="1" max="10" value={scores[item.key]} style={{ '--value': `${((scores[item.key] - 1) / 9) * 100}%` } as React.CSSProperties} onChange={event => setScores({ ...scores, [item.key]: Number(event.target.value) })}/><strong>{scores[item.key]}</strong>{item.key === 'vibe' && <span className="multiplier">Множитель итоговой оценки</span>}{index === 3 && <div className="divider"/>}</div>)}</section></div><aside className="result-card"><div className="result-top"><span>Итоговая оценка</span><span className="pulse"/></div><div className="total">{total}</div><p>Оценка партии с учётом<br/>атмосферы за игровым столом.</p><div className="formula"><span>Основные критерии × 1.4</span><b>{Math.round((scores.prep + scores.improv + scores.story + scores.players) * 1.4)}</b><span>Атмосфера</span><b>× {scores.vibe}</b></div><button className="save" disabled={!gameId || saving} onClick={() => void save()}><Archive size={18}/>{saving ? 'Сохраняем…' : 'Сохранить оценку'}</button></aside></div>
}

function LibraryPage({ games, ratings, profiles, user, creator, nickById, onCreate, onOpen, onGrant }: { games: Game[]; ratings: Rating[]; profiles: Profile[]; user: Profile; creator: boolean; nickById: (id: string) => string; onCreate: () => void; onOpen: (game: Game) => void; onGrant: (profile: Profile) => Promise<void> }) {
  const [query, setQuery] = useState(''); const [filter, setFilter] = useState<'all' | GameType>('all')
  const visible = useMemo(() => games.filter(game => (filter === 'all' || game.type === filter) && game.title.toLowerCase().includes(query.toLowerCase())), [games, filter, query])
  const campaigns = visible.filter(item => item.type === 'campaign'), oneshots = visible.filter(item => item.type === 'oneshot')
  const Cards = ({ items }: { items: Game[] }) => <div className="game-grid">{items.map(game => <GameCard key={game.id} game={game} ratings={ratings.filter(item => item.game_id === game.id)} creator={nickById(game.created_by)} open={() => onOpen(game)}/>)}</div>
  return <div><div className="library-tools">{creator && <button className="primary" onClick={onCreate}><FolderPlus size={18}/>Создать игру</button>}<label className="search"><Search size={18}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Поиск игры"/></label></div><div className="filters"><button className={filter === 'all' ? 'active-filter' : ''} onClick={() => setFilter('all')}>Все</button><button className={filter === 'campaign' ? 'active-filter' : ''} onClick={() => setFilter('campaign')}>Кампейны</button><button className={filter === 'oneshot' ? 'active-filter' : ''} onClick={() => setFilter('oneshot')}>Ваншоты</button></div>{filter !== 'oneshot' && <section className="folder-section"><div className="section-title"><h2>Кампейны</h2><span>{campaigns.length}</span></div><Cards items={campaigns}/>{!campaigns.length && <p className="muted">Кампейнов пока нет.</p>}</section>}{filter !== 'campaign' && <section className="folder-section"><div className="section-title"><h2>Ваншоты</h2><span>{oneshots.length}</span></div><Cards items={oneshots}/>{!oneshots.length && <p className="muted">Ваншотов пока нет.</p>}</section>}{user.role === 'admin' && <section className="users-section"><div className="section-title"><h2><Shield size={17}/> Управление ролями</h2></div>{profiles.map(item => <div className="user-row" key={item.id}><div className="avatar">{item.nickname[0]?.toUpperCase()}</div><b>{item.nickname}</b><span>{roleTitle(item.role)}</span>{item.role === 'user' && <button className="primary" onClick={() => void onGrant(item)}>Сделать мастером</button>}</div>)}</section>}</div>
}

function GameCard({ game, ratings, creator, open }: { game: Game; ratings: Rating[]; creator: string; open: () => void }) { return <motion.article className="game-card" whileHover={{ y: -4 }} onClick={open}><div className="game-average">{ratings.length ? average(ratings) : '—'}<small>средняя</small></div><div><span>{game.type === 'campaign' ? 'Кампейн' : 'Ваншот'}</span><h3>{game.title}</h3><p>Создал: <b>{creator}</b></p><small>{ratings.length} оценок · {date(game.created_at)}</small></div></motion.article> }

function GameDialog({ close, onCreate }: { close: () => void; onCreate: (title: string, type: GameType) => Promise<void> }) { const [title, setTitle] = useState(''); const [type, setType] = useState<GameType>('campaign'); const [saving, setSaving] = useState(false); const submit = async () => { if (!title.trim()) return; setSaving(true); await onCreate(title.trim(), type); setSaving(false) }; return <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><section className="dialog"><button className="close" onClick={close}><X/></button><h2>Новая игра</h2><label>Формат<div className="switch"><button className={type === 'campaign' ? 'picked' : ''} onClick={() => setType('campaign')}>Кампейн</button><button className={type === 'oneshot' ? 'picked' : ''} onClick={() => setType('oneshot')}>Ваншот</button></div></label><label>Название<input autoFocus value={title} onChange={event => setTitle(event.target.value)} placeholder={type === 'campaign' ? 'Проклятие Страда' : 'Башня Безумца'}/></label><div><button onClick={close}>Отмена</button><button className="primary" disabled={saving} onClick={() => void submit()}>{saving ? 'Создаём…' : 'Создать'}</button></div></section></motion.div> }

function GameDetails({ game, ratings, nickById, close }: { game: Game; ratings: Rating[]; nickById: (id: string) => string; close: () => void }) { return <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}><motion.section className="details game-details" initial={{ scale: .97, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: .97, y: 10 }} onClick={event => event.stopPropagation()}><button className="close" onClick={close}><X/></button><p className="eyebrow">{game.type === 'campaign' ? 'КАМПЕЙН' : 'ВАНШОТ'}</p><h2>{game.title}</h2><p className="muted">Создал: {nickById(game.created_by)} · {date(game.created_at)}</p><div className="detail-meta"><div><span>Средняя оценка</span><strong>{ratings.length ? average(ratings) : '—'}</strong></div><div><span>Оценок игроков</span><strong>{ratings.length}</strong></div></div><div className="ratings-list">{ratings.length ? ratings.map(item => <div key={item.id}><b>{nickById(item.author_id)}</b><span>{item.total}</span><small>{date(item.created_at)}</small></div>) : <p className="muted">Пока никто не оценил эту игру.</p>}</div></motion.section></motion.div> }

const roleTitle = (role: Role) => role === 'admin' ? 'Администратор' : role === 'master' ? 'Мастер' : 'Игрок'
