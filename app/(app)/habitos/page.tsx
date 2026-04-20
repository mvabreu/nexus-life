'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useStore } from '@/lib/store'
import { Habit } from '@/lib/types'
import { format } from 'date-fns'
import { Plus, Flame, Trash2 } from 'lucide-react'

const ICONS = ['🧠','📚','💪','💧','🏃','🥗','😴','✍️','🎯','🧘','🚫','📖']

export default function HabitosPage() {
  const { profile, addXP, showToast } = useStore()
  const [habits, setHabits] = useState<Habit[]>([])
  const [name, setName]     = useState('')
  const [icon, setIcon]     = useState('🧠')
  const [desc, setDesc]     = useState('')
  const today               = format(new Date(), 'yyyy-MM-dd')

  useEffect(() => { if (profile?.id) load() }, [profile?.id])

  async function load() {
    const [{ data: h }, { data: logs }] = await Promise.all([
      supabase.from('habits').select('*').eq('user_id', profile!.id).order('created_at'),
      supabase.from('habit_logs').select('habit_id').eq('user_id', profile!.id).eq('completed_at', today),
    ])
    const logSet = new Set((logs ?? []).map((l: { habit_id: string }) => l.habit_id))
    setHabits((h ?? []).map((hb: Habit) => ({ ...hb, completed_today: logSet.has(hb.id) })))
  }

  async function addHabit(e: React.FormEvent) {
    e.preventDefault()
    if (!profile || !name.trim()) return
    const { data } = await supabase.from('habits').insert({
      user_id: profile!.id, name: name.trim(), icon, description: desc
    }).select().single()
    if (data) setHabits(prev => [...prev, { ...data, completed_today: false }])
    setName(''); setDesc('')
    showToast('🎯', 'Hábito criado!')
  }

  async function toggleHabit(habit: Habit) {
    if (habit.completed_today) {
      await supabase.from('habit_logs')
        .delete()
        .eq('habit_id', habit.id)
        .eq('completed_at', today)
      setHabits(prev => prev.map(h =>
        h.id === habit.id ? { ...h, completed_today: false, current_streak: Math.max(0, h.current_streak - 1) } : h
      ))
    } else {
      await supabase.from('habit_logs').insert({ habit_id: habit.id, user_id: profile!.id, completed_at: today })
      const newStreak = habit.current_streak + 1
      const bestStreak = Math.max(habit.best_streak, newStreak)
      await supabase.from('habits').update({ current_streak: newStreak, best_streak: bestStreak }).eq('id', habit.id)
      setHabits(prev => prev.map(h =>
        h.id === habit.id ? { ...h, completed_today: true, current_streak: newStreak, best_streak: bestStreak } : h
      ))
      await addXP(habit.xp_reward)
      showToast(habit.icon, `${habit.name} concluído! 🔥 ${newStreak} dias`)
    }
  }

  async function deleteHabit(id: string) {
    await supabase.from('habits').delete().eq('id', id)
    setHabits(prev => prev.filter(h => h.id !== id))
  }

  const done  = habits.filter(h => h.completed_today).length
  const total = habits.length

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-xl font-semibold text-gray-100 mb-1">Hábitos Diários</h1>
      <p className="text-gray-400 text-sm mb-6">Construa sua rotina vencedora, um dia de cada vez</p>

      {/* Score */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="card text-center">
          <p className="text-2xl font-semibold text-green-500">{done}/{total}</p>
          <p className="text-xs text-gray-400 mt-1">concluídos hoje</p>
        </div>
        <div className="card text-center">
          <p className="text-2xl font-semibold text-amber-500">
            {habits.reduce((m, h) => Math.max(m, h.current_streak), 0)}
          </p>
          <p className="text-xs text-gray-400 mt-1">maior sequência ativa</p>
        </div>
        <div className="card text-center">
          <p className="text-2xl font-semibold text-brand-600">
            {total > 0 ? Math.round((done / total) * 100) : 0}%
          </p>
          <p className="text-xs text-gray-400 mt-1">taxa de conclusão</p>
        </div>
      </div>

      {/* Formulário */}
      <form onSubmit={addHabit} className="card mb-6">
        <h2 className="font-medium text-gray-100 mb-4">Novo hábito</h2>
        <div className="flex flex-wrap gap-1 mb-3">
          {ICONS.map(ic => (
            <button
              key={ic}
              type="button"
              onClick={() => setIcon(ic)}
              className={`w-8 h-8 rounded-lg text-lg flex items-center justify-center transition-all ${
                icon === ic ? 'bg-brand-100 ring-2 ring-brand-500' : 'bg-dark-750 hover:bg-dark-700'
              }`}
            >{ic}</button>
          ))}
        </div>
        <div className="flex gap-3">
          <input className="input flex-1" placeholder="Nome do hábito" value={name} onChange={e => setName(e.target.value)} required />
          <input className="input flex-1" placeholder="Descrição (opcional)" value={desc} onChange={e => setDesc(e.target.value)} />
          <button type="submit" className="btn-primary flex items-center gap-2">
            <Plus size={16} /> Criar
          </button>
        </div>
      </form>

      {/* Grade de hábitos */}
      <div className="grid grid-cols-2 gap-4">
        {habits.map(h => (
          <div
            key={h.id}
            onClick={() => toggleHabit(h)}
            className={`card cursor-pointer transition-all hover:shadow-md ${
              h.completed_today ? 'border-green-300 bg-green-50' : 'hover:border-brand-200'
            }`}
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-3">
                <span className="text-2xl">{h.icon}</span>
                <div>
                  <p className="font-medium text-gray-100 text-sm">{h.name}</p>
                  {h.description && <p className="text-xs text-gray-400">{h.description}</p>}
                </div>
              </div>
              <button
                onClick={e => { e.stopPropagation(); deleteHabit(h.id) }}
                className="text-gray-200 hover:text-red-400 transition-colors"
              >
                <Trash2 size={13} />
              </button>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1 text-amber-500">
                <Flame size={14} />
                <span className="text-sm font-medium">{h.current_streak} dias</span>
              </div>
              <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
                h.completed_today ? 'bg-green-500 border-green-500 text-white' : 'border-gray-300'
              }`}>
                {h.completed_today && <span className="text-xs font-bold">✓</span>}
              </div>
            </div>

            {/* Mini barra de progresso (meta: 30 dias) */}
            <div className="mt-2 h-1 bg-dark-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-400 rounded-full"
                style={{ width: `${Math.min((h.current_streak / 30) * 100, 100)}%` }}
              />
            </div>
            <p className="text-[10px] text-gray-500 mt-0.5">meta: 30 dias — melhor: {h.best_streak}</p>
          </div>
        ))}

        {habits.length === 0 && (
          <div className="col-span-2 card text-center py-12 text-gray-400">
            <p className="text-4xl mb-3">🎯</p>
            <p>Nenhum hábito ainda. Crie o primeiro acima!</p>
          </div>
        )}
      </div>
    </div>
  )
}
