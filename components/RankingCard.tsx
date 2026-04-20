'use client'
import { useStore } from '@/lib/store'

const MOCK_RANK = [
  { pos: 1,  name: 'Ana Melo',       pts: 9240, color: '#F59E0B' },
  { pos: 2,  name: 'Rafael Costa',   pts: 8710, color: '#3B82F6' },
  { pos: 14, name: 'Você',           pts: 0,    color: '#7C3AED', me: true },
  { pos: 15, name: 'Lucas Ferreira', pts: 6620, color: '#10B981' },
  { pos: 16, name: 'Carla Silva',    pts: 6380, color: '#EC4899' },
]

export default function RankingCard() {
  const { profile } = useStore()
  return (
    <div className="card">
      <h2 className="font-medium text-gray-900 mb-3 text-sm">🏆 Ranking semanal</h2>
      <div className="space-y-1.5">
        {MOCK_RANK.map(r => (
          <div key={r.pos} className={`flex items-center gap-2.5 p-2 rounded-lg ${r.me ? 'bg-brand-50 border border-brand-100' : ''}`}>
            <span className={`w-5 text-center text-xs font-bold ${r.pos <= 3 ? 'text-amber-500' : 'text-gray-400'}`}>
              {r.pos}
            </span>
            <div
              className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[10px] font-bold shrink-0"
              style={{ background: r.color }}
            >
              {r.name.charAt(0)}
            </div>
            <span className={`flex-1 text-xs ${r.me ? 'font-medium text-brand-600' : 'text-gray-700'}`}>
              {r.me ? (profile?.name?.split(' ')[0] ?? 'Você') : r.name}
            </span>
            <span className="text-xs text-gray-400">
              {r.me ? (profile?.xp?.toLocaleString() ?? '0') : r.pts.toLocaleString()} pts
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
