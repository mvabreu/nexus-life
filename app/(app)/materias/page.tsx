'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useStore } from '@/lib/store'
import { Subject } from '@/lib/types'
import { Plus, Trash2 } from 'lucide-react'

const COLORS = ['#7C3AED','#3B82F6','#10B981','#F59E0B','#EF4444','#EC4899','#14B8A6','#F97316','#8B5CF6','#06B6D4']

export default function MateriasPage() {
  const { profile, showToast } = useStore()
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [form, setForm] = useState({ name:'', color: COLORS[0], target_hours:'20' })

  useEffect(() => { if (profile?.id) load() }, [profile?.id])

  async function load() {
    const { data } = await supabase.from('subjects').select('*').eq('user_id', profile!.id).order('name')
    setSubjects(data ?? [])
  }

  async function addSubject(e: React.FormEvent) {
    e.preventDefault()
    if (!profile) return
    const { data } = await supabase.from('subjects').insert({
      user_id: profile.id, name: form.name, color: form.color,
      target_hours: Number(form.target_hours),
    }).select().single()
    if (data) setSubjects(prev => [...prev, data])
    setForm(f => ({ ...f, name: '' }))
    showToast('📚', 'Materia adicionada!')
  }

  async function deleteSubject(id: string) {
    await supabase.from('subjects').delete().eq('id', id)
    setSubjects(prev => prev.filter(s => s.id !== id))
  }

  async function addHours(sub: Subject, hours: number) {
    const newH = Math.max(0, Number(sub.studied_hours) + hours)
    await supabase.from('subjects').update({ studied_hours: newH }).eq('id', sub.id)
    setSubjects(prev => prev.map(s => s.id === sub.id ? { ...s, studied_hours: newH } : s))
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-xl font-semibold text-gray-100 mb-1">Materias do Concurso</h1>
      <p className="text-gray-500 text-sm mb-6">Acompanhe horas e desempenho por disciplina</p>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="card text-center"><p className="text-2xl font-bold text-brand-400">{subjects.length}</p><p className="text-xs text-gray-500 mt-1">materias</p></div>
        <div className="card text-center"><p className="text-2xl font-bold text-green-400">{Math.round(subjects.reduce((a,s)=>a+Number(s.studied_hours),0))}h</p><p className="text-xs text-gray-500 mt-1">total estudado</p></div>
        <div className="card text-center">
          <p className="text-2xl font-bold text-violet-400">
            {subjects.length > 0 ? Math.round(subjects.reduce((a,s)=>a+(s.questions_total>0?(s.questions_correct/s.questions_total)*100:0),0)/subjects.length) : 0}%
          </p>
          <p className="text-xs text-gray-500 mt-1">acerto medio</p>
        </div>
      </div>

      <form onSubmit={addSubject} className="card mb-6">
        <p className="section-title">Nova materia</p>
        <div className="flex gap-3 flex-wrap items-end">
          <div className="flex-1 min-w-48">
            <label className="text-xs text-gray-500 mb-1 block">Nome</label>
            <input className="input" placeholder="Ex: Direito Constitucional" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required/>
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Meta (h)</label>
            <input className="input w-24" type="number" min="1" value={form.target_hours} onChange={e=>setForm({...form,target_hours:e.target.value})}/>
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-2 block">Cor</label>
            <div className="flex gap-1.5">
              {COLORS.map(c => (
                <button key={c} type="button" onClick={()=>setForm({...form,color:c})}
                  className={`w-5 h-5 rounded-full transition-all ${form.color===c?'ring-2 ring-offset-2 ring-offset-dark-800 ring-gray-300 scale-110':''}`}
                  style={{background:c}}/>
              ))}
            </div>
          </div>
          <button type="submit" className="btn-primary flex items-center gap-2"><Plus size={15}/> Adicionar</button>
        </div>
      </form>

      <div className="grid grid-cols-2 gap-4">
        {subjects.map(s => {
          const pct = s.target_hours > 0 ? Math.min(Math.round((Number(s.studied_hours)/s.target_hours)*100),100) : 0
          const acc = s.questions_total > 0 ? Math.round((s.questions_correct/s.questions_total)*100) : 0
          return (
            <div key={s.id} className="card-hover">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full shrink-0" style={{background:s.color}}/>
                  <p className="font-medium text-gray-200 text-sm">{s.name}</p>
                </div>
                <button onClick={()=>deleteSubject(s.id)} className="text-dark-500 hover:text-red-400 transition-colors"><Trash2 size={13}/></button>
              </div>
              <div className="mb-3">
                <div className="flex justify-between text-xs text-gray-500 mb-1">
                  <span>{Number(s.studied_hours).toFixed(1)}h estudadas</span>
                  <span>meta: {s.target_hours}h</span>
                </div>
                <div className="h-2 bg-dark-700 rounded-full overflow-hidden">
                  <div className="h-full rounded-full transition-all" style={{width:`${pct}%`,background:s.color}}/>
                </div>
              </div>
              <div className="flex items-center justify-between text-xs mb-3">
                <span className="text-gray-500">Acerto: <span className={`font-medium ${acc>=70?'text-green-400':acc>=50?'text-yellow-400':'text-red-400'}`}>{acc}%</span></span>
                <span className="text-gray-600">{pct}% da meta</span>
              </div>
              <div className="flex gap-1.5">
                <button onClick={()=>addHours(s,-0.5)} className="btn-ghost flex-1 py-1 text-xs">-30min</button>
                <button onClick={()=>addHours(s,0.5)} className="btn-primary flex-1 py-1 text-xs">+30min</button>
                <button onClick={()=>addHours(s,1)} className="btn-primary flex-1 py-1 text-xs">+1h</button>
              </div>
            </div>
          )
        })}
        {subjects.length === 0 && (
          <div className="col-span-2 card text-center py-12 text-gray-600">
            <p className="text-4xl mb-3">📚</p><p>Adicione suas materias acima</p>
          </div>
        )}
      </div>
    </div>
  )
}
