import { AnimatePresence, motion } from 'framer-motion'
import { Archive, ChevronLeft, Download, Edit3, FileUp, FolderPlus, Library, Plus, Search, Sparkles, Trash2, X } from 'lucide-react'
import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react'
import type { Entry, EntryType, Folder, Scores, Store } from './types'
import { getTotal } from './utils/scoreCalculator'
import { loadStore, saveStore } from './utils/localStorage'
import { hasRemoteStorage, loadRemoteStore, saveRemoteStore } from './utils/remoteStorage'

const labels: { key: keyof Scores; title: string; hint: string }[] = [
  { key: 'prep', title: 'Соответствие жанру', hint: 'Насколько игра передаёт заявленный жанр и его настроение.' },
  { key: 'improv', title: 'Взаимодействие', hint: 'Насколько живо ведущий взаимодействует с игроками и их идеями.' },
  { key: 'story', title: 'Адаптивность мастера', hint: 'Умение перестраивать сюжет под неожиданные решения группы.' },
  { key: 'players', title: 'Адаптивность мастера', hint: 'Умение учитывать темп, интересы и комфорт игроков.' },
  { key: 'vibe', title: 'Атмосфера / вайб', hint: 'Общее настроение, эмоции и магия вечера — ключевой множитель результата.' },
]
const initialScores: Scores = { prep: 7, improv: 7, story: 7, players: 7, vibe: 7 }
const uid = () => crypto.randomUUID()
const fmtDate = (date: string) => new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium' }).format(new Date(date))

export default function App() {
  const [store, setStore] = useState<Store>(loadStore)
  const [tab, setTab] = useState<'evaluation' | 'library'>('evaluation')
  const [toast, setToast] = useState('')
  const [dialog, setDialog] = useState<{ kind: 'folder' | 'rename' | 'delete'; target?: string } | null>(null)
  const [selected, setSelected] = useState<Entry | null>(null)
  const commit = (next: Store) => { setStore(next); saveStore(next); void saveRemoteStore(next).catch(() => notice('Сохранено локально: общая база недоступна')) }
  const notice = (text: string) => { setToast(text); window.setTimeout(() => setToast(''), 2800) }
  useEffect(() => {
    if (!hasRemoteStorage) return
    void loadRemoteStore().then(remote => {
      if (remote) { setStore(remote); saveStore(remote) }
    }).catch(() => notice('Не удалось загрузить общую библиотеку'))
  }, [])
  const deleteTarget = () => {
    if (!dialog?.target) return
    if (dialog.kind === 'delete') {
      const folder = store.folders.find(f => f.id === dialog.target)
      if (folder) commit({ folders: store.folders.filter(f => f.id !== folder.id), entries: store.entries.filter(e => e.folderId !== folder.id) })
      else commit({ ...store, entries: store.entries.filter(e => e.id !== dialog.target) })
      notice('Удалено из библиотеки')
    }
    setDialog(null)
  }
  return <main className="shell">
    <aside className="side">
      <div className="brand"><div className="brand-icon"><Sparkles size={19}/></div><div><b>Quest Score</b><span>DnD оценка мастеров</span></div></div>
      <nav>
        <button className={tab === 'evaluation' ? 'nav-active' : ''} onClick={() => setTab('evaluation')}><Plus size={19}/>Оценка</button>
        <button className={tab === 'library' ? 'nav-active' : ''} onClick={() => setTab('library')}><Library size={19}/>Библиотека <em>{store.entries.length}</em></button>
      </nav>
      <div className="side-tip"><Sparkles size={18}/><p><b>Хорошая игра —<br/>это приключение.</b><br/><span>Зафиксируйте впечатления сразу после сессии.</span></p></div>
      <div className="side-footer">Ваш личный журнал<br/><span>Данные хранятся на устройстве</span></div>
    </aside>
    <section className="content">
      <header><div><p className="eyebrow">{tab === 'evaluation' ? 'Новая запись' : 'ВАША КОЛЛЕКЦИЯ'}</p><h1>{tab === 'evaluation' ? 'Оцените приключение' : 'Библиотека сессий'}</h1></div><div className="header-mark">D20</div></header>
      <AnimatePresence mode="wait">
        {tab === 'evaluation' ? <motion.div key="eval" initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-8}}><Evaluation folders={store.folders} onSave={entry => { commit({ ...store, entries: [entry, ...store.entries] }); notice('Оценка сохранена в библиотеку'); setTab('library') }} /></motion.div> :
          <motion.div key="lib" initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-8}}><LibraryPage store={store} setStore={commit} notice={notice} onFolder={() => setDialog({kind:'folder'})} onRename={id => setDialog({kind:'rename', target:id})} onDelete={id => setDialog({kind:'delete', target:id})} onOpen={setSelected}/></motion.div>}
      </AnimatePresence>
    </section>
    <AnimatePresence>{selected && <Details entry={selected} onClose={() => setSelected(null)} onDelete={() => { setDialog({kind:'delete', target:selected.id}); setSelected(null) }}/>}</AnimatePresence>
    <AnimatePresence>{dialog && <Dialog dialog={dialog} store={store} commit={commit} close={() => setDialog(null)} remove={deleteTarget} notice={notice}/>}</AnimatePresence>
    <AnimatePresence>{toast && <motion.div className="toast" initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} exit={{opacity:0,y:12}}>{toast}</motion.div>}</AnimatePresence>
  </main>
}

