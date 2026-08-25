import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Dices, FolderPlus, KeyRound, Library, LockKeyhole, Mail, Plus, Search, Shield, Sparkles, Users, X } from 'lucide-react'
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
const emptyScores: Scores = { prep: 5, improv: 5, story: 5, players: 5, vibe: 5 }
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
  const [authReady, setAuthReady] = useState(false)
  const [mfaRequired, setMfaRequired] = useState(false)
  const [securityOpen, setSecurityOpen] = useState(false)
  const [anonymousUser, setAnonymousUser] = useState(false)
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
  const prepareSession = async (userId: string, isAnonymous = false) => {
    setAnonymousUser(isAnonymous)
    const { data: assurance } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    if (assurance?.currentLevel === 'aal1' && assurance.nextLevel === 'aal2') { setMfaRequired(true); setLoading(false); return }
    await loadData(userId)
    setAuthReady(true); setLoading(false)
  }
  useEffect(() => { void supabase.auth.getUser().then(async ({ data }) => { if (data.user) await prepareSession(data.user.id, Boolean(data.user.is_anonymous)).catch(() => notify('Не удалось загрузить данные')); else setLoading(false) }) }, [])
  const refresh = async () => { if (profile) await loadData(profile.id) }
  const openMaster = (id: string) => { setMasterId(id); setTab('master') }
  const rollD20 = () => { const value = roll(); setD20(value); window.setTimeout(() => setD20(null), 4200) }
  if (loading) return <div className="boot">Загружаем Quest Score…</div>
  if (mfaRequired) return <MfaChallenge onVerified={async () => { const { data } = await supabase.auth.getUser(); if (data.user) { await loadData(data.user.id); setMfaRequired(false); setAuthReady(true) } }}/>
  if (!profile || !authReady) return <AuthGate onReady={async () => { const { data } = await supabase.auth.getUser(); if (data.user) await prepareSession(data.user.id, Boolean(data.user.is_anonymous)) }} />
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
      <button className="account account-button" onClick={() => setSecurityOpen(true)}><Avatar profile={profile}/><div><b>{profile.nickname}</b><span>{roleTitle(profile.role)}</span></div></button>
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
    <AnimatePresence>{securityOpen && <SecurityDialog anonymous={anonymousUser} close={() => setSecurityOpen(false)} onSecurityChanged={async () => { await refresh(); setSecurityOpen(false); notify('Настройки безопасности обновлены') }}/>}</AnimatePresence>
    <AnimatePresence>{toast && <motion.div className="toast" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{toast}</motion.div>}</AnimatePresence>
  </main>
}

function AuthGate({ onReady }: { onReady: () => Promise<void> }) {
  const [mode, setMode] = useState<'login' | 'signup'>('login'); const [nickname, setNickname] = useState(''); const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [error, setError] = useState(''); const [pending, setPending] = useState(false)
  const submit = async () => {
    setError(''); if (!email.includes('@') || password.length < 8) return setError('Введите почту и пароль не короче 8 символов.')
    if (mode === 'signup' && !/^[\p{L}\p{N}_-]{3,24}$/u.test(nickname.trim())) return setError('Ник: от 3 до 24 букв, цифр, «_» или «-».')
    setPending(true)
    const result = mode === 'login'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { data: { nickname: nickname.trim() } } })
    if (result.error) setError(mode === 'signup' ? 'Не удалось создать аккаунт: ник или почта уже используются.' : 'Неверная почта или пароль.')
    else if (result.data.session) await onReady()
    else setError('Проверьте почту и подтвердите регистрацию, затем войдите.')
    setPending(false)
  }
  return <main className="gate"><section><div className="brand-icon"><LockKeyhole/></div><p className="eyebrow">ЗАЩИЩЁННЫЙ ВХОД</p><h1>Quest Score</h1><p>{mode === 'login' ? 'Войдите в свою учётную запись.' : 'Создайте учётную запись с уникальным ником.'}</p><div className="auth-tabs"><button className={mode === 'login' ? 'active-filter' : ''} onClick={() => setMode('login')}>Вход</button><button className={mode === 'signup' ? 'active-filter' : ''} onClick={() => setMode('signup')}>Регистрация</button></div>{mode === 'signup' && <input value={nickname} onChange={event => setNickname(event.target.value)} placeholder="Уникальный ник"/>}<label className="input-icon"><Mail size={16}/><input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="Электронная почта"/></label><label className="input-icon"><KeyRound size={16}/><input type="password" value={password} onChange={event => setPassword(event.target.value)} onKeyDown={event => event.key === 'Enter' && void submit()} placeholder="Пароль (минимум 8 символов)"/></label><small>{error || (mode === 'signup' ? 'После регистрации настройте двухфакторную аутентификацию.' : 'Используйте почту и пароль, с которыми регистрировались.')}</small><button className="primary" disabled={pending} onClick={() => void submit()}>{pending ? 'Подождите…' : mode === 'login' ? 'Войти' : 'Создать аккаунт'}</button></section></main>
}

