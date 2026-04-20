'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useStore } from '@/lib/store'
import { Workout, Exercise } from '@/lib/types'
import { format } from 'date-fns'
import { Plus, Check, Trash2 } from 'lucide-react'

const WORKOUT_TYPES = ['musculacao','cardio','yoga','outro'] as const
const TYPE_ICONS: Record<string, string> = {
  musculacao:'💪', cardio:'🏃', yoga:'🧘', outro:'🏅'
}

export default function FitnessPage() {
  const { profile, addXP, showToast } = useStore()
  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [form, setForm] = useState({ name:'', workout_type:'musculacao', duration_min:'', calories_burned:'' })
  const [exForm, setExForm] = useState({ name:'', sets:'3', reps:'12', weight_kg:'0' })
  const [selectedWorkout, setSelectedWorkout] = useState<string | null>(null)
  const today = format(new Date(), 'yyyy-MM-dd')

  useEffect(() => { if (profile?.id) load() }, [profile?.id])

  async function load() {
    const { data } = await supabase
      .from('workouts')
      .select('*, exercises(*)')
      .eq('user_id', profile!.id)
      .eq('workout_date', today)
      .order('created_at')
    setWorkouts(data ?? [])
  }

  async function addWorkout(e: React.FormEvent) {
    if (!profile) return
    e.preventDefault()
    const { data } = await supabase.from('workouts').insert({
      user_id: profile!.id,
      name: form.name,
      workout_type: form.workout_type,
      duration_min: Number(form.duration_min) || 0,
      calories_burned: Number(form.calories_burned) || 0,
      workout_date: today,
    }).select('*, exercises(*)').single()
    if (data) setWorkouts(prev => [...prev, data])
    setForm({ name:'', workout_type:'musculacao', duration_min:'', calories_burned:'' })
    showToast('🏋️', 'Treino adicionado!')
  }

  async function addExercise(e: React.FormEvent) {
    if (!profile) return
    e.preventDefault()
    if (!selectedWorkout) return
    const { data } = await supabase.from('exercises').insert({
      workout_id: selectedWorkout,
      name: exForm.name,
      sets: Number(exForm.sets),
      reps: Number(exForm.reps),
      weight_kg: Number(exForm.weight_kg),
    }).select().single()
    if (data) {
      setWorkouts(prev => prev.map(w =>
        w.id === selectedWorkout
          ? { ...w, exercises: [...(w.exercises ?? []), data] }
          : w
      ))
    }
    setExForm({ name:'', sets:'3', reps:'12', weight_kg:'0' })
    showToast('✅', 'Exercício adicionado!')
  }

  async function toggleExercise(workoutId: string, ex: Exercise) {
    const done = !ex.done
    await supabase.from('exercises').update({ done }).eq('id', ex.id)
    setWorkouts(prev => prev.map(w =>
      w.id === workoutId
        ? { ...w, exercises: (w.exercises ?? []).map(e => e.id === ex.id ? { ...e, done } : e) }
        : w
    ))
    if (done) showToast('💪', `${ex.name} concluído! +15 XP`)
  }

  async function toggleWorkout(workout: Workout) {
    const done = !workout.done
    await supabase.from('workouts').update({ done }).eq('id', workout.id)
    setWorkouts(prev => prev.map(w => w.id === workout.id ? { ...w, done } : w))
    if (done) {
      await addXP(80)
      showToast('🏆', `Treino concluído! +80 XP`)
    }
  }

  async function deleteWorkout(id: string) {
    await supabase.from('workouts').delete().eq('id', id)
    setWorkouts(prev => prev.filter(w => w.id !== id))
  }

  const totalMin = workouts.filter(w => w.done).reduce((a, w) => a + w.duration_min, 0)
  const totalCal = workouts.filter(w => w.done).reduce((a, w) => a + w.calories_burned, 0)
  const doneCount = workouts.filter(w => w.done).length

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-xl font-semibold text-gray-100 mb-1">Fitness & Treinos</h1>
      <p className="text-gray-400 text-sm mb-6">Corpo são, mente sã — e mais energia para estudar</p>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="card text-center">
          <p className="text-2xl font-semibold text-green-500">{totalMin} min</p>
          <p className="text-xs text-gray-400 mt-1">exercício hoje</p>
        </div>
        <div className="card text-center">
          <p className="text-2xl font-semibold text-red-400">{totalCal} kcal</p>
          <p className="text-xs text-gray-400 mt-1">queimadas</p>
        </div>
        <div className="card text-center">
          <p className="text-2xl font-semibold text-brand-600">{doneCount}/{workouts.length}</p>
          <p className="text-xs text-gray-400 mt-1">treinos concluídos</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Lista de treinos */}
        <div className="col-span-2 space-y-4">
          {workouts.length === 0 && (
            <div className="card text-center py-12 text-gray-400">
              <p className="text-4xl mb-3">🏋️</p>
              <p>Nenhum treino hoje. Adicione um!</p>
            </div>
          )}

          {workouts.map(w => (
            <div
              key={w.id}
              className={`card ${w.done ? 'border-green-200 bg-green-50' : ''}`}
            >
              {/* Header do treino */}
              <div className="flex items-center gap-3 mb-3">
                <span className="text-2xl">{TYPE_ICONS[w.workout_type]}</span>
                <div className="flex-1">
                  <p className="font-medium text-gray-100">{w.name}</p>
                  <p className="text-xs text-gray-400">{w.duration_min} min · {w.calories_burned} kcal</p>
                </div>
                <button
                  onClick={() => setSelectedWorkout(selectedWorkout === w.id ? null : w.id)}
                  className="text-xs text-brand-500 hover:text-brand-700 px-2 py-1 rounded bg-brand-50"
                >
                  {selectedWorkout === w.id ? 'Fechar' : '+ Exercício'}
                </button>
                <button
                  onClick={() => toggleWorkout(w)}
                  className={`w-7 h-7 rounded-full border-2 flex items-center justify-center transition-all ${
                    w.done ? 'bg-green-500 border-green-500 text-white' : 'border-gray-300 hover:border-green-400'
                  }`}
                >
                  {w.done && <Check size={12} />}
                </button>
                <button onClick={() => deleteWorkout(w.id)} className="text-gray-200 hover:text-red-400">
                  <Trash2 size={13} />
                </button>
              </div>

              {/* Exercícios */}
              {(w.exercises ?? []).length > 0 && (
                <div className="space-y-1 mb-3">
                  {(w.exercises ?? []).map(ex => (
                    <div
                      key={ex.id}
                      onClick={() => toggleExercise(w.id, ex)}
                      className={`flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer transition-all ${
                        ex.done ? 'bg-green-100' : 'bg-dark-750 hover:bg-dark-700'
                      }`}
                    >
                      <div className={`w-4 h-4 rounded border flex items-center justify-center ${
                        ex.done ? 'bg-green-500 border-green-500 text-white' : 'border-gray-300'
                      }`}>
                        {ex.done && <Check size={10} />}
                      </div>
                      <p className={`flex-1 text-sm ${ex.done ? 'line-through text-gray-400' : 'text-gray-500'}`}>
                        {ex.name}
                      </p>
                      <p className="text-xs text-gray-400">
                        {ex.sets}x{ex.reps} {ex.weight_kg > 0 ? `· ${ex.weight_kg}kg` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Form de exercício */}
              {selectedWorkout === w.id && (
                <form onSubmit={addExercise} className="border-t border-dark-700 pt-3 mt-2">
                  <div className="grid grid-cols-4 gap-2">
                    <input className="input col-span-2" placeholder="Exercício" value={exForm.name} onChange={e => setExForm({...exForm, name: e.target.value})} required />
                    <input className="input" type="number" placeholder="Séries" value={exForm.sets} onChange={e => setExForm({...exForm, sets: e.target.value})} />
                    <input className="input" type="number" placeholder="Reps" value={exForm.reps} onChange={e => setExForm({...exForm, reps: e.target.value})} />
                  </div>
                  <div className="flex gap-2 mt-2">
                    <input className="input flex-1" type="number" step="0.5" placeholder="Peso (kg)" value={exForm.weight_kg} onChange={e => setExForm({...exForm, weight_kg: e.target.value})} />
                    <button type="submit" className="btn-primary px-4">Adicionar</button>
                  </div>
                </form>
              )}
            </div>
          ))}
        </div>

        {/* Form novo treino */}
        <div>
          <form onSubmit={addWorkout} className="card">
            <h2 className="font-medium text-gray-100 mb-4">Novo treino</h2>
            <div className="space-y-3">
              <input className="input" placeholder="Nome do treino" value={form.name} onChange={e => setForm({...form, name: e.target.value})} required />
              <select className="input" value={form.workout_type} onChange={e => setForm({...form, workout_type: e.target.value})}>
                {WORKOUT_TYPES.map(t => <option key={t} value={t}>{TYPE_ICONS[t]} {t}</option>)}
              </select>
              <input className="input" type="number" placeholder="Duração (min)" value={form.duration_min} onChange={e => setForm({...form, duration_min: e.target.value})} />
              <input className="input" type="number" placeholder="Calorias queimadas" value={form.calories_burned} onChange={e => setForm({...form, calories_burned: e.target.value})} />
              <button type="submit" className="btn-primary w-full flex items-center justify-center gap-2">
                <Plus size={16} /> Criar treino
              </button>
            </div>
          </form>

          {/* Dica */}
          <div className="card mt-4 bg-brand-50 border-brand-200">
            <p className="text-xs font-medium text-brand-700 mb-2">💡 Dica do dia</p>
            <p className="text-xs text-brand-600">
              Exercitar-se regularmente melhora a memória e a concentração em até 20%. Seu cérebro agradece!
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
