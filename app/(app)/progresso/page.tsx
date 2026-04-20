'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useStore } from '@/lib/store'
import { format, subDays, eachDayOfInterval } from 'date-fns'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, CartesianGrid } from 'recharts'
import { ptBR } from 'date-fns/locale'

export default function ProgressoPage() {
  const { profile } = useStore()
  const [studyData, setStudyData] = useState<{date:string; min:number}[]>([])
  const [heatmap, setHeatmap]     = useState<Record<string, number>>({})
  const [subjects, setSubjects]   = useState<{name:string; studied_hours:number; target_hours:number; questions_correct:number; questions_total:number}[]>([])
  const [weeklyXP, setWeeklyXP]   = useState<{day:string; xp:number}[]>([])

  useEffect(() => { if (profile?.id) load() }, [profile?.id])

  async function load() {
    const uid   = profile!.id
    const today = new Date()
    const start = format(subDays(today, 42), 'yyyy-MM-dd')

    const [{ data: sessions }, { data: subs }] = await Promise.all([
      supabase.from('study_sessions').select('session_date, duration_min, xp_earned').eq('user_id', uid).gte('session_date', start),
      supabase.from('subjects').select('name, studied_hours, target_hours, questions_correct, questions_total').eq('user_id', uid),
    ])

    // Heatmap: agrupa por dia
    const hm: Record<string, number> = {}
    ;(sessions ?? []).forEach((s: { session_date: string; duration_min: number }) => {
      hm[s.session_date] = (hm[s.session_date] ?? 0) + s.duration_min
    })
    setHeatmap(hm)

    // Gráfico da semana
    const last7 = eachDayOfInterval({ start: subDays(today, 6), end: today })
    setStudyData(last7.map(d => {
      const key = format(d, 'yyyy-MM-dd')
      return {
        date: format(d, 'EEE', { locale: ptBR }),
        min: Math.round((hm[key] ?? 0) / 60 * 10) / 10,
      }
    }))

    // XP por dia
    const xpByDay: Record<string, number> = {}
    ;(sessions ?? []).forEach((s: { session_date: string; xp_earned: number }) => {
      xpByDay[s.session_date] = (xpByDay[s.session_date] ?? 0) + s.xp_earned
    })
    setWeeklyXP(last7.map(d => ({
      day: format(d, 'dd/MM'),
      xp: xpByDay[format(d, 'yyyy-MM-dd')] ?? 0,
    })))

    setSubjects(subs ?? [])
  }

  // Heatmap: últimos 42 dias
  const today = new Date()
  const heatDays = eachDayOfInterval({ start: subDays(today, 41), end: today })
  function heatColor(min: number) {
    if (!min) return 'bg-dark-700'
    if (min < 30) return 'bg-brand-100'
    if (min < 90) return 'bg-brand-300'
    if (min < 180) return 'bg-brand-500'
    return 'bg-brand-700'
  }

  const totalStudyMin = Object.values(heatmap).reduce((a, b) => a + b, 0)
  const daysStudied   = Object.keys(heatmap).length
  const avgPerDay     = daysStudied > 0 ? Math.round(totalStudyMin / daysStudied) : 0

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <h1 className="text-xl font-semibold text-gray-100 mb-1">Meu Progresso</h1>
      <p className="text-gray-400 text-sm mb-6">Veja sua evolução ao longo do tempo</p>

      {/* Stats gerais */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="card text-center">
          <p className="text-2xl font-semibold text-brand-600">{Math.round(totalStudyMin/60)}h</p>
          <p className="text-xs text-gray-400 mt-1">total estudado</p>
        </div>
        <div className="card text-center">
          <p className="text-2xl font-semibold text-green-500">{daysStudied}</p>
          <p className="text-xs text-gray-400 mt-1">dias ativos</p>
        </div>
        <div className="card text-center">
          <p className="text-2xl font-semibold text-amber-500">{profile?.streak ?? 0}</p>
          <p className="text-xs text-gray-400 mt-1">dias seguidos</p>
        </div>
        <div className="card text-center">
          <p className="text-2xl font-semibold text-purple-500">{Math.round(avgPerDay)}min</p>
          <p className="text-xs text-gray-400 mt-1">média por dia</p>
        </div>
      </div>

      {/* Heatmap */}
      <div className="card mb-6">
        <h2 className="font-medium text-gray-100 mb-4">Atividade de estudo — últimas 6 semanas</h2>
        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${Math.ceil(heatDays.length/7)}, minmax(0,1fr))` }}>
          {/* reorganizar por coluna (semana) */}
          {Array.from({ length: Math.ceil(heatDays.length/7) }, (_, col) =>
            Array.from({ length: 7 }, (_, row) => {
              const idx = col * 7 + row
              const day = heatDays[idx]
              if (!day) return null
              const key = format(day, 'yyyy-MM-dd')
              return (
                <div
                  key={key}
                  title={`${format(day,'dd/MM')}: ${Math.round((heatmap[key]??0)/60*10)/10}h`}
                  className={`aspect-square rounded-sm ${heatColor(heatmap[key]??0)}`}
                />
              )
            })
          )}
        </div>
        <div className="flex items-center gap-2 mt-3 text-xs text-gray-400">
          <span>Menos</span>
          {['bg-dark-700','bg-brand-100','bg-brand-300','bg-brand-500','bg-brand-700'].map(c => (
            <div key={c} className={`w-3 h-3 rounded-sm ${c}`} />
          ))}
          <span>Mais</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6 mb-6">
        {/* Horas por dia */}
        <div className="card">
          <h2 className="font-medium text-gray-100 mb-4">Horas de estudo esta semana</h2>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={studyData}>
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} unit="h" />
              <Tooltip formatter={(v: number) => [`${v}h`, 'Estudo']} />
              <Bar dataKey="min" fill="#7C3AED" radius={[4,4,0,0]} name="Horas" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* XP por dia */}
        <div className="card">
          <h2 className="font-medium text-gray-100 mb-4">XP ganhos esta semana</h2>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={weeklyXP}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
              <XAxis dataKey="day" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => [`${v} XP`, 'XP']} />
              <Line type="monotone" dataKey="xp" stroke="#10B981" strokeWidth={2} dot={{ fill: '#10B981', r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Progresso por matéria */}
      {subjects.length > 0 && (
        <div className="card">
          <h2 className="font-medium text-gray-100 mb-4">Evolução por matéria</h2>
          <div className="space-y-4">
            {subjects.map(s => {
              const pct = s.target_hours > 0 ? Math.min(Math.round((Number(s.studied_hours) / s.target_hours) * 100), 100) : 0
              const acc = s.questions_total > 0 ? Math.round((s.questions_correct / s.questions_total) * 100) : 0
              return (
                <div key={s.name}>
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-medium text-gray-200">{s.name}</p>
                    <div className="flex gap-3 text-xs text-gray-400">
                      <span>{Number(s.studied_hours).toFixed(0)}h / {s.target_hours}h</span>
                      <span className={`font-medium ${acc >= 70 ? 'text-green-500' : acc >= 50 ? 'text-yellow-500' : 'text-red-400'}`}>
                        {acc}% acerto
                      </span>
                    </div>
                  </div>
                  <div className="h-2 bg-dark-700 rounded-full overflow-hidden">
                    <div className="h-full bg-brand-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
