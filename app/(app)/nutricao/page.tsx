'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useStore } from '@/lib/store'
import { Meal, WaterLog } from '@/lib/types'
import { format } from 'date-fns'
import { Plus, Droplets } from 'lucide-react'

const MEAL_TYPES = ['cafe','almoco','lanche','jantar','ceia'] as const
const MEAL_LABELS: Record<string, string> = {
  cafe:'☀️ Café da manhã', almoco:'🌤️ Almoço',
  lanche:'🍎 Lanche', jantar:'🌙 Jantar', ceia:'⭐ Ceia'
}

export default function NutricaoPage() {
  const { profile, showToast } = useStore()
  const [meals, setMeals]     = useState<Meal[]>([])
  const [water, setWater]     = useState<WaterLog | null>(null)
  const [form, setForm]       = useState({ name:'', meal_type:'almoco', calories:'', protein:'', carbs:'', fat:'' })
  const today = format(new Date(), 'yyyy-MM-dd')

  useEffect(() => { if (profile?.id) load() }, [profile?.id])

  async function load() {
    const [{ data: m }, { data: w }] = await Promise.all([
      supabase.from('meals').select('*').eq('user_id', profile!.id).eq('eaten_at', today).order('created_at'),
      supabase.from('water_logs').select('*').eq('user_id', profile!.id).eq('log_date', today).single(),
    ])
    setMeals(m ?? [])
    setWater(w ?? { user_id: profile!.id, glasses: 0, log_date: today } as WaterLog)
  }

  async function addMeal(e: React.FormEvent) {
    if (!profile) return
    e.preventDefault()
    const { data } = await supabase.from('meals').insert({
      user_id: profile!.id,
      name: form.name, meal_type: form.meal_type,
      calories: Number(form.calories) || 0,
      protein:  Number(form.protein)  || 0,
      carbs:    Number(form.carbs)    || 0,
      fat:      Number(form.fat)      || 0,
      eaten_at: today,
    }).select().single()
    if (data) setMeals(prev => [...prev, data])
    setForm({ name:'', meal_type:'almoco', calories:'', protein:'', carbs:'', fat:'' })
    showToast('🍽️', 'Refeição registrada!')
  }

  async function updateWater(glasses: number) {
    const g = Math.max(0, Math.min(8, glasses))
    if (water?.id) {
      await supabase.from('water_logs').update({ glasses: g }).eq('id', water.id)
    } else {
      const { data } = await supabase.from('water_logs').insert({
        user_id: profile!.id, glasses: g, log_date: today
      }).select().single()
      if (data) setWater(data)
    }
    setWater(prev => prev ? { ...prev, glasses: g } : prev)
    if (g >= 8) showToast('💧', 'Meta de hidratação atingida!')
  }

  const totalCal  = meals.reduce((a, m) => a + m.calories, 0)
  const totalProt = meals.reduce((a, m) => a + Number(m.protein), 0)
  const totalCarb = meals.reduce((a, m) => a + Number(m.carbs), 0)
  const totalFat  = meals.reduce((a, m) => a + Number(m.fat), 0)

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-xl font-semibold text-gray-100 mb-1">Nutrição & Dieta</h1>
      <p className="text-gray-400 text-sm mb-6">Alimente seu corpo e sua mente</p>

      {/* Resumo calorias */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="card text-center col-span-1">
          <p className="text-2xl font-semibold text-orange-500">{totalCal}</p>
          <p className="text-xs text-gray-400 mt-1">kcal totais</p>
          <div className="mt-2 h-1.5 bg-dark-700 rounded-full overflow-hidden">
            <div className="h-full bg-orange-400 rounded-full" style={{ width: `${Math.min((totalCal/2200)*100, 100)}%` }} />
          </div>
          <p className="text-[10px] text-gray-500 mt-1">meta: 2.200</p>
        </div>
        {[
          { label: 'Proteína', val: totalProt, meta: 120, unit: 'g', color: 'bg-green-400' },
          { label: 'Carboidratos', val: totalCarb, meta: 250, unit: 'g', color: 'bg-yellow-400' },
          { label: 'Gorduras', val: totalFat, meta: 60, unit: 'g', color: 'bg-blue-400' },
        ].map(m => (
          <div key={m.label} className="card text-center">
            <p className="text-xl font-semibold text-gray-200">{m.val.toFixed(0)}{m.unit}</p>
            <p className="text-xs text-gray-400 mt-1">{m.label}</p>
            <div className="mt-2 h-1.5 bg-dark-700 rounded-full overflow-hidden">
              <div className={`h-full ${m.color} rounded-full`} style={{ width: `${Math.min((m.val/m.meta)*100, 100)}%` }} />
            </div>
            <p className="text-[10px] text-gray-500 mt-1">meta: {m.meta}{m.unit}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2 space-y-4">
          {/* Refeições */}
          {MEAL_TYPES.map(type => {
            const typeMeals = meals.filter(m => m.meal_type === type)
            return (
              <div key={type} className="card">
                <p className="font-medium text-gray-100 mb-2">{MEAL_LABELS[type]}</p>
                {typeMeals.length === 0
                  ? <p className="text-xs text-gray-500">Nenhum registro</p>
                  : typeMeals.map(m => (
                    <div key={m.id} className="flex items-center gap-3 py-1.5 border-b border-gray-50 last:border-0">
                      <p className="flex-1 text-sm text-gray-500">{m.name}</p>
                      <span className="text-xs text-orange-500 font-medium">{m.calories} kcal</span>
                      <span className="text-xs text-gray-400">P:{m.protein}g C:{m.carbs}g G:{m.fat}g</span>
                    </div>
                  ))
                }
              </div>
            )
          })}

          {/* Form */}
          <form onSubmit={addMeal} className="card">
            <h2 className="font-medium text-gray-100 mb-4">Registrar refeição</h2>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <input className="input" placeholder="Alimento" value={form.name} onChange={e => setForm({...form, name: e.target.value})} required />
              <select className="input" value={form.meal_type} onChange={e => setForm({...form, meal_type: e.target.value})}>
                {MEAL_TYPES.map(t => <option key={t} value={t}>{MEAL_LABELS[t].split(' ').slice(1).join(' ')}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-4 gap-2 mb-3">
              <input className="input" type="number" placeholder="Kcal" value={form.calories} onChange={e => setForm({...form, calories: e.target.value})} />
              <input className="input" type="number" placeholder="Proteína g" value={form.protein}  onChange={e => setForm({...form, protein:  e.target.value})} />
              <input className="input" type="number" placeholder="Carbo g"    value={form.carbs}    onChange={e => setForm({...form, carbs:    e.target.value})} />
              <input className="input" type="number" placeholder="Gordura g"  value={form.fat}      onChange={e => setForm({...form, fat:      e.target.value})} />
            </div>
            <button type="submit" className="btn-primary flex items-center gap-2">
              <Plus size={16} /> Registrar
            </button>
          </form>
        </div>

        {/* Hidratação */}
        <div className="space-y-4">
          <div className="card">
            <div className="flex items-center gap-2 mb-4">
              <Droplets size={18} className="text-blue-500" />
              <h2 className="font-medium text-gray-100">Hidratação</h2>
            </div>
            <p className="text-3xl font-semibold text-blue-500 text-center mb-1">{water?.glasses ?? 0} / 8</p>
            <p className="text-xs text-gray-400 text-center mb-4">copos hoje</p>
            <div className="grid grid-cols-4 gap-2 mb-4">
              {Array.from({ length: 8 }, (_, i) => (
                <button
                  key={i}
                  onClick={() => updateWater(i < (water?.glasses ?? 0) ? i : i + 1)}
                  className={`aspect-square rounded-lg border-2 text-lg flex items-center justify-center transition-all ${
                    i < (water?.glasses ?? 0)
                      ? 'bg-blue-100 border-blue-400 text-blue-600'
                      : 'bg-dark-750 border-dark-600 text-gray-500 hover:border-blue-300'
                  }`}
                >💧</button>
              ))}
            </div>
            <div className="flex gap-2">
              <button onClick={() => updateWater((water?.glasses ?? 0) - 1)} className="btn-ghost flex-1">-1</button>
              <button onClick={() => updateWater((water?.glasses ?? 0) + 1)} className="btn-primary flex-1">+1 copo</button>
            </div>
          </div>

          {/* Suplementos */}
          <div className="card">
            <h2 className="font-medium text-gray-100 mb-3">Suplementos</h2>
            {[
              { name: 'Vitamina D', time: 'Manhã', icon: '☀️' },
              { name: 'Ômega 3',    time: 'Almoço', icon: '🐟' },
              { name: 'Magnésio',   time: 'Noite',  icon: '🌙' },
              { name: 'Creatina',   time: 'Pós-treino', icon: '💊' },
            ].map(s => (
              <div key={s.name} className="flex items-center gap-2 py-2 border-b border-gray-50 last:border-0">
                <span>{s.icon}</span>
                <div className="flex-1">
                  <p className="text-sm text-gray-200">{s.name}</p>
                  <p className="text-xs text-gray-400">{s.time}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
