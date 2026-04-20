'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { useStore } from '@/lib/store'
import { Subject, StudyPlan } from '@/lib/types'
import { Sparkles, Calendar, Loader2, Copy, Check, Save, Trash2, ArrowRight, BookOpen } from 'lucide-react'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'

export default function IAPage() {
  const { profile, showToast } = useStore()
  const [subjects, setSubjects]     = useState<Subject[]>([])
  const [plans, setPlans]           = useState<StudyPlan[]>([])
  const [loading, setLoading]       = useState(false)
  const [result, setResult]         = useState('')
  const [copied, setCopied]         = useState(false)
  const [savingPlan, setSavingPlan] = useState(false)
  const [planTitle, setPlanTitle]   = useState('')
  const [selectedPlan, setSelectedPlan] = useState<StudyPlan | null>(null)

  // Form plano
  const [examDate, setExamDate]   = useState('')
  const [hoursDay, setHoursDay]   = useState('4')
  const [weakSubs, setWeakSubs]   = useState<string[]>([])
  const [studyDays, setStudyDays] = useState<string[]>(['Seg','Ter','Qua','Qui','Sex'])
  const [focusMode, setFocusMode] = useState<'equilibrado' | 'intensivo' | 'revisao'>('equilibrado')

  useEffect(() => { if (profile?.id) { loadSubjects(); loadPlans() } }, [profile?.id])

  async function loadSubjects() {
    const { data } = await supabase.from('subjects').select('*').eq('user_id', profile!.id).order('name')
    setSubjects(data ?? [])
  }

  async function loadPlans() {
    const { data } = await supabase
      .from('study_plans').select('*').eq('user_id', profile!.id)
      .order('created_at', { ascending: false })
    setPlans(data ?? [])
  }

  async function generatePlan() {
    setLoading(true); setResult(''); setSelectedPlan(null)

    const subsInfo = subjects.map(s => {
      const acc = s.questions_total > 0 ? Math.round(s.questions_correct / s.questions_total * 100) : 0
      const hrs = Number(s.studied_hours).toFixed(0)
      return `• ${s.name}: ${hrs}h estudadas, ${acc}% de acerto, meta: ${s.target_hours}h`
    }).join('\n') || '• Nenhuma materia cadastrada ainda'

    const daysLeft = examDate
      ? Math.max(0, Math.round((new Date(examDate).getTime() - Date.now()) / 86400000))
      : null

    const prompt = `Crie um plano de estudos detalhado e personalizado para concurso publico com base nos dados abaixo.

PERFIL DO CANDIDATO:
${daysLeft !== null ? `- Dias ate a prova: ${daysLeft} dias (${examDate})` : '- Data da prova: nao informada'}
- Horas disponiveis por dia: ${hoursDay}h
- Dias de estudo por semana: ${studyDays.join(', ')}
- Modo: ${focusMode}
- Materias priorizadas (mais fracas): ${weakSubs.join(', ') || 'nenhuma selecionada'}

PROGRESSO ATUAL POR MATERIA:
${subsInfo}

INSTRUCOES PARA O PLANO:
1. Organize por semanas com dias especificos de cada materia
2. Priorize materias com menor taxa de acerto e mais distantes da meta de horas
3. Inclua sessoes de revisao espacada (1d, 7d, 21d apos aprender)
4. Para cada semana indique: materias, horas por dia, meta de questoes
5. No modo intensivo: foco em 1-2 materias por semana
6. No modo revisao: mais questoes e simulados, menos conteudo novo
7. Inclua uma semana de revisao geral antes da prova
8. Termine com dicas motivacionais e tecnicas de desempenho em prova

Formato: estruture em semanas claramente, use emojis para facilitar leitura, seja especifico e acionavel.`

    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          systemPrompt: 'Voce e um coach especialista em concursos publicos com anos de experiencia ajudando candidatos a serem aprovados. Crie planos detalhados, realistas e motivadores. Responda sempre em portugues brasileiro.',
        }),
      })
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setResult(data.text ?? '')
      setPlanTitle(`Plano ${format(new Date(), "dd/MM/yyyy")}${examDate ? ` - Prova ${format(new Date(examDate + 'T12:00'), 'dd/MM')}` : ''}`)
    } catch (err: any) {
      setResult(`Erro: ${err.message}. Verifique se a ANTHROPIC_API_KEY esta configurada no .env.local`)
    }
    setLoading(false)
  }

  async function savePlan() {
    if (!profile || !result || !planTitle.trim()) return
    setSavingPlan(true)
    const { data } = await supabase.from('study_plans').insert({
      user_id: profile.id, title: planTitle,
      content: result, exam_date: examDate || null,
    }).select().single()
    if (data) { setPlans(prev => [data, ...prev]); showToast('💾', 'Plano salvo!') }
    setSavingPlan(false)
  }

  async function deletePlan(id: string) {
    await supabase.from('study_plans').delete().eq('id', id)
    setPlans(prev => prev.filter(p => p.id !== id))
    if (selectedPlan?.id === id) setSelectedPlan(null)
    showToast('🗑️', 'Plano excluido')
  }

  async function sendToPlanner(plan: StudyPlan) {
    if (!profile) return
    // Extrai semanas do texto e cria tarefas no planner
    const lines = plan.content.split('\n').filter(l => l.trim())
    const tasks: any[] = []
    let currentWeekOffset = 0

    lines.forEach(line => {
      const weekMatch = line.match(/semana\s+(\d+)/i)
      if (weekMatch) { currentWeekOffset = (parseInt(weekMatch[1]) - 1) * 7 }

      // Detecta linhas que parecem tarefas de estudo (dias da semana)
      const dayMatch = line.match(/(seg|ter|qua|qui|sex|sab|dom)[^:]*:\s*(.+)/i)
      if (dayMatch) {
        const dayMap: Record<string, number> = { seg:0,ter:1,qua:2,qui:3,sex:4,sab:5,dom:6 }
        const dayKey  = dayMatch[1].toLowerCase().slice(0,3)
        const content = dayMatch[2].slice(0, 100)
        const dayOff  = dayMap[dayKey] ?? 0
        const dueDate = format(
          new Date(Date.now() + (currentWeekOffset + dayOff) * 86400000),
          'yyyy-MM-dd'
        )
        tasks.push({ user_id: profile.id, title: content, category: 'estudos', due_date: dueDate, xp_reward: 60, done: false })
      }
    })

    if (tasks.length === 0) {
      showToast('⚠️', 'Nao foi possivel extrair tarefas do plano. Verifique o formato.')
      return
    }

    const { error } = await supabase.from('tasks').insert(tasks.slice(0, 30))
    if (!error) showToast('📅', `${Math.min(tasks.length, 30)} tarefas enviadas para o Planner!`)
    else showToast('❌', 'Erro ao enviar para o planner')
  }

  function copyText(text: string) {
    navigator.clipboard.writeText(text)
    setCopied(true); setTimeout(() => setCopied(false), 2000)
  }

  const DAYS = ['Seg','Ter','Qua','Qui','Sex','Sab','Dom']

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-9 h-9 bg-brand-600/20 border border-brand-600/30 rounded-xl flex items-center justify-center">
          <Sparkles size={18} className="text-brand-400"/>
        </div>
        <div>
          <h1 className="text-xl font-semibold text-gray-100">IA — Plano de Estudos</h1>
          <p className="text-gray-500 text-sm">Plano personalizado gerado e salvo pelo Claude</p>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* Form (3 cols) */}
        <div className="col-span-3 space-y-4">
          <div className="card">
            <p className="section-title">Configurar plano</p>
            <div className="space-y-4">
              <div>
                <label className="text-xs text-gray-500 mb-1.5 block">Data da prova</label>
                <input className="input" type="date" value={examDate} onChange={e => setExamDate(e.target.value)}/>
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1.5 block">Horas por dia</label>
                <select className="input" value={hoursDay} onChange={e => setHoursDay(e.target.value)}>
                  {['1','2','3','4','5','6','8','10'].map(h => <option key={h} value={h}>{h}h por dia</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-2 block">Dias de estudo</label>
                <div className="flex gap-1 flex-wrap">
                  {DAYS.map(d => (
                    <button key={d} type="button"
                      onClick={() => setStudyDays(prev => prev.includes(d) ? prev.filter(x=>x!==d) : [...prev,d])}
                      className={`px-2 py-1 rounded text-xs font-medium transition-all ${
                        studyDays.includes(d) ? 'bg-brand-600 text-white' : 'bg-dark-700 text-gray-500'
                      }`}>{d}</button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1.5 block">Modo de estudo</label>
                <div className="space-y-1.5">
                  {([
                    { key: 'equilibrado', label: 'Equilibrado', desc: 'Conteudo + questoes balanceados' },
                    { key: 'intensivo',   label: 'Intensivo',   desc: 'Foco profundo por materia' },
                    { key: 'revisao',     label: 'Revisao',     desc: 'Mais questoes e simulados' },
                  ] as const).map(m => (
                    <button key={m.key} onClick={() => setFocusMode(m.key)}
                      className={`w-full text-left p-2.5 rounded-lg border transition-all ${
                        focusMode === m.key ? 'border-brand-600/60 bg-brand-600/10' : 'border-dark-600 bg-dark-750 hover:border-dark-500'
                      }`}>
                      <p className={`text-xs font-medium ${focusMode === m.key ? 'text-brand-300' : 'text-gray-300'}`}>{m.label}</p>
                      <p className="text-[10px] text-gray-600">{m.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-2 block">Priorizar materias fracas</label>
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {subjects.map(s => {
                    const acc = s.questions_total > 0 ? Math.round(s.questions_correct/s.questions_total*100) : 0
                    return (
                      <label key={s.id} className="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" checked={weakSubs.includes(s.name)}
                          onChange={() => setWeakSubs(prev => prev.includes(s.name) ? prev.filter(x=>x!==s.name) : [...prev,s.name])}
                          className="accent-brand-600"/>
                        <span className="text-xs text-gray-300 flex-1">{s.name}</span>
                        {acc > 0 && <span className={`text-[10px] ${acc >= 70 ? 'text-green-500' : 'text-red-400'}`}>{acc}%</span>}
                      </label>
                    )
                  })}
                  {subjects.length === 0 && <p className="text-xs text-gray-600">Adicione materias primeiro</p>}
                </div>
              </div>
              <button onClick={generatePlan} disabled={loading}
                className="btn-primary w-full flex items-center justify-center gap-2">
                {loading ? <Loader2 size={14} className="animate-spin"/> : <Sparkles size={14}/>}
                Gerar plano com IA
              </button>
            </div>
          </div>

          {/* Planos salvos */}
          {plans.length > 0 && (
            <div className="card">
              <p className="section-title">Planos salvos</p>
              <div className="space-y-2">
                {plans.map(p => (
                  <div key={p.id}
                    className={`p-2.5 rounded-lg border cursor-pointer transition-all ${
                      selectedPlan?.id === p.id ? 'border-brand-600/60 bg-brand-600/10' : 'border-dark-600 bg-dark-750 hover:border-dark-500'
                    }`}
                    onClick={() => { setSelectedPlan(p); setResult(p.content) }}>
                    <div className="flex items-start gap-2">
                      <BookOpen size={12} className="text-brand-400 mt-0.5 shrink-0"/>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-gray-200 truncate">{p.title}</p>
                        <p className="text-[10px] text-gray-600">
                          {format(new Date(p.created_at), 'dd/MM/yyyy')}
                          {p.exam_date && ` · prova ${format(new Date(p.exam_date + 'T12:00'), 'dd/MM')}`}
                        </p>
                      </div>
                      <button onClick={e => { e.stopPropagation(); deletePlan(p.id) }}
                        className="text-dark-500 hover:text-red-400 transition-colors shrink-0">
                        <Trash2 size={11}/>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Resultado (9 cols) */}
        <div className="col-span-9">
          <div className="card h-full flex flex-col min-h-[600px]">
            {/* Header do resultado */}
            <div className="flex items-center gap-3 mb-4 flex-wrap">
              {result && !loading && (
                <>
                  <input
                    className="input flex-1 min-w-48 py-1.5 text-sm"
                    placeholder="Titulo do plano..."
                    value={planTitle}
                    onChange={e => setPlanTitle(e.target.value)}
                  />
                  <button onClick={savePlan} disabled={savingPlan || !planTitle.trim()}
                    className="btn-ghost py-1.5 px-3 flex items-center gap-1.5 text-xs text-green-400 border-green-800/40 hover:bg-green-900/20">
                    <Save size={13}/> {savingPlan ? 'Salvando...' : 'Salvar'}
                  </button>
                  <button onClick={() => copyText(result)}
                    className="btn-ghost py-1.5 px-3 flex items-center gap-1.5 text-xs">
                    {copied ? <><Check size={13} className="text-green-400"/> Copiado</> : <><Copy size={13}/> Copiar</>}
                  </button>
                  {selectedPlan && (
                    <button
                      onClick={() => sendToPlanner(selectedPlan)}
                      className="btn-primary py-1.5 px-3 flex items-center gap-1.5 text-xs">
                      <ArrowRight size={13}/> Enviar ao Planner
                    </button>
                  )}
                  {!selectedPlan && result && (
                    <button
                      onClick={async () => {
                        if (!planTitle.trim()) { showToast('⚠️','Salve o plano primeiro!'); return }
                        await savePlan()
                        // Após salvar, busca o plano recém-criado
                        const { data } = await supabase.from('study_plans').select('*').eq('user_id', profile!.id)
                          .order('created_at', { ascending: false }).limit(1).single()
                        if (data) { setSelectedPlan(data); sendToPlanner(data) }
                      }}
                      className="btn-primary py-1.5 px-3 flex items-center gap-1.5 text-xs">
                      <ArrowRight size={13}/> Salvar e enviar ao Planner
                    </button>
                  )}
                </>
              )}
              {!result && !loading && (
                <p className="section-title mb-0 text-gray-600">Resultado aparecera aqui</p>
              )}
              {loading && <p className="section-title mb-0 text-brand-500">Gerando plano...</p>}
            </div>

            {/* Conteúdo */}
            {loading && (
              <div className="flex-1 flex flex-col items-center justify-center gap-4">
                <div className="relative">
                  <div className="w-14 h-14 border-2 border-brand-600 border-t-transparent rounded-full animate-spin"/>
                  <Sparkles size={18} className="text-brand-400 absolute inset-0 m-auto"/>
                </div>
                <div className="text-center">
                  <p className="text-gray-400 text-sm">Claude esta criando seu plano personalizado...</p>
                  <p className="text-gray-600 text-xs mt-1">Isso pode levar alguns segundos</p>
                </div>
              </div>
            )}

            {!loading && !result && (
              <div className="flex-1 flex flex-col items-center justify-center text-center">
                <Calendar size={48} className="text-dark-600 mb-4"/>
                <p className="text-gray-500 text-sm">Configure seu perfil ao lado e clique em</p>
                <p className="text-brand-400 text-sm font-medium">"Gerar plano com IA"</p>
                <p className="text-gray-600 text-xs mt-3 max-w-sm">
                  O Claude vai analisar suas materias, progresso e disponibilidade para criar um cronograma personalizado.
                </p>
              </div>
            )}

            {!loading && result && (
              <div className="flex-1 overflow-y-auto">
                <pre className="whitespace-pre-wrap text-sm text-gray-300 font-sans leading-relaxed">
                  {result}
                </pre>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
