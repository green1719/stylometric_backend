import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Route, Routes, useParams } from 'react-router-dom'
import { mediaURL, API_ORIGIN } from './config'
import { rankCurrentPage, type RankedMatch } from './search/math'
import { cacheEmbeddings, loadSamples, store, type CachedEmbedding, type RootState } from './store'
import type { Sample } from './types'
import { useDispatch, useSelector } from 'react-redux'

const PAGE_SIZE = 4
const DEFAULT_THRESHOLD = 0.53
const DEFAULT_TOP_K = 3

function useSamples() {
  return useSelector((state: RootState) => state.samples)
}

function Picture({ sample }: { sample: Sample }) {
  const [failed, setFailed] = useState(false)
  const source = mediaURL(sample.imageURL)
  return source && !failed
    ? <img src={source} alt={`Иллюстрация к образцу «${sample.author}»`} onError={() => setFailed(true)} />
    : <div className="picture-fallback" aria-label="Иллюстрация отсутствует">✦</div>
}

function SampleTile({ sample, match }: { sample: Sample; match?: RankedMatch }) {
  return <Link className="sample-tile" to={`/sample/${sample.id}`}>
    <Picture sample={sample} />
    <span className="sample-tile__shade" />
    <span className="sample-tile__content">
      <small>{match ? `Совпадение ${(match.score * 100).toFixed(1)} %` : `Длина = ${sample.averageSentenceLength} слов`}</small>
      <strong>{sample.author}</strong>
    </span>
  </Link>
}

