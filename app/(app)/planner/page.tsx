'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useStore } from '@/lib/store'
import { Task } from '@/lib/types'
import { format, startOfWeek, addDays, isSameDay, isToday } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { Plus } from 'lucide-react'

const CAT_COLORS: Record<string, string> = {
  urgente: 'bg-red-100 text-red-700 border-red-200',
  estudos: 'bg-purple-100 text-purple-700 border-purple-200',
  saude:   'bg-green-100 text-green-700 border-green-200',
  casa:    'bg-blue-100 text-blue-700 border-blue-200',
  pessoal: 'bg-dark-700 text-gray-400 border-dark-600',
}

export default function PlannerPage() {
  const { profile, showToast } = useStore()
  const [tasks, setTasks] = useState<Task[]>([])
  const [form, setForm]   = useState({ title:'', category:'estudos', due_date: format(new Date(),'yyyy-MM-dd') })
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 })
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))

  useEffect(() => { if (profile?.id) load() }, [profile?.id])

  async function load() {
    const start = format(weekStart, 'yyyy-MM-dd')
    const end   = format(addDays(weekStart, 6), 'yyyy-MM-dd')
    const { data } = await supabase
      .from('tasks')
      .select('*')
      .eq('user_id', profile!.id)
      .gte('due_date', start)
      .lte('due_date', end)
      .order('due_date')
    setTasks(data ?? [])
  }

  async function addTask(e: React.FormEvent) {
    if (!profile) return
    e.preventDefault()
    const { data } = await supabase.from('tasks').insert({
      user_id: profile!.id,
      title: form.title,
      category: form.category,
      due_date: form.due_date,
      xp_reward: form.category === 'estudos' ? 60 : 30,
    }).select().single()
    if (data) setTasks(prev => [...prev, data])
    setForm(f => ({ ...f, title: '' }))
    showToast('📅', 'Evento adicionado ao planner!')
  }

  async function toggleTask(task: Task) {
    const done = !task.done
    await supabase.from('tasks').update({ done }).eq('id', task.id)
    setTasks(prev => prev.map(t => t.id === task.id ? { ...t, done } : t))
  }

  const dayTasks = (day: Date) =>
    tasks.filter(t => t.due_date && isSameDay(new Date(t.due_date + 'T12:00'), day))

  const totalTasks = tasks.length
  const doneTasks  = tasks.filter(t => t.done).length
  const studyTasks = tasks.filter(t => t.category === 'estudos').length

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <h1 className="text-xl font-semibold text-gray-100 mb-1">Planner Semanal</h1>
      <p className="text-gray-400 text-sm mb-6">
        {format(weekStart, "dd 'de' MMMM", { locale: ptBR })} —{' '}
        {format(addDays(weekStart, 6), "dd 'de' MMMM", { locale: ptBR })}
      </p>

      {/* Resumo */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="card text-center">
          <p className="text-2xl font-semibold text-brand-600">{doneTasks}/{totalTasks}</p>
          <p className="text-xs text-gray-400 mt-1">concluídas esta semana</p>
        </div>
        <div className="card text-center">
          <p className="text-2xl font-semibold text-purple-500">{studyTasks}</p>
          <p className="text-xs text-gray-400 mt-1">tarefas de estudo</p>
        </div>
        <div className="card text-center">
          <p className="text-2xl font-semibold text-green-500">
            {totalTasks > 0 ? Math.round((doneTasks/totalTasks)*100) : 0}%
          </p>
          <p className="text-xs text-gray-400 mt-1">taxa de conclusão</p>
        </div>
      </div>

      {/* Grid semanal */}
      <div className="grid grid-cols-7 gap-3 mb-6">
        {days.map(day => {
          const dt = dayTasks(day)
          const todayDay = isToday(day)
          return (
            <div key={day.toISOString()} className={`rounded-xl border overflow-hidden ${
              todayDay ? 'border-brand-400 shadow-md shadow-brand-100' : 'border-dark-700 bg-dark-800'
            }`}>
              <div className={`px-2 py-2 text-center ${todayDay ? 'bg-brand-600 text-white' : 'bg-dark-750'}`}>
                <p className="text-[10px] font-medium uppercase">
                  {format(day, 'EEE', { locale: ptBR })}
                </p>
                <p className={`text-sm font-semibold ${todayDay ? 'text-white' : 'text-gray-500'}`}>
                  {format(day, 'dd')}
                </p>
              </div>
              <div className="p-1.5 space-y-1 min-h-16">
                {dt.map(t => (
                  <div
                    key={t.id}
                    onClick={() => toggleTask(t)}
                    className={`px-2 py-1 rounded-md text-[10px] font-medium border cursor-pointer transition-all ${
                      t.done ? 'opacity-40 line-through ' : ''
                    }${CAT_COLORS[t.category]}`}
                  >
                    {t.title.length > 14 ? t.title.slice(0, 14) + '…' : t.title}
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      {/* Formulário */}
      <form onSubmit={addTask} className="card">
        <h2 className="font-medium text-gray-100 mb-4">Adicionar ao planner</h2>
        <div className="flex gap-3 flex-wrap">
          <input
            className="input flex-1 min-w-48"
            placeholder="Título..."
            value={form.title}
            onChange={e => setForm({...form, title: e.target.value})}
            required
          />
          <select
            className="input w-36"
            value={form.category}
            onChange={e => setForm({...form, category: e.target.value})}
          >
            <option value="estudos">📚 Estudos</option>
            <option value="saude">💪 Saúde</option>
            <option value="pessoal">👤 Pessoal</option>
            <option value="casa">🏠 Casa</option>
            <option value="urgente">🚨 Urgente</option>
          </select>
          <input
            className="input w-40"
            type="date"
            value={form.due_date}
            onChange={e => setForm({...form, due_date: e.target.value})}
          />
          <button type="submit" className="btn-primary flex items-center gap-2">
            <Plus size={16} /> Adicionar
          </button>
        </div>
      </form>

      {/* Lista da semana */}
      <div className="mt-6">
        <h2 className="font-medium text-gray-100 mb-3">Todas as tarefas da semana</h2>
        <div className="space-y-2">
          {tasks.length === 0 && (
            <div className="card text-center py-8 text-gray-400">Nenhuma tarefa nesta semana</div>
          )}
          {tasks.map(t => (
            <div
              key={t.id}
              onClick={() => toggleTask(t)}
              className={`card flex items-center gap-3 py-3 cursor-pointer transition-all hover:shadow-md ${t.done ? 'opacity-50' : ''}`}
            >
              <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                t.done ? 'bg-green-500 border-green-500 text-white' : 'border-gray-300'
              }`}>
                {t.done && <span className="text-[8px]">✓</span>}
              </div>
              <p className={`flex-1 text-sm ${t.done ? 'line-through text-gray-400' : 'text-gray-200'}`}>{t.title}</p>
              <span className={`badge ${CAT_COLORS[t.category]}`}>{t.category}</span>
              <p className="text-xs text-gray-400">
                {t.due_date && format(new Date(t.due_date + 'T12:00'), 'EEE dd/MM', { locale: ptBR })}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