function Evaluation({ folders, onSave }: { folders: Folder[]; onSave: (entry: Entry) => void }) {
  const [master, setMaster] = useState(''), [type, setType] = useState<EntryType>('campaign'), [title, setTitle] = useState(''), [folderId, setFolder] = useState(''), [scores, setScores] = useState(initialScores)
  const total = getTotal(scores)
  const valid = master.trim() && title.trim() && (type === 'oneshot' || folderId)
  return <div className="evaluation-grid"><div className="form-area">
    <section className="panel intro"><span className="step">01</span><div><h2>Детали сессии</h2><p>Добавьте контекст, чтобы запись легко найти позже.</p></div>
      <label>Имя мастера<input value={master} onChange={e=>setMaster(e.target.value)} placeholder="Например, Александр"/></label>
      <label>Формат<div className="switch"><button className={type==='campaign'?'picked':''} onClick={()=>setType('campaign')}>Кампейн</button><button className={type==='oneshot'?'picked':''} onClick={()=>setType('oneshot')}>Ваншот</button></div></label>
      <label>Название {type === 'campaign' ? 'кампейна' : 'ваншота'}<input value={title} onChange={e=>setTitle(e.target.value)} placeholder={type==='campaign'?'Проклятие Страда':'Башня Безумца'}/></label>
      {type === 'campaign' && <label>Папка в библиотеке{folders.length ? <select value={folderId} onChange={e=>setFolder(e.target.value)}><option value="">Выберите папку</option>{folders.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select> : <div className="empty-select">Сначала создайте папку в библиотеке.</div>}</label>}
    </section>
    <section className="panel scores"><span className="step">02</span><div><h2>Впечатления от игры</h2><p>Оцените каждый аспект по десятибалльной шкале.</p></div>
      {labels.map((item, index) => <div className={`score ${item.key === 'vibe' ? 'vibe-score' : ''}`} key={item.key}><div><b>{item.title}</b><small>{item.hint}</small></div><input aria-label={item.title} type="range" min="1" max="10" value={scores[item.key]} style={{'--value': `${((scores[item.key]-1)/9)*100}%`} as React.CSSProperties} onChange={e=>setScores({...scores,[item.key]:Number(e.target.value)})}/><strong>{scores[item.key]}</strong>{item.key === 'vibe' && <span className="multiplier">Множитель итоговой оценки</span>}{index===3 && <div className="divider"/>}</div>)}
    </section>
  </div><aside className="result-card"><div className="result-top"><span>Итоговая оценка</span><span className="pulse"/></div><div className="total">{total}</div><p>Баллы кампейна с учётом<br/>атмосферы за игровым столом.</p><div className="formula"><span>Основные оценки × 1.4</span><b>{Math.round((scores.prep+scores.improv+scores.story+scores.players)*1.4)}</b><span>Коэффициент атмосферы</span><b>× {scores.vibe}</b></div><button className="save" disabled={!valid} onClick={()=>onSave({id:uid(),createdAt:new Date().toISOString(),master:master.trim(),type,title:title.trim(),folderId:type==='campaign'?folderId:undefined,scores,total})}><Archive size={18}/>Сохранить оценку</button></aside></div>
}

function LibraryPage({store,setStore,notice,onFolder,onRename,onDelete,onOpen}:{store:Store;setStore:(s:Store)=>void;notice:(s:string)=>void;onFolder:()=>void;onRename:(id:string)=>void;onDelete:(id:string)=>void;onOpen:(e:Entry)=>void}) {
 const [query,setQuery]=useState(''),[filter,setFilter]=useState<'all'|EntryType>('all'),[sort,setSort]=useState<'date'|'score'>('date'); const input=useRef<HTMLInputElement>(null)
 const entries=useMemo(()=>store.entries.filter(e=>(filter==='all'||e.type===filter)&&(`${e.title} ${e.master}`).toLowerCase().includes(query.toLowerCase())).sort((a,b)=>sort==='date'?b.createdAt.localeCompare(a.createdAt):b.total-a.total),[store.entries,filter,query,sort])
 const exportData=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(store,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='quest-score-library.json';a.click();URL.revokeObjectURL(url);notice('Библиотека экспортирована')}
 const importData=(e:ChangeEvent<HTMLInputElement>)=>{const file=e.target.files?.[0];if(!file)return;const reader=new FileReader();reader.onload=()=>{try{const data=JSON.parse(String(reader.result));if(!Array.isArray(data.folders)||!Array.isArray(data.entries))throw Error();setStore(data);notice('Библиотека импортирована')}catch{notice('Не удалось прочитать JSON')}};reader.readAsText(file);e.target.value=''}
 return <div><div className="library-tools"><button className="primary" onClick={onFolder}><FolderPlus size={18}/>Создать папку</button><label className="search"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Поиск по библиотеке"/></label><select value={sort} onChange={e=>setSort(e.target.value as 'date' | 'score')}><option value="date">Сначала новые</option><option value="score">По оценке</option></select><button className="icon-button" onClick={exportData} title="Экспорт"><Download size={18}/></button><button className="icon-button" onClick={()=>input.current?.click()} title="Импорт"><FileUp size={18}/></button><input ref={input} type="file" accept="application/json" hidden onChange={importData}/></div><div className="filters"><button className={filter==='all'?'active-filter':''} onClick={()=>setFilter('all')}>Все</button><button className={filter==='campaign'?'active-filter':''} onClick={()=>setFilter('campaign')}>Кампейны</button><button className={filter==='oneshot'?'active-filter':''} onClick={()=>setFilter('oneshot')}>Ваншоты</button></div>
 <section className="folder-section"><div className="section-title"><h2>Папки кампейнов</h2><span>{store.folders.length}</span></div>{store.folders.length ? <div className="folder-grid">{store.folders.map(f=><div className="folder-card" key={f.id}><div className="folder-icon"><Library size={22}/></div><div><b>{f.name}</b><span>{store.entries.filter(e=>e.folderId===f.id).length} записей</span></div><button onClick={()=>onRename(f.id)}><Edit3 size={15}/></button><button onClick={()=>onDelete(f.id)}><Trash2 size={15}/></button></div>)}</div>:<p className="muted">Пока нет папок. Создайте первую для своих кампейнов.</p>}</section>
 <section className="folder-section"><div className="section-title"><h2>{filter==='oneshot'?'Ваншоты':'Записи'}</h2><span>{entries.length}</span></div><div className="entries">{entries.map(e=><EntryCard key={e.id} entry={e} folder={store.folders.find(f=>f.id===e.folderId)} onOpen={onOpen} onDelete={onDelete}/>)}</div>{!entries.length&&<p className="muted">Записей по этому фильтру пока нет.</p>}</section></div>
}
function EntryCard({entry,folder,onOpen,onDelete}:{entry:Entry;folder?:Folder;onOpen:(e:Entry)=>void;onDelete:(id:string)=>void}){return <motion.article className="entry-card" whileHover={{y:-4}} onClick={()=>onOpen(entry)}><div className="card-head"><span>{entry.type==='campaign'?'Кампейн':'Ваншот'}</span><button onClick={e=>{e.stopPropagation();onDelete(entry.id)}}><Trash2 size={16}/></button></div><h3>{entry.title}</h3><p>Мастер: <b>{entry.master}</b></p><footer><span>{folder?.name||'Ваншоты'} · {fmtDate(entry.createdAt)}</span><strong>{entry.total}</strong></footer></motion.article>}
function Details({entry,onClose,onDelete}:{entry:Entry;onClose:()=>void;onDelete:()=>void}){return <motion.div className="modal-backdrop" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onClick={onClose}><motion.section className="details" initial={{scale:.96,y:12}} animate={{scale:1,y:0}} exit={{scale:.96,y:12}} onClick={e=>e.stopPropagation()}><button className="close" onClick={onClose}><X/></button><p className="eyebrow">{entry.type==='campaign'?'КАМПЕЙН':'ВАНШОТ'} · {fmtDate(entry.createdAt)}</p><h2>{entry.title}</h2><div className="detail-meta"><div><span>Мастер</span><b>{entry.master}</b></div><div><span>Итог</span><strong>{entry.total}</strong></div></div><table><tbody>{labels.map(l=><tr key={l.key}><td>{l.title}</td><td>{entry.scores[l.key]} / 10</td></tr>)}</tbody></table><button className="danger" onClick={onDelete}><Trash2 size={17}/>Удалить запись</button></motion.section></motion.div>}
function Dialog({dialog,store,commit,close,remove,notice}:{dialog:{kind:'folder'|'rename'|'delete';target?:string};store:Store;commit:(s:Store)=>void;close:()=>void;remove:()=>void;notice:(s:string)=>void}){const old=store.folders.find(f=>f.id===dialog.target);const [value,setValue]=useState(old?.name||'');const submit=()=>{if(!value.trim())return;if(dialog.kind==='folder'){commit({...store,folders:[...store.folders,{id:uid(),name:value.trim(),createdAt:new Date().toISOString()}]});notice('Папка создана')}else if(old){commit({...store,folders:store.folders.map(f=>f.id===old.id?{...f,name:value.trim()}:f)});notice('Папка переименована')}close()};if(dialog.kind==='delete')return <div className="modal-backdrop"><section className="dialog"><h2>Подтвердить удаление?</h2><p>Действие нельзя отменить. При удалении папки будут удалены и все её записи.</p><div><button onClick={close}>Отмена</button><button className="danger" onClick={remove}>Удалить</button></div></section></div>;return <div className="modal-backdrop"><section className="dialog"><h2>{dialog.kind==='folder'?'Новая папка':'Переименовать папку'}</h2><input autoFocus value={value} onChange={e=>setValue(e.target.value)} placeholder="Например, Наши кампейны"/><div><button onClick={close}>Отмена</button><button className="primary" onClick={submit}>Сохранить</button></div></section></div>}
