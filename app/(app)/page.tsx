'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useStore } from '@/lib/store'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer, Tooltip } from 'recharts'
import { TrendingUp, Clock, CheckSquare, Zap, Wallet } from 'lucide-react'

export default function DashboardPage() {
  const { profile } = useStore()
  const [stats, setStats] = useState({
    studyMin: 0, tasksDone: 0, tasksTotal: 0,
    habitsDone: 0, habitsTotal: 0, workoutMin: 0,
    balance: 0, xpToday: 0,
  })
  const [radarData, setRadarData] = useState<{area: string; valor: number; fullMark: number}[]>([])
  const today = format(new Date(), "EEEE, dd 'de' MMMM", { locale: ptBR })
  const dateStr = format(new Date(), 'yyyy-MM-dd')

  useEffect(() => { if (profile?.id) load() }, [profile?.id])

  async function load() {
    const uid = profile!.id
    const month = dateStr.slice(0, 7)

    const [
      { data: sessions },
      { data: tasks },
      { data: habits },
      { data: habitLogs },
      { data: workouts },
      { data: txns },
    ] = await Promise.all([
      supabase.from('study_sessions').select('duration_min, xp_earned').eq('user_id', uid).eq('session_date', dateStr),
      supabase.from('tasks').select('done').eq('user_id', uid).eq('due_date', dateStr),
      supabase.from('habits').select('id').eq('user_id', uid),
      supabase.from('habit_logs').select('habit_id').eq('user_id', uid).eq('completed_at', dateStr),
      supabase.from('workouts').select('duration_min, done').eq('user_id', uid).eq('workout_date', dateStr),
      supabase.from('transactions').select('amount, type').eq('user_id', uid).gte('date', month + '-01'),
    ])

    const studyMin    = (sessions ?? []).reduce((a: number, s: any) => a + s.duration_min, 0)
    const xpToday     = (sessions ?? []).reduce((a: number, s: any) => a + s.xp_earned, 0)
    const tasksDone   = (tasks ?? []).filter((t: any) => t.done).length
    const tasksTotal  = (tasks ?? []).length
    const habitsDone  = new Set((habitLogs ?? []).map((l: any) => l.habit_id)).size
    const habitsTotal = (habits ?? []).length
    const workoutMin  = (workouts ?? []).filter((w: any) => w.done).reduce((a: number, w: any) => a + w.duration_min, 0)
    const receitas    = (txns ?? []).filter((t: any) => t.type === 'receita').reduce((a: number, t: any) => a + Number(t.amount), 0)
    const despesas    = (txns ?? []).filter((t: any) => t.type === 'despesa').reduce((a: number, t: any) => a + Number(t.amount), 0)
    const balance     = receitas - despesas

    setStats({ studyMin, tasksDone, tasksTotal, habitsDone, habitsTotal, workoutMin, balance, xpToday })

    // Radar: 0-100 em cada area da vida
    const studyScore   = Math.min(Math.round((studyMin / 120) * 100), 100)
    const habitScore   = habitsTotal > 0 ? Math.round((habitsDone / habitsTotal) * 100) : 0
    const taskScore    = tasksTotal > 0 ? Math.round((tasksDone / tasksTotal) * 100) : 0
    const fitnessScore = Math.min(Math.round((workoutMin / 30) * 100), 100)
    const xpScore      = Math.min(Math.round((profile!.xp % 1000) / 1000 * 100), 100)
    const finScore     = balance >= 0 ? Math.min(100, Math.round((balance / 1000) * 100 + 50)) : Math.max(0, 50 + Math.round(balance / 100))

    setRadarData([
      { area: 'Estudos',   valor: studyScore,   fullMark: 100 },
      { area: 'Habitos',   valor: habitScore,   fullMark: 100 },
      { area: 'Tarefas',   valor: taskScore,    fullMark: 100 },
      { area: 'Fitness',   valor: fitnessScore, fullMark: 100 },
      { area: 'Evolucao',  valor: xpScore,      fullMark: 100 },
      { area: 'Financas',  valor: finScore,     fullMark: 100 },
    ])
  }

  const score = radarData.length > 0
    ? Math.round(radarData.reduce((a, d) => a + d.valor, 0) / radarData.length)
    : 0

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-gray-100">
          Ola, {profile?.name?.split(' ')[0]} <span className="wave">👋</span>
        </h1>
        <p className="text-gray-500 text-sm capitalize mt-0.5">{today}</p>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Radar + Score */}
        <div className="col-span-1">
          <div className="card text-center">
            <p className="text-[11px] text-gray-500 uppercase tracking-widest mb-1">Score de vida</p>
            <p className="text-5xl font-bold gradient-text mb-1">{score}</p>
            <p className="text-xs text-gray-600 mb-4">de 100 pontos hoje</p>
            <ResponsiveContainer width="100%" height={200}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="#272738" />
                <PolarAngleAxis dataKey="area" tick={{ fill: '#6b7280', fontSize: 10 }} />
                <Radar
                  name="Score"
                  dataKey="valor"
                  stroke="#7C3AED"
                  fill="#7C3AED"
                  fillOpacity={0.25}
                  strokeWidth={2}
                />
                <Tooltip
                  contentStyle={{ background: '#1C1C28', border: '1px solid #32324A', borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: '#d1d5db' }}
                  formatter={(v: number) => [`${v}%`, 'Score']}
                />
              </RadarChart>
            </ResponsiveContainer>
            <div className="grid grid-cols-2 gap-2 mt-3">
              {radarData.map(d => (
                <div key={d.area} className="flex items-center gap-2">
                  <div className="h-1.5 flex-1 bg-dark-700 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-brand-600 transition-all"
                      style={{ width: `${d.valor}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-gray-500 w-12 text-right">{d.area}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Direita */}
        <div className="col-span-2 space-y-4">
          {/* Stats row */}
          <div className="grid grid-cols-4 gap-3">
            {[
              { icon: Clock,       label: 'Estudo hoje',  value: `${Math.floor(stats.studyMin/60)}h${stats.studyMin%60}m`, color: 'text-brand-400' },
              { icon: CheckSquare, label: 'Tarefas',      value: `${stats.tasksDone}/${stats.tasksTotal}`,          color: 'text-green-400' },
              { icon: TrendingUp,  label: 'Habitos',      value: `${stats.habitsDone}/${stats.habitsTotal}`,         color: 'text-violet-400' },
              { icon: Wallet,      label: 'Saldo mes',
                value: `R$${Math.abs(stats.balance).toLocaleString('pt-BR',{minimumFractionDigits:0})}`,
                color: stats.balance >= 0 ? 'text-green-400' : 'text-red-400' },
            ].map(s => (
              <div key={s.label} className="card">
                <s.icon size={16} className={`${s.color} mb-2`} />
                <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
                <p className="text-[11px] text-gray-500 mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>

          {/* XP do dia */}
          <div className="card flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-brand-600/20 border border-brand-600/30 flex items-center justify-center">
              <Zap size={22} className="text-brand-400" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-200">XP ganho hoje</p>
              <p className="text-xs text-gray-500">Continue estudando para subir de nivel!</p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold text-brand-400">+{stats.xpToday}</p>
              <p className="text-xs text-gray-600">total: {profile?.xp?.toLocaleString()} XP</p>
            </div>
          </div>

          {/* Areas do radar - detalhes */}
          <div className="card">
            <p className="section-title mb-4">Evolucao por area hoje</p>
            <div className="space-y-3">
              {radarData.map(d => (
                <div key={d.area} className="flex items-center gap-3">
                  <p className="text-sm text-gray-400 w-20">{d.area}</p>
                  <div className="flex-1 h-2 bg-dark-700 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        d.valor >= 70 ? 'bg-green-500' :
                        d.valor >= 40 ? 'bg-brand-500' : 'bg-gray-600'
                      }`}
                      style={{ width: `${d.valor}%` }}
                    />
                  </div>
                  <p className={`text-sm font-semibold w-10 text-right ${
                    d.valor >= 70 ? 'text-green-400' :
                    d.valor >= 40 ? 'text-brand-400' : 'text-gray-500'
                  }`}>{d.valor}%</p>
                </div>
              ))}
            </div>
          </div>

          {/* Acesso rapido */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { href: '/estudos',  label: 'Iniciar sessao de estudo', emoji: '📚' },
              { href: '/habitos',  label: 'Registrar habitos',        emoji: '🎯' },
              { href: '/financas', label: 'Lancar transacao',         emoji: '💰' },
            ].map(a => (
              <a
                key={a.href}
                href={a.href}
                className="card-hover flex flex-col items-center gap-2 py-4 text-center cursor-pointer"
              >
                <span className="text-2xl">{a.emoji}</span>
                <p className="text-xs text-gray-400">{a.label}</p>
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