function MfaChallenge({ onVerified }: { onVerified: () => Promise<void> }) {
  const [code, setCode] = useState(''); const [error, setError] = useState(''); const [pending, setPending] = useState(false)
  const verify = async () => { setPending(true); setError(''); const factors = await supabase.auth.mfa.listFactors(); const factor = factors.data?.totp[0]; if (!factor) { setError('Фактор 2FA не найден.'); setPending(false); return } const result = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: code.trim() }); if (result.error) setError('Неверный или просроченный код.'); else await onVerified(); setPending(false) }
  return <main className="gate"><section><div className="brand-icon"><Shield/></div><p className="eyebrow">ВТОРОЙ ФАКТОР</p><h1>Подтвердите вход</h1><p>Введите шестизначный код из приложения-аутентификатора.</p><input inputMode="numeric" maxLength={6} value={code} onChange={event => setCode(event.target.value.replace(/\D/g, ''))} onKeyDown={event => event.key === 'Enter' && void verify()} placeholder="000000"/><small>{error || 'Код обновляется примерно каждые 30 секунд.'}</small><button className="primary" disabled={code.length !== 6 || pending} onClick={() => void verify()}>Подтвердить</button></section></main>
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
  return <div><section className="master-hero"><Avatar profile={master} huge/><div className="master-scores"><ScoreRing label="Ваншоты" value={average(groupRatings('oneshot'))}/><ScoreRing label="Кампейны" value={average(groupRatings('campaign'))}/></div><div className="master-bio"><span>{roleTitle(master.role)}</span><p>{master.bio || (own ? 'Добавьте самопрезентацию, чтобы игроки узнали о вас больше.' : 'Мастер ещё не добавил самопрезентацию.')}</p>{own && <button onClick={() => setEditing(true)}>Редактировать профиль</button>}</div></section><section className="master-games"><div className="master-tabs"><button className={section === 'oneshot' ? 'active-filter' : ''} onClick={() => setSection('oneshot')}>Ваншоты</button>{own && <button className="campaign-create" onClick={() => setCampaignDialog(true)}><FolderPlus size={16}/>Создать кампанию</button>}{campaigns.map(name => <button key={name} className={section === name ? 'active-filter' : ''} onClick={() => setSection(name)}>{name}</button>)}</div>{own && <button className="primary add-game" onClick={() => setAdding(true)}><Plus size={17}/>Добавить игру</button>}<div className="game-grid">{shown.map(game => <MasterGameCard key={game.id} game={game} ratings={ratings.filter(item => item.game_id === game.id)} viewer={viewer} owner={master} profiles={profiles} review={review}/>)}</div>{!shown.length && <p className="muted">В этой вкладке пока нет игр.</p>}</section><AnimatePresence>{adding && <GameDialog campaigns={campaigns} initialSection={section} close={() => setAdding(false)} onSave={async (title, type, campaignName) => { const payload: { title: string; type: GameType; campaign_name: string | null; created_by: string } = { title, type, campaign_name: campaignName, created_by: master.id }; const { error } = await supabase.from('games').insert(payload); if (error) return notify('Не удалось добавить игру'); await refresh(); setAdding(false); setSection(type === 'oneshot' ? 'oneshot' : campaignName ?? 'oneshot'); notify('Игра добавлена') }}/>}</AnimatePresence><AnimatePresence>{campaignDialog && <CampaignDialog close={() => setCampaignDialog(false)} create={name => { setSection(name); setCampaignDialog(false); notify('Кампания создана — теперь добавьте в неё игру') }}/>}</AnimatePresence><AnimatePresence>{editing && <ProfileDialog profile={master} close={() => setEditing(false)} save={async data => { const { error } = await supabase.from('profiles').update(data).eq('id', master.id); if (error) return notify('Не удалось обновить профиль'); await refresh(); setEditing(false); notify('Страница мастера обновлена') }}/>}</AnimatePresence></div>
}