function CatalogPage() {
  const dispatch = useDispatch<typeof store.dispatch>()
  const { items, status, error } = useSamples()
  const cached = useSelector((state: RootState) => state.embeddings)
  const [query, setQuery] = useState('')
  const [maxLength, setMaxLength] = useState(30)
  const [page, setPage] = useState(1)
  const [file, setFile] = useState<File | null>(null)
  const [threshold, setThreshold] = useState(DEFAULT_THRESHOLD)
  const [topK, setTopK] = useState(DEFAULT_TOP_K)
  const [matches, setMatches] = useState<RankedMatch[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const workerRef = useRef<Worker | null>(null)
  const [previewURL, setPreviewURL] = useState('')

  useEffect(() => {
    if (!file) { setPreviewURL(''); return }
    const url = URL.createObjectURL(file)
    setPreviewURL(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  useEffect(() => () => workerRef.current?.terminate(), [])

  const filtered = useMemo(() => items.filter((sample) =>
    sample.averageSentenceLength <= maxLength
    && (!query || `${sample.author} ${sample.excerpt}`.toLocaleLowerCase('ru-RU').includes(query.toLocaleLowerCase('ru-RU'))),
  ), [items, maxLength, query])
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const pageItems = useMemo(() => filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE), [filtered, currentPage])
  const visible = matches === null ? pageItems.map((sample) => ({ sample, match: undefined as RankedMatch | undefined })) : matches.flatMap((match) => {
    const sample = pageItems.find((item) => item.id === match.id)
    return sample ? [{ sample, match }] : []
  })

  function clearSearch() { setMatches(null); setMessage('') }
  function changePage(next: number) { setPage(next); clearSearch() }
  function changeQuery(value: string) { setQuery(value); setPage(1); clearSearch() }
  function changeLength(value: number) { setMaxLength(value); setPage(1); clearSearch() }

  function searchImage() {
    if (!file || busy || status !== 'ready') return
    const candidates = pageItems.filter((sample) => sample.visualDescriptionEN.length >= 50 && sample.visualDescriptionEN.length <= 100)
    if (!candidates.length) { setMatches([]); setMessage('На этой странице нет карточек с английским описанием изображения.'); return }
    const missing = items.filter((sample) => sample.visualDescriptionEN.length >= 50 && sample.visualDescriptionEN.length <= 100
      && cached[sample.id]?.description !== sample.visualDescriptionEN)
      .map((sample) => ({ id: sample.id, description: sample.visualDescriptionEN }))
    const worker = workerRef.current ?? new Worker(new URL('./search/search.worker.ts', import.meta.url), { type: 'module' })
    workerRef.current = worker
    setBusy(true)
    setMatches(null)
    setMessage(`Загружаем модель и сравниваем ${candidates.length} карточки текущей страницы…`)
    worker.onmessage = (event: MessageEvent<{
      type: 'result'; embeddings: Record<number, number[]>; imageVector: number[]
    } | { type: 'error'; message: string }>) => {
      if (event.data.type === 'error') { setBusy(false); setMessage(`Ошибка поиска: ${event.data.message}`); return }
      const next: Record<number, CachedEmbedding> = {}
      for (const sample of items) {
        const vector = event.data.embeddings[sample.id]
        if (vector) next[sample.id] = { description: sample.visualDescriptionEN, vector }
      }
      dispatch(cacheEmbeddings(next))
      const allVectors = Object.fromEntries(Object.entries({ ...cached, ...next }).map(([id, entry]) => [Number(id), entry.vector]))
      const ranked = rankCurrentPage(candidates.map((sample) => sample.id), event.data.imageVector, allVectors, threshold, topK)
      setMatches(ranked)
      setMessage(`Найдено: ${ranked.length}. Новых текстовых векторов: ${missing.length}; из кэша: ${items.length - missing.length}.`)
      setBusy(false)
    }
    worker.onerror = (event) => { setBusy(false); setMessage(`Ошибка модели: ${event.message}`); worker.terminate(); workerRef.current = null }
    worker.postMessage({ image: file, missing })
  }

  return <div className="catalog page">
    <header className="page-heading"><span className="eyebrow">СТИЛОМЕТРИЯ · ГОСТЕВОЙ РЕЖИМ</span><h1>Корпус текстовых<br />образцов</h1><p>Найдите литературный образец по фильтрам или по изображению.</p></header>
    <section className="filter-panel" aria-label="Фильтры"><div className="filter-panel__top"><label>Длина предложения — не больше <strong>{maxLength} слов</strong><input type="range" min="4" max="30" value={maxLength} onChange={(event) => changeLength(Number(event.target.value))} /></label><label>Автор или текст<input type="search" value={query} onChange={(event) => changeQuery(event.target.value)} placeholder="Например, Чехов" /></label></div></section>
    <section className="image-search" aria-label="Поиск по изображению"><div><span className="eyebrow">ПОИСК С ПОМОЩЬЮ ИИ</span><h2>Картинка → текст</h2><p>Изображение сравнивается с английскими описаниями карточек только на текущей странице.</p></div><div className="image-search__controls"><label className="file-button">{file ? file.name : 'Выбрать изображение'}<input type="file" accept="image/*" onChange={(event) => { setFile(event.target.files?.[0] ?? null); clearSearch() }} /></label><button className="primary-button" onClick={searchImage} disabled={!file || busy || status !== 'ready'}>{busy ? 'Идёт поиск…' : 'Найти похожие'}</button><button className="text-button" onClick={() => { setFile(null); clearSearch() }}>Сбросить</button></div>{previewURL && <img className="image-search__preview" src={previewURL} alt="Загруженное изображение" />}<div className="image-search__settings"><label>Порог <input type="number" min="0.05" max="0.9" step="0.01" value={threshold} onChange={(event) => setThreshold(Math.max(0.05, Math.min(0.9, Number(event.target.value))))} /></label><label>TopK <select value={topK} onChange={(event) => setTopK(Number(event.target.value))}>{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</select></label></div>{message && <p className="search-message" role="status">{message}</p>}</section>
    <div className="results-heading"><h2>{matches === null ? 'Все образцы' : 'Результаты поиска'}</h2><button className="text-button" onClick={() => { clearSearch(); void dispatch(loadSamples()) }} disabled={status === 'loading'}>Обновить из БД ↗</button></div>
    {status === 'loading' && <p className="state-message">Получаем образцы из веб-сервиса…</p>}
    {status === 'error' && <p className="state-message state-message--error">{error}</p>}
    {status === 'ready' && <><div className="tile-grid">{visible.map(({ sample, match }) => <SampleTile key={sample.id} sample={sample} match={match} />)}</div>{visible.length === 0 && <p className="state-message">На этой странице совпадений нет.</p>}<nav className="pagination" aria-label="Страницы каталога"><button disabled={currentPage === 1} onClick={() => changePage(currentPage - 1)}>← Назад</button><span>Страница {currentPage} из {pageCount}</span><button disabled={currentPage === pageCount} onClick={() => changePage(currentPage + 1)}>Далее →</button></nav></>}
  </div>
}

function DetailPage() {
  const { id } = useParams()
  const sample = useSamples().items.find((item) => item.id === Number(id))
  if (!sample) return <div className="page"><Link to="/">← К списку</Link><p>Карточка не найдена.</p></div>
  return <div className="page detail-page"><Link className="back-link" to="/">← К списку образцов</Link><article className="detail-card"><div className="detail-picture"><Picture sample={sample} /></div><div className="detail-copy"><span className="eyebrow">ТЕКСТОВЫЙ ОБРАЗЕЦ</span><h1>{sample.author}</h1><p className="detail-excerpt">{sample.excerpt}</p><div className="detail-stats"><div><small>Средняя длина предложения</small><strong>{sample.averageSentenceLength} слов</strong></div><div><small>Частота союзов</small><strong>{sample.conjunctionFrequency} %</strong></div></div><p className="detail-english"><small>Описание изображения для поиска</small>{sample.visualDescriptionEN || 'Не заполнено'}</p><p className="detail-date">Добавлен {sample.createdAt ? new Date(sample.createdAt).toLocaleDateString('ru-RU') : '—'}</p></div></article></div>
}

export function App() {
  const dispatch = useDispatch<typeof store.dispatch>()
  useEffect(() => { void dispatch(loadSamples()) }, [dispatch])
  return <div className="app-shell"><div className="topbar"><Link to="/" className="brand"><span className="brand-mark">✦</span><span>СТИЛОМЕТРИЯ</span></Link><span className="server-label">Веб-сервис: {API_ORIGIN}</span></div><main><Routes><Route path="/" element={<CatalogPage />} /><Route path="/sample/:id" element={<DetailPage />} /></Routes></main><footer><span>Нативное приложение · режим гостя</span><span>Изображение сравнивается с текстом</span></footer></div>
}
