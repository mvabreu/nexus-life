import { LucideIcon } from 'lucide-react'

const COLOR_MAP: Record<string, string> = {
  purple: 'bg-brand-50 text-brand-600',
  green:  'bg-green-50 text-green-600',
  blue:   'bg-blue-50 text-blue-600',
  amber:  'bg-amber-50 text-amber-600',
  red:    'bg-red-50 text-red-600',
}

export default function StatCard({
  icon: Icon, label, value, color = 'purple', delta
}: {
  icon: LucideIcon; label: string; value: string | number; color?: string; delta?: string
}) {
  return (
    <div className="card">
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center mb-3 ${COLOR_MAP[color] ?? COLOR_MAP.purple}`}>
        <Icon size={16} />
      </div>
      <p className="text-xl font-semibold text-gray-900">{value}</p>
      <p className="text-xs text-gray-400 mt-0.5">{label}</p>
      {delta && <p className="text-xs text-green-500 mt-1 font-medium">{delta}</p>}
    </div>
  )
}

// ============================================================
// TaskItem
// ============================================================
const CAT_COLORS: Record<string, string> = {
  urgente: 'bg-red-100 text-red-700',
  estudos: 'bg-brand-50 text-brand-600',
  saude:   'bg-green-100 text-green-700',
  casa:    'bg-blue-100 text-blue-700',
  pessoal: 'bg-gray-100 text-gray-600',
}

export function TaskItem({ task, onToggle }: { task: Task; onToggle: (t: Task) => void }) {
  return (
    <div
      onClick={() => onToggle(task)}
      className="flex items-center gap-3 py-2.5 border-b border-gray-50 last:border-0 cursor-pointer hover:bg-gray-50 rounded-lg px-2 transition-colors"
    >
      <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
        task.done ? 'bg-green-500 border-green-500 text-white' : 'border-gray-300 hover:border-brand-400'
      }`}>
        {task.done && <span className="text-[8px] font-bold">✓</span>}
      </div>
      <p className={`flex-1 text-sm ${task.done ? 'line-through text-gray-400' : 'text-gray-700'}`}>
        {task.title}
      </p>
      <span className={`badge text-[10px] ${CAT_COLORS[task.category]}`}>{task.category}</span>
      <span className="text-[10px] text-brand-500 font-medium bg-brand-50 px-2 py-0.5 rounded-full">
        +{task.xp_reward}
      </span>
    </div>
  )
}

// ============================================================
// RankingCard (mock — em produção viria do Supabase)
// ============================================================
const MOCK_RANK = [
  { pos: 1,  name: 'Ana Melo',       pts: 9240, color: '#F59E0B' },
  { pos: 2,  name: 'Rafael Costa',   pts: 8710, color: '#3B82F6' },
  { pos: 14, name: 'Você',           pts: 0,    color: '#7C3AED', me: true },
  { pos: 15, name: 'Lucas Ferreira', pts: 0,    color: '#10B981' },
]

import { useStore } from '@/lib/store'

export function RankingCard() {
  const { profile } = useStore()
  return (
    <div className="card">
      <h2 className="font-medium text-gray-900 mb-3 text-sm">🏆 Ranking semanal</h2>
      <div className="space-y-2">
        {MOCK_RANK.map(r => (
          <div key={r.pos} className={`flex items-center gap-2 p-2 rounded-lg ${r.me ? 'bg-brand-50' : ''}`}>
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
              {r.me ? profile?.xp?.toLocaleString() : r.pts.toLocaleString()} pts
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ============================================================
// MoodPicker
// ============================================================
const MOODS = [
  { emoji: '😔', label: 'Difícil', color: 'border-red-300 bg-red-50' },
  { emoji: '😐', label: 'Neutro',  color: 'border-gray-300 bg-gray-50' },
  { emoji: '😊', label: 'Bem',     color: 'border-green-300 bg-green-50' },
  { emoji: '🤩', label: 'Incrível',color: 'border-amber-300 bg-amber-50' },
]

export function MoodPicker() {
  const [selected, setSelected] = require('react').useState<number | null>(null)
  return (
    <div className="card">
      <h2 className="font-medium text-gray-900 mb-3 text-sm">💭 Como você está hoje?</h2>
      <div className="flex gap-3 justify-center">
        {MOODS.map((m, i) => (
          <button
            key={m.label}
            onClick={() => setSelected(i)}
            className={`flex flex-col items-center gap-1 p-3 rounded-xl border-2 transition-all ${
              selected === i
                ? `${m.color} scale-110 shadow-sm`
                : 'border-gray-100 hover:border-gray-200 hover:bg-gray-50'
            }`}
          >
            <span className="text-2xl">{m.emoji}</span>
            <span className="text-[10px] text-gray-500">{m.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export default StatCard
