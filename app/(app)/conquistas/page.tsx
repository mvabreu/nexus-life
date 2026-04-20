'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useStore } from '@/lib/store'
import { Achievement, UserAchievement } from '@/lib/types'

export default function ConquistasPage() {
  const { profile } = useStore()
  const [achievements, setAchievements]     = useState<Achievement[]>([])
  const [userAchievements, setUserAch]      = useState<Set<string>>(new Set())

  useEffect(() => { if (profile?.id) load() }, [profile?.id])

  async function load() {
    const [{ data: all }, { data: mine }] = await Promise.all([
      supabase.from('achievements').select('*').order('xp_reward'),
      supabase.from('user_achievements').select('achievement_id').eq('user_id', profile!.id),
    ])
    setAchievements(all ?? [])
    setUserAch(new Set((mine ?? []).map((a: { achievement_id: string }) => a.achievement_id)))
  }

  const unlocked = achievements.filter(a => userAchievements.has(a.id))
  const locked   = achievements.filter(a => !userAchievements.has(a.id))
  const pct      = achievements.length > 0 ? Math.round((unlocked.length / achievements.length) * 100) : 0

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-xl font-semibold text-gray-100 mb-1">Conquistas</h1>
      <p className="text-gray-400 text-sm mb-6">Cada medalha conta uma história de dedicação</p>

      {/* Progresso */}
      <div className="card mb-6">
        <div className="flex items-center justify-between mb-2">
          <p className="font-medium text-gray-100">Coleção desbloqueada</p>
          <p className="text-brand-600 font-semibold">{unlocked.length} / {achievements.length}</p>
        </div>
        <div className="h-3 bg-dark-700 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-brand-500 to-purple-400 rounded-full transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="text-xs text-gray-400 mt-1">{pct}% do acervo conquistado</p>
      </div>

      {/* Desbloqueadas */}
      {unlocked.length > 0 && (
        <>
          <h2 className="font-medium text-gray-500 mb-3">✅ Desbloqueadas ({unlocked.length})</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            {unlocked.map(a => (
              <div key={a.id} className="card text-center border-brand-200 bg-brand-50 hover:shadow-md transition-shadow cursor-default">
                <div className="text-3xl mb-2">{a.icon}</div>
                <p className="text-sm font-medium text-gray-100">{a.name}</p>
                <p className="text-xs text-gray-400 mt-1">{a.description}</p>
                <span className="inline-block mt-2 text-xs bg-brand-100 text-brand-600 rounded-full px-2 py-0.5 font-medium">
                  +{a.xp_reward} XP
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Bloqueadas */}
      {locked.length > 0 && (
        <>
          <h2 className="font-medium text-gray-500 mb-3">🔒 Próximas conquistas ({locked.length})</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {locked.map(a => (
              <div key={a.id} className="card text-center opacity-50 cursor-default">
                <div className="text-3xl mb-2 grayscale">{a.icon}</div>
                <p className="text-sm font-medium text-gray-500">{a.name}</p>
                <p className="text-xs text-gray-400 mt-1">{a.description}</p>
                <span className="inline-block mt-2 text-xs bg-dark-700 text-gray-500 rounded-full px-2 py-0.5 font-medium">
                  +{a.xp_reward} XP
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      {achievements.length === 0 && (
        <div className="card text-center py-12 text-gray-400">
          <p className="text-4xl mb-3">🏆</p>
          <p>Carregando conquistas...</p>
        </div>
      )}
    </div>
  )
}
