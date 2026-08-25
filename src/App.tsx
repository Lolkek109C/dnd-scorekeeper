import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Dices, FolderPlus, Library, Plus, Search, Shield, Sparkles, Users, X } from 'lucide-react'
import { ChangeEvent, useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase'
import type { Game, GameType, Profile, Rating, Role, Scores } from './types'
import { getTotal } from './utils/scoreCalculator'

const criteria: { key: keyof Scores; title: string; hint: string }[] = [
  { key: 'prep', title: 'Соответствие жанру', hint: 'Передаёт ли игра настроение своего жанра.' },
  { key: 'improv', title: 'Взаимодействие', hint: 'Как мастер развивает идеи игроков.' },
  { key: 'story', title: 'Адаптивность мастера', hint: 'Реакция на неожиданные решения группы.' },
  { key: 'players', title: 'Адаптивность мастера', hint: 'Учёт темпа и комфорта игроков.' },
  { key: 'vibe', title: 'Атмосфера / вайб', hint: 'Главный множитель впечатления от игры.' },
]
const emptyScores: Scores = { prep: 0, improv: 0, story: 0, players: 0, vibe: 0 }
const date = (value: string) => new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium' }).format(new Date(value))
const average = (items: Rating[]) => items.length ? Math.round(items.reduce((sum, item) => sum + item.total, 0) / items.length) : null
const roll = () => Math.floor(Math.random() * 20) + 1
const roleTitle = (role: Role) => role === 'admin' ? 'Администратор' : role === 'master' ? 'Мастер' : 'Игрок'

export default function App() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [games, setGames] = useState<Game[]>([])
  const [ratings, setRatings] = useState<Rating[]>([])
  const [tab, setTab] = useState<'reviews' | 'masters' | 'master'>('masters')
  const [masterId, setMasterId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [collapsed, setCollapsed] = useState(false)
  const [d20, setD20] = useState<number | null>(null)
  const [toast, setToast] = useState('')
  const [reviewGame, setReviewGame] = useState<Game | null>(null)
  const notify = (text: string) => { setToast(text); window.setTimeout(() => setToast(''), 3000) }

  const loadData = async (id: string) => {
    const [me, people, gameRows, ratingRows] = await Promise.all([
      supabase.from('profiles').select('id,nickname,role,avatar_data,bio').eq('id', id).single(),
      supabase.from('profiles').select('id,nickname,role,avatar_data,bio').order('nickname'),
      supabase.from('games').select('*').order('created_at', { ascending: false }),
      supabase.from('ratings').select('*').order('created_at', { ascending: false }),
    ])
    if (me.error) throw me.error
    setProfile(me.data as Profile)
    setProfiles((people.data ?? []) as Profile[])
    setGames((gameRows.data ?? []) as Game[])
    setRatings((ratingRows.data ?? []) as Rating[])
  }
  useEffect(() => { void supabase.auth.getUser().then(async ({ data }) => { if (data.user) await loadData(data.user.id).catch(() => notify('Не удалось загрузить данные')); setLoading(false) }) }, [])
  const refresh = async () => { if (profile) await loadData(profile.id) }
  const openMaster = (id: string) => { setMasterId(id); setTab('master') }
  const rollD20 = () => { const value = roll(); setD20(value); window.setTimeout(() => setD20(null), 4200) }
  if (loading) return <div className="boot">Загружаем Quest Score…</div>
  if (!profile) return <NicknameGate onReady={async id => { await loadData(id); notify('Добро пожаловать') }} />
  const meIsMaster = profile.role !== 'user'
  const selectedMaster = profiles.find(item => item.id === masterId) ?? profile

  return <main className={`shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
    <aside className="side">
      <div className="brand"><div className="brand-icon"><Sparkles size={19}/></div><div><b>Quest Score</b><span>Рецензии на игры</span></div></div>
      <button className="curtain" aria-label="Свернуть меню" onClick={() => setCollapsed(value => !value)}>{collapsed ? <ChevronRight size={17}/> : <ChevronLeft size={17}/>}</button>
      <nav>
        <button className={tab === 'reviews' ? 'nav-active' : ''} onClick={() => setTab('reviews')}><Library size={19}/><span>Мои рецензии</span></button>
        <button className={tab === 'masters' ? 'nav-active' : ''} onClick={() => setTab('masters')}><Users size={19}/><span>Мастера</span><em>{profiles.filter(item => item.role !== 'user').length}</em></button>
        {meIsMaster && <button className={tab === 'master' && masterId === profile.id ? 'nav-active' : ''} onClick={() => openMaster(profile.id)}><Sparkles size={19}/><span>Моя страница</span></button>}
      </nav>
      <div className="side-tip"><Sparkles size={18}/><p><b>Хорошая игра —<br/>это приключение.</b><br/><span>Оставьте рецензию после партии.</span></p></div>
      <button className="account account-button" onClick={() => meIsMaster && openMaster(profile.id)}><Avatar profile={profile}/><div><b>{profile.nickname}</b><span>{roleTitle(profile.role)}</span></div></button>
    </aside>
    <section className="content">
      <header><div><p className="eyebrow">{tab === 'masters' ? 'ИГРОВЫЕ ПРОФИЛИ' : tab === 'reviews' ? 'ВАШИ ВПЕЧАТЛЕНИЯ' : 'СТРАНИЦА МАСТЕРА'}</p><h1>{tab === 'masters' ? 'Мастера' : tab === 'reviews' ? 'Мои рецензии' : selectedMaster.nickname}</h1></div><button className="header-mark dice-button" onClick={rollD20} aria-label="Бросить D20"><Dices size={18}/>{d20 !== null && <motion.span className="dice-result" initial={{ opacity: 0, scale: .6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>{d20}</motion.span>}</button></header>
      <AnimatePresence mode="wait">
        {tab === 'masters' && <motion.div key="masters" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><MastersPage profiles={profiles} ratings={ratings} games={games} user={profile} openMaster={openMaster} onGrant={async person => { const { error } = await supabase.from('profiles').update({ role: 'master' }).eq('id', person.id); if (error) return notify('Не удалось назначить мастера'); await refresh(); notify(`${person.nickname} теперь мастер`) }}/></motion.div>}
        {tab === 'reviews' && <motion.div key="reviews" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><MyReviews ratings={ratings.filter(item => item.author_id === profile.id)} games={games} profiles={profiles} openMaster={openMaster}/></motion.div>}
        {tab === 'master' && <motion.div key="master" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><MasterPage master={selectedMaster} viewer={profile} games={games.filter(item => item.created_by === selectedMaster.id)} ratings={ratings} profiles={profiles} refresh={refresh} notify={notify} review={setReviewGame}/></motion.div>}
      </AnimatePresence>
    </section>
    <AnimatePresence>{reviewGame && <ReviewDialog game={reviewGame} close={() => setReviewGame(null)} save={async scores => { const { error } = await supabase.from('ratings').insert({ game_id: reviewGame.id, author_id: profile.id, scores, total: getTotal(scores) }); if (error) { notify('Эта рецензия уже есть или не может быть сохранена'); return false } await refresh(); notify('Рецензия добавлена'); return true }}/>}</AnimatePresence>
    <AnimatePresence>{toast && <motion.div className="toast" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{toast}</motion.div>}</AnimatePresence>
  </main>
}

function NicknameGate({ onReady }: { onReady: (id: string) => Promise<void> }) {
  const [nickname, setNickname] = useState(''); const [error, setError] = useState(''); const [pending, setPending] = useState(false)
  const enter = async () => { const value = nickname.trim(); if (!/^[\p{L}\p{N}_-]{3,24}$/u.test(value)) return setError('Используйте от 3 до 24 букв, цифр, «_» или «-».'); setPending(true); const { data, error: authError } = await supabase.auth.signInAnonymously({ options: { data: { nickname: value } } }); if (authError || !data.user) setError('Ник уже занят или анонимный вход не включён.'); else { try { await onReady(data.user.id) } catch { setError('Не удалось создать профиль. Выполните SQL-скрипт.') } } setPending(false) }
  return <main className="gate"><section><div className="brand-icon"><Sparkles/></div><p className="eyebrow">ДОБРО ПОЖАЛОВАТЬ</p><h1>Quest Score</h1><p>Выберите уникальный ник — он появится на ваших рецензиях.</p><input autoFocus value={nickname} onChange={event => setNickname(event.target.value)} onKeyDown={event => event.key === 'Enter' && void enter()} placeholder="Ваш ник"/><small>{error || 'Ник нельзя будет изменить после регистрации.'}</small><button className="primary" disabled={pending} onClick={() => void enter()}>{pending ? 'Создаём…' : 'Войти'}</button></section></main>
}

function MastersPage({ profiles, ratings, games, user, openMaster, onGrant }: { profiles: Profile[]; ratings: Rating[]; games: Game[]; user: Profile; openMaster: (id: string) => void; onGrant: (person: Profile) => Promise<void> }) {
  const [query, setQuery] = useState(''); const masters = profiles.filter(item => item.role !== 'user' && item.nickname.toLowerCase().includes(query.toLowerCase()))
  return <div><label className="search masters-search"><Search size={18}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Найти мастера"/></label><div className="master-grid">{masters.map(item => <button className="master-card" key={item.id} onClick={() => openMaster(item.id)}><Avatar profile={item} large/><div><span>{roleTitle(item.role)}</span><h2>{item.nickname}</h2><p>{item.bio || 'Мастер ещё не добавил самопрезентацию.'}</p><small>{games.filter(game => game.created_by === item.id).length} игр · {ratings.filter(rating => games.some(game => game.id === rating.game_id && game.created_by === item.id)).length} рецензий</small></div></button>)}</div>{user.role === 'admin' && <section className="users-section"><div className="section-title"><h2><Shield size={17}/> Управление ролями</h2></div>{profiles.filter(item => item.role === 'user').map(item => <div className="user-row" key={item.id}><Avatar profile={item}/><b>{item.nickname}</b><span>Игрок</span><button className="primary" onClick={() => void onGrant(item)}>Сделать мастером</button></div>)}</section>}</div>
}

function MyReviews({ ratings, games, profiles, openMaster }: { ratings: Rating[]; games: Game[]; profiles: Profile[]; openMaster: (id: string) => void }) { return <div className="review-grid">{ratings.map(item => { const game = games.find(row => row.id === item.game_id); const master = profiles.find(row => row.id === game?.created_by); return game ? <button className="review-card" key={item.id} onClick={() => master && openMaster(master.id)}><span>{game.type === 'oneshot' ? 'Ваншот' : game.campaign_name}</span><h2>{game.title}</h2><p>Мастер: {master?.nickname}</p><strong>{item.total}</strong><small>{date(item.created_at)}</small></button> : null })}{!ratings.length && <p className="muted">Вы ещё не оставили ни одной рецензии.</p>}</div> }

function MasterPage({ master, viewer, games, ratings, profiles, refresh, notify, review }: { master: Profile; viewer: Profile; games: Game[]; ratings: Rating[]; profiles: Profile[]; refresh: () => Promise<void>; notify: (text: string) => void; review: (game: Game) => void }) {
  const own = master.id === viewer.id; const [section, setSection] = useState('oneshot'); const [adding, setAdding] = useState(false); const [campaignDialog, setCampaignDialog] = useState(false); const [editing, setEditing] = useState(false)
  const campaigns = [...new Set(games.filter(game => game.type === 'campaign').map(game => game.campaign_name).filter(Boolean) as string[])]
  useEffect(() => { if (section !== 'oneshot' && !campaigns.includes(section)) setSection('oneshot') }, [games])
  const shown = games.filter(game => section === 'oneshot' ? game.type === 'oneshot' : game.campaign_name === section)
  const groupRatings = (type: GameType) => ratings.filter(rating => games.some(game => game.id === rating.game_id && game.type === type))
  return <div><section className="master-hero"><Avatar profile={master} huge/><div className="master-scores"><ScoreRing label="Ваншоты" value={average(groupRatings('oneshot'))}/><ScoreRing label="Кампейны" value={average(groupRatings('campaign'))}/></div><div className="master-bio"><span>{roleTitle(master.role)}</span><p>{master.bio || (own ? 'Добавьте самопрезентацию, чтобы игроки узнали о вас больше.' : 'Мастер ещё не добавил самопрезентацию.')}</p>{own && <button onClick={() => setEditing(true)}>Редактировать профиль</button>}</div></section><section className="master-games"><div className="master-tabs"><button className={section === 'oneshot' ? 'active-filter' : ''} onClick={() => setSection('oneshot')}>Ваншоты</button>{campaigns.map(name => <button key={name} className={section === name ? 'active-filter' : ''} onClick={() => setSection(name)}>{name}</button>)}{own && <button className="campaign-create" onClick={() => setCampaignDialog(true)}><FolderPlus size={16}/>Создать кампанию</button>}</div>{own && <button className="primary add-game" onClick={() => setAdding(true)}><Plus size={17}/>Добавить игру</button>}<div className="game-grid">{shown.map(game => <MasterGameCard key={game.id} game={game} ratings={ratings.filter(item => item.game_id === game.id)} viewer={viewer} owner={master} profiles={profiles} review={review}/>)}</div>{!shown.length && <p className="muted">В этой вкладке пока нет игр.</p>}</section><AnimatePresence>{adding && <GameDialog section={section} close={() => setAdding(false)} onSave={async title => { const payload: { title: string; type: GameType; campaign_name: string | null; created_by: string } = section === 'oneshot' ? { title, type: 'oneshot', campaign_name: null, created_by: master.id } : { title, type: 'campaign', campaign_name: section, created_by: master.id }; const { error } = await supabase.from('games').insert(payload); if (error) return notify('Не удалось добавить игру'); await refresh(); setAdding(false); notify('Игра добавлена') }}/>}</AnimatePresence><AnimatePresence>{campaignDialog && <CampaignDialog close={() => setCampaignDialog(false)} create={name => { setSection(name); setCampaignDialog(false); notify('Кампания создана — теперь добавьте в неё игру') }}/>}</AnimatePresence><AnimatePresence>{editing && <ProfileDialog profile={master} close={() => setEditing(false)} save={async data => { const { error } = await supabase.from('profiles').update(data).eq('id', master.id); if (error) return notify('Не удалось обновить профиль'); await refresh(); setEditing(false); notify('Страница мастера обновлена') }}/>}</AnimatePresence></div>
}

function MasterGameCard({ game, ratings, viewer, owner, profiles, review }: { game: Game; ratings: Rating[]; viewer: Profile; owner: Profile; profiles: Profile[]; review: (game: Game) => void }) { const ownReview = ratings.find(item => item.author_id === viewer.id); return <article className="game-card detail-game"><div className="game-average">{average(ratings) ?? '—'}<small>средняя</small></div><div><span>{game.type === 'oneshot' ? 'ВАНШОТ' : game.campaign_name?.toUpperCase()}</span><h3>{game.title}</h3><p>{ratings.length} рецензий</p></div><div className="game-reviews">{ratings.map(item => <div key={item.id}><b>{profiles.find(profile => profile.id === item.author_id)?.nickname}</b><span>{item.total}</span></div>)}{!ratings.length && <small>Рецензий пока нет</small>}{viewer.id !== owner.id && !ownReview && <button className="primary" onClick={() => review(game)}>Оставить рецензию</button>}{ownReview && <small>Ваша оценка: {ownReview.total}</small>}</div></article> }

function ReviewDialog({ game, close, save }: { game: Game; close: () => void; save: (scores: Scores) => Promise<boolean> }) { const [scores, setScores] = useState(emptyScores); const [saving, setSaving] = useState(false); const complete = Object.values(scores).every(value => value > 0); const total = complete ? getTotal(scores) : null; const submit = async () => { if (!complete) return; setSaving(true); if (await save(scores)) close(); setSaving(false) }; return <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><section className="dialog review-dialog"><button className="close" onClick={close}><X/></button><p className="eyebrow">НОВАЯ РЕЦЕНЗИЯ</p><h2>{game.title}</h2><p>Нажмите на кубик у каждого критерия — он бросит D20.</p>{criteria.map(item => <div className={`dice-criterion ${item.key === 'vibe' ? 'vibe-dice' : ''}`} key={item.key}><div><b>{item.title}</b><small>{item.hint}</small></div><button aria-label={`Бросить кубик: ${item.title}`} onClick={() => setScores({ ...scores, [item.key]: roll() })}><Dices size={21}/><strong>{scores[item.key] || 'D20'}</strong></button></div>)}<div className="review-total"><span>Итог</span><strong>{total ?? '—'}</strong></div><button className="primary" disabled={!complete || saving} onClick={() => void submit()}>{saving ? 'Сохраняем…' : 'Подтвердить'}</button></section></motion.div> }

function GameDialog({ section, close, onSave }: { section: string; close: () => void; onSave: (title: string) => Promise<void> }) { const [title, setTitle] = useState(''); return <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><section className="dialog"><button className="close" onClick={close}><X/></button><h2>Добавить игру</h2><p>Вкладка: {section === 'oneshot' ? 'Ваншоты' : section}</p><input autoFocus value={title} onChange={event => setTitle(event.target.value)} onKeyDown={event => event.key === 'Enter' && title.trim() && void onSave(title.trim())} placeholder="Название игры"/><div><button onClick={close}>Отмена</button><button className="primary" disabled={!title.trim()} onClick={() => void onSave(title.trim())}>Добавить</button></div></section></motion.div> }

function CampaignDialog({ close, create }: { close: () => void; create: (name: string) => void }) { const [name, setName] = useState(''); return <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><section className="dialog"><button className="close" onClick={close}><X/></button><h2>Создать кампанию</h2><input autoFocus value={name} onChange={event => setName(event.target.value)} placeholder="Название кампании"/><div><button onClick={close}>Отмена</button><button className="primary" disabled={!name.trim()} onClick={() => create(name.trim())}>Создать</button></div></section></motion.div> }

function ProfileDialog({ profile, close, save }: { profile: Profile; close: () => void; save: (data: Pick<Profile, 'avatar_data' | 'bio'>) => Promise<void> }) { const [avatar, setAvatar] = useState(profile.avatar_data); const [bio, setBio] = useState(profile.bio); const upload = (event: ChangeEvent<HTMLInputElement>) => { const file = event.target.files?.[0]; if (!file) return; if (!file.type.startsWith('image/') || file.size > 1_000_000) return; const reader = new FileReader(); reader.onload = () => setAvatar(String(reader.result)); reader.readAsDataURL(file) }; return <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><section className="dialog profile-dialog"><button className="close" onClick={close}><X/></button><h2>Моя страница мастера</h2><label>Аватар<input type="file" accept="image/*" onChange={upload}/></label><label>Самопрезентация<textarea value={bio} maxLength={500} onChange={event => setBio(event.target.value)} placeholder="Расскажите игрокам о своём стиле ведения…"/></label><div><button onClick={close}>Отмена</button><button className="primary" onClick={() => void save({ avatar_data: avatar, bio })}>Сохранить</button></div></section></motion.div> }

function Avatar({ profile, large = false, huge = false }: { profile: Profile; large?: boolean; huge?: boolean }) { return <div className={`avatar ${large ? 'avatar-large' : ''} ${huge ? 'avatar-huge' : ''}`}>{profile.avatar_data ? <img src={profile.avatar_data} alt={`Аватар ${profile.nickname}`}/> : profile.nickname[0]?.toUpperCase()}</div> }
function ScoreRing({ label, value }: { label: string; value: number | null }) { return <div className="score-ring"><strong>{value ?? '—'}</strong><span>{label}</span></div> }
