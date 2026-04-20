'use client'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useStore } from '@/lib/store'
import { Subject, Revision, WrongQuestion } from '@/lib/types'
import { format, addDays } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import {
  Play, Pause, RotateCcw, Plus, CalendarCheck, BookOpen,
  CheckCircle2, XCircle, AlertTriangle, Trash2, Eye,
} from 'lucide-react'

// Tipo local para sessão — inclui colunas novas que podem ou não existir no banco
interface Session {
  id: string
  user_id: string
  subject_name: string
  topic: string | null
  duration_min: number
  xp_earned: number
  session_date: string
  questions_done: number
  questions_correct: number
  questions_wrong: number
  created_at: string
}

type Tab = 'sessao' | 'erros' | 'revisoes'

export default function EstudosPage() {
  const { profile, addXP, showToast } = useStore()
  const [tab, setTab]           = useState<Tab>('sessao')
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [sessions, setSessions] = useState<Session[]>([])
  const [revisions, setRevisions] = useState<Revision[]>([])
  const [wrongQs, setWrongQs]   = useState<WrongQuestion[]>([])

  // Timer
  const [running, setRunning] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Form sessão
  const [subjectId, setSubjectId]       = useState('')
  const [topic, setTopic]               = useState('')
  const [questionsCorrect, setQCorrect] = useState('')
  const [questionsWrong, setQWrong]     = useState('')

  // Form questão errada
  const [wqSubjectId, setWqSubjectId] = useState('')
  const [wqTopic, setWqTopic]         = useState('')
  const [wqQuestion, setWqQuestion]   = useState('')
  const [wqAnswer, setWqAnswer]       = useState('')
  const [wqCorrect, setWqCorrect]     = useState('')
  const [wqNotes, setWqNotes]         = useState('')
  const [filterWq, setFilterWq]       = useState('Todas')
  const [filterReviewed, setFilterReviewed] = useState<'todas' | 'pendentes' | 'revisadas'>('pendentes')

  // Form revisão
  const [revSubjectId, setRevSubjectId] = useState('')
  const [revTopic, setRevTopic]         = useState('')
  const [scheduleIntervals, setIntervals] = useState([1, 7, 21])

  const today = format(new Date(), 'yyyy-MM-dd')

  useEffect(() => { if (profile?.id) load() }, [profile?.id])
  useEffect(() => () => { if (intervalRef.current) clearInterval(intervalRef.current) }, [])

  async function load() {
    const uid = profile!.id

    const [{ data: subs }, { data: sess }, { data: revs }, { data: wqs }] = await Promise.all([
      supabase.from('subjects').select('*').eq('user_id', uid).order('name'),
      supabase
        .from('study_sessions')
        .select('id, user_id, subject_name, topic, duration_min, xp_earned, session_date, questions_done, questions_correct, questions_wrong, created_at')
        .eq('user_id', uid)
        .eq('session_date', today)
        .order('created_at', { ascending: false }),
      supabase.from('revisions').select('*').eq('user_id', uid).gte('scheduled_date', today).order('scheduled_date').limit(20),
      supabase.from('wrong_questions').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
    ])

    setSubjects(subs ?? [])
    // Normaliza registros antigos que podem não ter as colunas novas
    setSessions((sess ?? []).map((s: any) => ({
      ...s,
      subject_name:      s.subject_name      ?? s.subject ?? 'Geral',
      questions_done:    s.questions_done    ?? 0,
      questions_correct: s.questions_correct ?? 0,
      questions_wrong:   s.questions_wrong   ?? 0,
    })))
    setRevisions(revs ?? [])
    setWrongQs(wqs ?? [])

    if (subs && subs.length > 0) {
      setSubjectId(subs[0].id)
      setWqSubjectId(subs[0].id)
      setRevSubjectId(subs[0].id)
    }
  }

  // ── Timer ──────────────────────────────────────────────────────────────
  function toggleTimer() {
    if (running) {
      if (intervalRef.current) clearInterval(intervalRef.current)
      setRunning(false)
    } else {
      setRunning(true)
      intervalRef.current = setInterval(() => setElapsed(e => e + 1), 1000)
    }
  }
  function resetTimer() {
    if (intervalRef.current) clearInterval(intervalRef.current)
    setRunning(false)
    setElapsed(0)
  }

  // ── Salvar sessão ──────────────────────────────────────────────────────
  async function saveSession() {
    if (!profile || elapsed < 60) {
      showToast('⏱️', 'Estude pelo menos 1 minuto!')
      return
    }
    const sub         = subjects.find(s => s.id === subjectId)
    const durationMin = Math.round(elapsed / 60)
    const correct     = Number(questionsCorrect) || 0
    const wrong       = Number(questionsWrong)   || 0
    const total       = correct + wrong
    const xp          = durationMin * 2 + correct * 5

    // Monta payload — inclui campos novos E campo legado "subject"
    const payload: Record<string, any> = {
      user_id:      profile.id,
      subject_name: sub?.name ?? 'Geral',
      subject:      sub?.name ?? 'Geral',   // coluna legada, por compatibilidade
      duration_min: durationMin,
      xp_earned:    xp,
      session_date: today,
    }
    // Campos opcionais — só envia se existirem (evita erro se coluna não existir)
    if (subjectId) payload.subject_id       = subjectId
    if (topic)     payload.topic            = topic
    payload.questions_done    = total
    payload.questions_correct = correct
    payload.questions_wrong   = wrong

    const { data, error } = await supabase
      .from('study_sessions')
      .insert(payload)
      .select('id, user_id, subject_name, topic, duration_min, xp_earned, session_date, questions_done, questions_correct, questions_wrong, created_at')
      .single()

    if (error) {
      // Fallback: tenta inserir sem as colunas novas (banco ainda não foi patchado)
      const fallback = await supabase.from('study_sessions').insert({
        user_id:      profile.id,
        subject:      sub?.name ?? 'Geral',
        duration_min: durationMin,
        xp_earned:    xp,
        session_date: today,
      }).select().single()

      if (fallback.data) {
        const normalized: Session = {
          ...fallback.data,
          subject_name:      fallback.data.subject ?? 'Geral',
          topic:             topic || null,
          questions_done:    total,
          questions_correct: correct,
          questions_wrong:   wrong,
        }
        setSessions(prev => [normalized, ...prev])
        showToast('⚠️', 'Rode o schema_patch_v3.sql no Supabase para habilitar todas as funcoes!')
      }
    } else if (data) {
      const normalized: Session = {
        ...data,
        subject_name:      data.subject_name      ?? sub?.name ?? 'Geral',
        questions_done:    data.questions_done    ?? total,
        questions_correct: data.questions_correct ?? correct,
        questions_wrong:   data.questions_wrong   ?? wrong,
      }
      setSessions(prev => [normalized, ...prev])
    }

    // Atualiza horas na matéria
    if (sub) {
      await supabase.from('subjects').update({
        studied_hours:     Number(sub.studied_hours) + durationMin / 60,
        questions_total:   sub.questions_total + total,
        questions_correct: sub.questions_correct + correct,
      }).eq('id', sub.id)
    }

    await addXP(xp)
    resetTimer()
    setQCorrect('')
    setQWrong('')
    showToast('🎯', `Sessao salva! ${correct} acertos, ${wrong} erros. +${xp} XP`)
  }

  // ── Questão errada ─────────────────────────────────────────────────────
  async function addWrongQuestion(e: React.FormEvent) {
    e.preventDefault()
    if (!profile || !wqQuestion.trim()) return
    const sub = subjects.find(s => s.id === wqSubjectId)
    const { data } = await supabase.from('wrong_questions').insert({
      user_id:        profile.id,
      subject_id:     wqSubjectId || null,
      subject_name:   sub?.name ?? 'Geral',
      topic:          wqTopic || 'Geral',
      question:       wqQuestion,
      user_answer:    wqAnswer   || null,
      correct_answer: wqCorrect  || null,
      notes:          wqNotes    || null,
    }).select().single()
    if (data) setWrongQs(prev => [data, ...prev])
    setWqQuestion(''); setWqAnswer(''); setWqCorrect(''); setWqNotes('')
    showToast('📌', 'Questao registrada para revisao!')
  }

  async function toggleReviewed(wq: WrongQuestion) {
    const reviewed = !wq.reviewed
    await supabase.from('wrong_questions').update({ reviewed }).eq('id', wq.id)
    setWrongQs(prev => prev.map(q => q.id === wq.id ? { ...q, reviewed } : q))
    if (reviewed) showToast('✅', 'Questao marcada como revisada!')
  }

  async function deleteWrongQuestion(id: string) {
    await supabase.from('wrong_questions').delete().eq('id', id)
    setWrongQs(prev => prev.filter(q => q.id !== id))
  }

  // ── Revisões espaçadas ─────────────────────────────────────────────────
  async function scheduleRevision() {
    if (!profile || !revTopic.trim()) return
    const sub = subjects.find(s => s.id === revSubjectId)
    const rows = scheduleIntervals.map(d => ({
      user_id:        profile.id,
      subject_id:     revSubjectId || null,
      subject_name:   sub?.name ?? 'Geral',
      topic:          revTopic,
      scheduled_date: format(addDays(new Date(), d), 'yyyy-MM-dd'),
      done:           false,
    }))
    const { data } = await supabase.from('revisions').insert(rows).select()
    if (data) {
      setRevisions(prev =>
        [...prev, ...data]
          .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date))
          .slice(0, 20)
      )
    }
    setRevTopic('')
    showToast('📅', `${scheduleIntervals.length} revisoes agendadas!`)
  }

  async function toggleRevision(rev: Revision) {
    const done = !rev.done
    await supabase.from('revisions').update({ done }).eq('id', rev.id)
    setRevisions(prev => prev.map(r => r.id === rev.id ? { ...r, done } : r))
    if (done) { await addXP(30); showToast('✅', 'Revisao concluida! +30 XP') }
  }

  // ── Cálculos ───────────────────────────────────────────────────────────
  const mm           = String(Math.floor(elapsed / 60)).padStart(2, '0')
  const ss           = String(elapsed % 60).padStart(2, '0')
  const todayMin     = sessions.reduce((a, s) => a + s.duration_min, 0)
  const todayCorrect = sessions.reduce((a, s) => a + (s.questions_correct ?? 0), 0)
  const todayWrong   = sessions.reduce((a, s) => a + (s.questions_wrong   ?? 0), 0)
  const todayAcc     = (todayCorrect + todayWrong) > 0
    ? Math.round((todayCorrect / (todayCorrect + todayWrong)) * 100) : 0

  const errorsByTopic = wrongQs.filter(q => !q.reviewed).reduce((acc, q) => {
    const key = `${q.subject_name} › ${q.topic}`
    acc[key] = (acc[key] ?? 0) + 1
    return acc
  }, {} as Record<string, number>)
  const topErrors = Object.entries(errorsByTopic).sort((a, b) => b[1] - a[1]).slice(0, 5)

  const wqSubjectNames = ['Todas', ...Array.from(new Set(wrongQs.map(q => q.subject_name)))]
  const visibleWqs = wrongQs.filter(q =>
    (filterWq === 'Todas' || q.subject_name === filterWq) &&
    (filterReviewed === 'todas' ? true : filterReviewed === 'pendentes' ? !q.reviewed : q.reviewed)
  )
  const pendingRevisions = revisions.filter(r => !r.done && r.scheduled_date === today).length

  const correct1 = Number(questionsCorrect) || 0
  const wrong1   = Number(questionsWrong)   || 0
  const sessAcc  = (correct1 + wrong1) > 0 ? Math.round(correct1 / (correct1 + wrong1) * 100) : 0

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-100">Sessoes de Estudo</h1>
          <p className="text-gray-500 text-sm mt-0.5">Registre, analise erros e planeje revisoes</p>
        </div>
        {pendingRevisions > 0 && (
          <button onClick={() => setTab('revisoes')}
            className="flex items-center gap-2 px-3 py-2 bg-amber-900/30 border border-amber-700/40 rounded-lg text-amber-400 text-sm">
            <AlertTriangle size={14} />
            {pendingRevisions} revisao{pendingRevisions > 1 ? 'es' : ''} hoje
          </button>
        )}
      </div>

      {/* Stats do dia */}
      <div className="grid grid-cols-4 gap-3 mb-6">
        <div className="card text-center">
          <p className="text-2xl font-bold text-brand-400">{Math.floor(todayMin/60)}h{todayMin%60}m</p>
          <p className="text-xs text-gray-500 mt-1">estudado hoje</p>
        </div>
        <div className="card text-center">
          <p className="text-2xl font-bold text-green-400">{todayCorrect}</p>
          <p className="text-xs text-gray-500 mt-1">acertos hoje</p>
        </div>
        <div className="card text-center">
          <p className="text-2xl font-bold text-red-400">{todayWrong}</p>
          <p className="text-xs text-gray-500 mt-1">erros hoje</p>
        </div>
        <div className="card text-center">
          <p className={`text-2xl font-bold ${todayAcc >= 70 ? 'text-green-400' : todayAcc >= 50 ? 'text-yellow-400' : todayAcc > 0 ? 'text-red-400' : 'text-gray-600'}`}>
            {todayAcc > 0 ? `${todayAcc}%` : '—'}
          </p>
          <p className="text-xs text-gray-500 mt-1">taxa de acerto</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-dark-800 rounded-xl p-1 mb-6 border border-dark-600">
        {([
          { key: 'sessao',   label: '⏱ Sessao',            badge: sessions.length || undefined },
          { key: 'erros',    label: '❌ Questoes erradas',  badge: wrongQs.filter(q => !q.reviewed).length || undefined },
          { key: 'revisoes', label: '📅 Revisoes',          badge: pendingRevisions || undefined },
        ] as const).map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2 ${
              tab === t.key ? 'bg-brand-600 text-white' : 'text-gray-400 hover:text-gray-200 hover:bg-dark-700'
            }`}>
            {t.label}
            {t.badge != null && (
              <span className={`text-xs px-1.5 py-0.5 rounded-full font-semibold ${tab === t.key ? 'bg-white/20' : 'bg-dark-600 text-gray-300'}`}>
                {t.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ── TAB SESSAO ─────────────────────────────────────────────────────── */}
      {tab === 'sessao' && (
        <div className="grid grid-cols-3 gap-6">
          {/* Timer + form */}
          <div className="space-y-4">
            <div className="card">
              <p className="section-title">Cronometro</p>
              <div className="text-center py-4">
                <div className="text-5xl font-mono font-bold text-gray-100 mb-2">{mm}:{ss}</div>
                <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs ${
                  running ? 'bg-green-900/30 text-green-400' : 'bg-dark-700 text-gray-500'
                }`}>
                  <div className={`w-1.5 h-1.5 rounded-full ${running ? 'bg-green-400 animate-pulse' : 'bg-gray-600'}`} />
                  {running ? 'Sessao ativa' : 'Pronto para iniciar'}
                </div>
              </div>

              <div className="flex gap-2 mb-5">
                <button onClick={toggleTimer}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-all ${
                    running ? 'bg-amber-600 hover:bg-amber-500 text-white' : 'bg-brand-600 hover:bg-brand-500 text-white'
                  }`}>
                  {running ? <><Pause size={14} /> Pausar</> : <><Play size={14} /> Iniciar</>}
                </button>
                <button onClick={resetTimer} className="btn-ghost px-3">
                  <RotateCcw size={14} />
                </button>
              </div>

              <div className="space-y-3 border-t border-dark-600 pt-4">
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Materia</label>
                  <select className="input" value={subjectId} onChange={e => setSubjectId(e.target.value)}>
                    {subjects.length === 0
                      ? <option value="">Adicione materias em /materias</option>
                      : subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)
                    }
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Assunto / Topico</label>
                  <input className="input" placeholder="Ex: Principios da CF" value={topic} onChange={e => setTopic(e.target.value)} />
                </div>

                {/* Acertos e erros */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-green-500 mb-1 flex items-center gap-1 block">
                      <CheckCircle2 size={11} /> Acertos
                    </label>
                    <input className="input border-green-800/40 focus:border-green-500 text-center text-lg font-mono"
                      type="number" min="0" placeholder="0"
                      value={questionsCorrect} onChange={e => setQCorrect(e.target.value)} />
                  </div>
                  <div>
                    <label className="text-xs text-red-400 mb-1 flex items-center gap-1 block">
                      <XCircle size={11} /> Erros
                    </label>
                    <input className="input border-red-800/40 focus:border-red-500 text-center text-lg font-mono"
                      type="number" min="0" placeholder="0"
                      value={questionsWrong} onChange={e => setQWrong(e.target.value)} />
                  </div>
                </div>

                {(correct1 + wrong1) > 0 && (
                  <div className="p-2.5 bg-dark-750 rounded-lg">
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-gray-500">{correct1 + wrong1} questoes</span>
                      <span className={`font-semibold ${sessAcc >= 70 ? 'text-green-400' : sessAcc >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>
                        {sessAcc}% acerto
                      </span>
                    </div>
                    <div className="h-1.5 bg-dark-600 rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all bg-gradient-to-r from-green-600 to-green-400"
                        style={{ width: `${sessAcc}%` }} />
                    </div>
                  </div>
                )}

                <button onClick={saveSession} disabled={elapsed < 60}
                  className="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed">
                  <Plus size={14} /> Salvar sessao
                </button>
                {elapsed > 0 && elapsed < 60 && (
                  <p className="text-xs text-gray-600 text-center">Falta {60 - elapsed}s para o minimo</p>
                )}
              </div>
            </div>
          </div>

          {/* Sessoes do dia */}
          <div>
            <div className="card h-full">
              <div className="flex items-center justify-between mb-4">
                <p className="section-title mb-0">Sessoes de hoje</p>
                <span className="text-xs text-gray-600">{sessions.length} sessao{sessions.length !== 1 ? 'es' : ''}</span>
              </div>

              {sessions.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-52 text-center">
                  <BookOpen size={36} className="text-dark-600 mb-3" />
                  <p className="text-gray-600 text-sm">Nenhuma sessao ainda hoje</p>
                  <p className="text-gray-700 text-xs mt-1">Inicie o cronometro e salve sua primeira sessao</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                  {sessions.map(s => {
                    const c   = s.questions_correct ?? 0
                    const w   = s.questions_wrong   ?? 0
                    const acc = (c + w) > 0 ? Math.round(c / (c + w) * 100) : null
                    return (
                      <div key={s.id} className="p-3 bg-dark-750 rounded-xl border border-dark-600">
                        <div className="flex items-center justify-between mb-1">
                          <p className="text-sm font-medium text-gray-200">{s.subject_name}</p>
                          <span className="text-xs text-brand-400 font-medium bg-brand-900/30 px-2 py-0.5 rounded-full">
                            +{s.xp_earned} XP
                          </span>
                        </div>
                        {s.topic && <p className="text-xs text-gray-500 mb-2">{s.topic}</p>}
                        <div className="flex items-center gap-3 text-xs">
                          <span className="text-gray-500">⏱ {s.duration_min}min</span>
                          {c > 0 && <span className="text-green-400 font-medium">✓ {c}</span>}
                          {w > 0 && <span className="text-red-400 font-medium">✗ {w}</span>}
                          {acc !== null && (
                            <span className={`font-bold ml-auto px-1.5 py-0.5 rounded ${
                              acc >= 70 ? 'text-green-400 bg-green-900/20' :
                              acc >= 50 ? 'text-yellow-400 bg-yellow-900/20' :
                                          'text-red-400 bg-red-900/20'
                            }`}>{acc}%</span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Mapa de erros */}
          <div>
            <div className="card h-full">
              <p className="section-title">Assuntos com mais erros</p>
              {topErrors.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-52 text-center">
                  <CheckCircle2 size={36} className="text-green-800 mb-3" />
                  <p className="text-gray-600 text-sm">Nenhum erro registrado</p>
                  <p className="text-gray-700 text-xs mt-1">Use a aba "Questoes erradas" para rastrear</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {topErrors.map(([topicKey, count], i) => (
                    <div key={topicKey}>
                      <div className="flex items-start justify-between text-xs mb-1.5 gap-2">
                        <span className="text-gray-400 leading-tight flex-1">{topicKey}</span>
                        <span className="text-red-400 font-bold shrink-0">{count}x</span>
                      </div>
                      <div className="h-1.5 bg-dark-700 rounded-full overflow-hidden">
                        <div className="h-full bg-red-600/70 rounded-full"
                          style={{ width: `${Math.round((count / topErrors[0][1]) * 100)}%` }} />
                      </div>
                    </div>
                  ))}
                  <button onClick={() => setTab('erros')}
                    className="w-full mt-2 py-2 text-xs text-brand-400 border border-brand-800/40 rounded-lg hover:bg-brand-600/10 transition-all">
                    Ver e gerenciar todas →
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── TAB ERROS ──────────────────────────────────────────────────────── */}
      {tab === 'erros' && (
        <div className="grid grid-cols-3 gap-6">
          <div>
            <form onSubmit={addWrongQuestion} className="card">
              <p className="section-title">Registrar questao errada</p>
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Materia</label>
                  <select className="input" value={wqSubjectId} onChange={e => setWqSubjectId(e.target.value)}>
                    {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Assunto</label>
                  <input className="input" placeholder="Ex: Vicio de consentimento" value={wqTopic} onChange={e => setWqTopic(e.target.value)} />
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Enunciado *</label>
                  <textarea className="input min-h-20 resize-none" placeholder="Cole ou escreva a questao..." value={wqQuestion} onChange={e => setWqQuestion(e.target.value)} required />
                </div>
                <div>
                  <label className="text-xs text-red-400 mb-1 block">Minha resposta</label>
                  <input className="input border-red-800/30" placeholder="O que eu respondi" value={wqAnswer} onChange={e => setWqAnswer(e.target.value)} />
                </div>
                <div>
                  <label className="text-xs text-green-500 mb-1 block">Resposta correta</label>
                  <input className="input border-green-800/30" placeholder="A resposta certa" value={wqCorrect} onChange={e => setWqCorrect(e.target.value)} />
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Anotacao</label>
                  <textarea className="input resize-none" rows={2} placeholder="Por que errei, dica..." value={wqNotes} onChange={e => setWqNotes(e.target.value)} />
                </div>
                <button type="submit" className="btn-primary w-full flex items-center justify-center gap-2">
                  <Plus size={14} /> Registrar
                </button>
              </div>
            </form>
          </div>

          <div className="col-span-2">
            <div className="card">
              <div className="flex items-center gap-3 mb-4 flex-wrap">
                <p className="section-title mb-0 flex-1">
                  {wrongQs.filter(q => !q.reviewed).length} pendentes · {wrongQs.filter(q => q.reviewed).length} revisadas
                </p>
                <div className="flex gap-1">
                  {(['pendentes','todas','revisadas'] as const).map(f => (
                    <button key={f} onClick={() => setFilterReviewed(f)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                        filterReviewed === f ? 'bg-brand-600 text-white' : 'bg-dark-700 text-gray-400'
                      }`}>{f}</button>
                  ))}
                </div>
                <select className="input w-36 py-1 text-xs" value={filterWq} onChange={e => setFilterWq(e.target.value)}>
                  {wqSubjectNames.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>

              {visibleWqs.length === 0 ? (
                <div className="text-center py-10 text-gray-600">
                  <XCircle size={32} className="mx-auto mb-2 text-dark-500" />
                  <p className="text-sm">Nenhuma questao encontrada</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                  {visibleWqs.map(q => (
                    <div key={q.id} className={`p-4 rounded-xl border transition-all ${
                      q.reviewed ? 'bg-green-900/10 border-green-800/20 opacity-60' : 'bg-dark-750 border-dark-600'
                    }`}>
                      <div className="flex items-start gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                            <span className="text-xs font-medium text-brand-400">{q.subject_name}</span>
                            {q.topic && <span className="text-xs text-gray-600">› {q.topic}</span>}
                            <span className="text-xs text-gray-700 ml-auto">
                              {format(new Date(q.created_at), 'dd/MM')}
                            </span>
                          </div>
                          <p className="text-sm text-gray-200 mb-2 line-clamp-2">{q.question}</p>
                          <div className="grid grid-cols-2 gap-2 text-xs mb-2">
                            {q.user_answer && (
                              <div className="p-2 bg-red-900/20 border border-red-800/20 rounded-lg">
                                <p className="text-red-400 mb-0.5 font-medium">Minha resposta</p>
                                <p className="text-gray-300">{q.user_answer}</p>
                              </div>
                            )}
                            {q.correct_answer && (
                              <div className="p-2 bg-green-900/20 border border-green-800/20 rounded-lg">
                                <p className="text-green-400 mb-0.5 font-medium">Correta</p>
                                <p className="text-gray-300">{q.correct_answer}</p>
                              </div>
                            )}
                          </div>
                          {q.notes && (
                            <p className="text-xs text-gray-500 italic border-l-2 border-brand-700 pl-2">{q.notes}</p>
                          )}
                        </div>
                        <div className="flex flex-col gap-2 shrink-0">
                          <button onClick={() => toggleReviewed(q)} title={q.reviewed ? 'Marcar pendente' : 'Marcar revisada'}
                            className={`p-2 rounded-lg transition-all ${
                              q.reviewed ? 'text-green-500 bg-green-900/20' : 'text-gray-600 hover:text-green-400 hover:bg-green-900/10'
                            }`}><Eye size={14} /></button>
                          <button onClick={() => deleteWrongQuestion(q.id)}
                            className="p-2 rounded-lg text-gray-700 hover:text-red-400 hover:bg-red-900/10 transition-all">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── TAB REVISOES ───────────────────────────────────────────────────── */}
      {tab === 'revisoes' && (
        <div className="grid grid-cols-3 gap-6">
          <div>
            <div className="card">
              <p className="section-title">Agendar revisao espacada</p>
              <p className="text-xs text-gray-600 mb-4 leading-relaxed">
                Revise nos intervalos certos para fixar o conteudo na memoria de longo prazo.
              </p>
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Materia</label>
                  <select className="input" value={revSubjectId} onChange={e => setRevSubjectId(e.target.value)}>
                    {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Topico estudado</label>
                  <input className="input" placeholder="Ex: Art. 37 CF — Adm. Publica" value={revTopic} onChange={e => setRevTopic(e.target.value)} />
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-2 block">Intervalos de revisao</label>
                  <div className="flex gap-2 flex-wrap">
                    {[1,3,7,14,21,30,60].map(d => (
                      <button key={d} type="button"
                        onClick={() => setIntervals(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d].sort((a, b) => a - b))}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                          scheduleIntervals.includes(d) ? 'bg-brand-600 text-white' : 'bg-dark-700 text-gray-500 hover:text-gray-300'
                        }`}>{d}d</button>
                    ))}
                  </div>
                </div>
                <button onClick={scheduleRevision} disabled={!revTopic.trim()}
                  className="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-40">
                  <CalendarCheck size={14} /> Agendar {scheduleIntervals.length} revisoes
                </button>
              </div>

              {scheduleIntervals.length > 0 && revTopic && (
                <div className="mt-4 p-3 bg-dark-750 rounded-lg border border-dark-600">
                  <p className="text-xs text-gray-500 mb-2 font-medium">Preview:</p>
                  {scheduleIntervals.map(d => (
                    <p key={d} className="text-xs text-gray-400 py-0.5">
                      · {format(addDays(new Date(), d), "dd/MM (EEE)", { locale: ptBR })}
                    </p>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="col-span-2">
            <div className="card">
              <p className="section-title">Proximas revisoes</p>
              {revisions.length === 0 ? (
                <div className="text-center py-12 text-gray-600">
                  <CalendarCheck size={36} className="mx-auto mb-3 text-dark-500" />
                  <p className="text-sm">Nenhuma revisao agendada</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                  {revisions.map(r => (
                    <div key={r.id} onClick={() => toggleRevision(r)}
                      className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                        r.done ? 'bg-green-900/10 border-green-800/20 opacity-50' :
                        r.scheduled_date === today ? 'bg-amber-900/20 border-amber-700/40 hover:bg-amber-900/30' :
                        'bg-dark-750 border-dark-600 hover:bg-dark-700'
                      }`}>
                      <div className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-all ${
                        r.done ? 'bg-green-600 border-green-600 text-white' :
                        r.scheduled_date === today ? 'border-amber-500' : 'border-dark-500'
                      }`}>
                        {r.done && <span className="text-[9px] font-bold">✓</span>}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-medium ${r.done ? 'line-through text-gray-600' : 'text-gray-200'}`}>{r.topic}</p>
                        <p className="text-xs text-gray-500">{r.subject_name}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className={`text-xs font-medium ${
                          r.scheduled_date === today ? 'text-amber-400' : r.done ? 'text-gray-600' : 'text-gray-500'
                        }`}>
                          {r.scheduled_date === today ? '🔔 Hoje' : format(new Date(r.scheduled_date + 'T12:00'), 'dd/MM (EEE)', { locale: ptBR })}
                        </p>
                        {r.done && <p className="text-[10px] text-green-600">+30 XP</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