function MasterGameCard({ game, ratings, viewer, owner, profiles, review }: { game: Game; ratings: Rating[]; viewer: Profile; owner: Profile; profiles: Profile[]; review: (game: Game) => void }) { const ownReview = ratings.find(item => item.author_id === viewer.id); return <article className="game-card detail-game"><div className="game-average">{average(ratings) ?? '—'}<small>средняя</small></div><div><span>{game.type === 'oneshot' ? 'ВАНШОТ' : game.campaign_name?.toUpperCase()}</span><h3>{game.title}</h3><p>{ratings.length} рецензий</p></div><div className="game-reviews">{ratings.map(item => <div key={item.id}><b>{profiles.find(profile => profile.id === item.author_id)?.nickname}</b><span>{item.total}</span></div>)}{!ratings.length && <small>Рецензий пока нет</small>}{viewer.id !== owner.id && !ownReview && <button className="primary" onClick={() => review(game)}>Оставить рецензию</button>}{ownReview && <small>Ваша оценка: {ownReview.total}</small>}</div></article> }

function ReviewDialog({ game, close, save }: { game: Game; close: () => void; save: (scores: Scores) => Promise<boolean> }) { const [scores, setScores] = useState(emptyScores); const [saving, setSaving] = useState(false); const total = getTotal(scores); const submit = async () => { setSaving(true); if (await save(scores)) close(); setSaving(false) }; return <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><section className="dialog review-dialog"><button className="close" onClick={close}><X/></button><p className="eyebrow">НОВАЯ РЕЦЕНЗИЯ</p><h2>{game.title}</h2><p>Оцените каждый критерий от 1 до 10. Кубик D20 заменяет стандартную точку ползунка.</p>{criteria.map(item => <div className={`slider-criterion ${item.key === 'vibe' ? 'vibe-dice' : ''}`} key={item.key}><div><b>{item.title}</b><small>{item.hint}</small></div><input aria-label={item.title} type="range" min="1" max="10" value={scores[item.key]} style={{ '--value': `${((scores[item.key] - 1) / 9) * 100}%` } as React.CSSProperties} onChange={event => setScores({ ...scores, [item.key]: Number(event.target.value) })}/><strong>{scores[item.key]}</strong></div>)}<div className="review-total"><span>Итог</span><strong>{total}</strong></div><button className="primary" disabled={saving} onClick={() => void submit()}>{saving ? 'Сохраняем…' : 'Подтвердить'}</button></section></motion.div> }

function GameDialog({ campaigns, initialSection, close, onSave }: { campaigns: string[]; initialSection: string; close: () => void; onSave: (title: string, type: GameType, campaignName: string | null) => Promise<void> }) { const [title, setTitle] = useState(''); const [type, setType] = useState<GameType>(initialSection === 'oneshot' ? 'oneshot' : 'campaign'); const [campaign, setCampaign] = useState(initialSection === 'oneshot' ? '' : initialSection); const valid = title.trim() && (type === 'oneshot' || campaign); return <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><section className="dialog"><button className="close" onClick={close}><X/></button><h2>Добавить игру</h2><label>Тип игры<div className="switch"><button className={type === 'oneshot' ? 'picked' : ''} onClick={() => setType('oneshot')}>Ваншот</button><button className={type === 'campaign' ? 'picked' : ''} onClick={() => setType('campaign')}>Игра кампейна</button></div></label>{type === 'campaign' && <label>Кампания<select value={campaign} onChange={event => setCampaign(event.target.value)}><option value="">Выберите кампанию</option>{campaigns.map(name => <option key={name} value={name}>{name}</option>)}</select>{!campaigns.length && <small>Сначала создайте кампанию.</small>}</label>}<label>Название игры<input autoFocus value={title} onChange={event => setTitle(event.target.value)} placeholder="Название игры"/></label><div><button onClick={close}>Отмена</button><button className="primary" disabled={!valid} onClick={() => valid && void onSave(title.trim(), type, type === 'campaign' ? campaign : null)}>Добавить</button></div></section></motion.div> }

function CampaignDialog({ close, create }: { close: () => void; create: (name: string) => void }) { const [name, setName] = useState(''); return <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><section className="dialog"><button className="close" onClick={close}><X/></button><h2>Создать кампанию</h2><input autoFocus value={name} onChange={event => setName(event.target.value)} placeholder="Название кампании"/><div><button onClick={close}>Отмена</button><button className="primary" disabled={!name.trim()} onClick={() => create(name.trim())}>Создать</button></div></section></motion.div> }

