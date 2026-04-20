'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useStore } from '@/lib/store'
import { format } from 'date-fns'

const MOODS = [
  { emoji: '😔', label: 'Difícil',  color: 'border-red-300 bg-red-50',    score: 1 },
  { emoji: '😐', label: 'Neutro',   color: 'border-gray-300 bg-gray-50',  score: 2 },
  { emoji: '😊', label: 'Bem',      color: 'border-green-300 bg-green-50', score: 3 },
  { emoji: '🤩', label: 'Incrível', color: 'border-amber-300 bg-amber-50', score: 4 },
]

export default function MoodPicker() {
  const { showToast } = useStore()
  const [selected, setSelected] = useState<number | null>(null)

  function pick(i: number) {
    setSelected(i)
    showToast(MOODS[i].emoji, `Humor registrado: ${MOODS[i].label}!`)
  }

  return (
    <div className="card">
      <h2 className="font-medium text-gray-900 mb-3 text-sm">💭 Como você está hoje?</h2>
      <div className="flex gap-3 justify-center">
        {MOODS.map((m, i) => (
          <button
            key={m.label}
            onClick={() => pick(i)}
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
      {selected !== null && (
        <p className="text-center text-xs text-gray-400 mt-3">
          Registrado às {format(new Date(), 'HH:mm')} ✓
        </p>
      )}
    </div>
  )
}