function ProfileDialog({ profile, close, save }: { profile: Profile; close: () => void; save: (data: Pick<Profile, 'avatar_data' | 'bio'>) => Promise<void> }) { const [avatar, setAvatar] = useState(profile.avatar_data); const [bio, setBio] = useState(profile.bio); const [error, setError] = useState(''); const upload = (event: ChangeEvent<HTMLInputElement>) => { const file = event.target.files?.[0]; if (!file) return; if (!file.type.startsWith('image/') || file.size > 5_000_000) { setError('Выберите изображение до 5 МБ.'); return } const reader = new FileReader(); reader.onload = () => { const image = new Image(); image.onload = () => { const size = 256; const crop = Math.min(image.width, image.height); const sourceX = (image.width - crop) / 2; const sourceY = (image.height - crop) / 2; const canvas = document.createElement('canvas'); canvas.width = size; canvas.height = size; canvas.getContext('2d')?.drawImage(image, sourceX, sourceY, crop, crop, 0, 0, size, size); setAvatar(canvas.toDataURL('image/jpeg', .88)); setError('') }; image.src = String(reader.result) }; reader.readAsDataURL(file) }; return <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><section className="dialog profile-dialog"><button className="close" onClick={close}><X/></button><h2>Моя страница мастера</h2><label>Аватар 256 × 256 px<input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload}/></label><small>{error || 'Изображение автоматически обрежется по центру до квадрата 256 × 256.'}</small><label>Самопрезентация<textarea value={bio} maxLength={500} onChange={event => setBio(event.target.value)} placeholder="Расскажите игрокам о своём стиле ведения…"/></label><div><button onClick={close}>Отмена</button><button className="primary" onClick={() => void save({ avatar_data: avatar, bio })}>Сохранить</button></div></section></motion.div> }

function SecurityDialog({ anonymous, close, onSecurityChanged }: { anonymous: boolean; close: () => void; onSecurityChanged: () => Promise<void> }) {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [factorId, setFactorId] = useState(''); const [qr, setQr] = useState(''); const [code, setCode] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false)
  const upgrade = async () => { setBusy(true); const { error: updateError } = await supabase.auth.updateUser({ email, password }); setBusy(false); setError(updateError ? updateError.message : 'Проверьте почту: Supabase отправил письмо для подтверждения.') }
  const enroll = async () => { setBusy(true); setError(''); const { data, error: enrollError } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Quest Score' }); setBusy(false); if (enrollError || !data) { setError(enrollError?.message ?? 'Не удалось начать настройку 2FA.'); return } setFactorId(data.id); setQr(data.totp.qr_code) }
  const verify = async () => { setBusy(true); const result = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.trim() }); setBusy(false); if (result.error) setError('Неверный код.'); else await onSecurityChanged() }
  return <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><section className="dialog security-dialog"><button className="close" onClick={close}><X/></button><p className="eyebrow">БЕЗОПАСНОСТЬ</p><h2>Учётная запись</h2>{anonymous ? <div><p>Этот старый профиль создан анонимно. Добавьте почту и пароль, чтобы сохранить доступ к нему на других устройствах.</p><input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="Электронная почта"/><input type="password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Новый пароль (от 8 символов)"/><button className="primary" disabled={busy || !email.includes('@') || password.length < 8} onClick={() => void upgrade()}>Защитить аккаунт</button></div> : !qr ? <div><p>Подключите приложение-аутентификатор для двухфакторной защиты.</p><button className="primary" disabled={busy} onClick={() => void enroll()}><Shield size={17}/>Включить 2FA</button></div> : <div className="mfa-enroll"><p>Отсканируйте QR-код в Google Authenticator, Microsoft Authenticator, 1Password или другом приложении.</p><img src={qr} alt="QR-код для двухфакторной аутентификации"/><input inputMode="numeric" maxLength={6} value={code} onChange={event => setCode(event.target.value.replace(/\D/g, ''))} placeholder="Код из приложения"/><button className="primary" disabled={busy || code.length !== 6} onClick={() => void verify()}>Подтвердить 2FA</button></div>}<small>{error}</small></section></motion.div> }

function Avatar({ profile, large = false, huge = false }: { profile: Profile; large?: boolean; huge?: boolean }) { return <div className={`avatar ${large ? 'avatar-large' : ''} ${huge ? 'avatar-huge' : ''}`}>{profile.avatar_data ? <img src={profile.avatar_data} alt={`Аватар ${profile.nickname}`}/> : profile.nickname[0]?.toUpperCase()}</div> }
function ScoreRing({ label, value }: { label: string; value: number | null }) { return <div className="score-ring"><strong>{value ?? '—'}</strong><span>{label}</span></div> }
