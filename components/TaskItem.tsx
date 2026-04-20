'use client'
import { Task } from '@/lib/types'

const CAT_COLORS: Record<string, string> = {
  urgente: 'bg-red-100 text-red-700',
  estudos: 'bg-brand-50 text-brand-600',
  saude:   'bg-green-100 text-green-700',
  casa:    'bg-blue-100 text-blue-700',
  pessoal: 'bg-gray-100 text-gray-600',
}

export default function TaskItem({ task, onToggle }: { task: Task; onToggle: (t: Task) => void }) {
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
      <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${CAT_COLORS[task.category]}`}>
        {task.category}
      </span>
      <span className="text-[10px] text-brand-500 font-medium bg-brand-50 px-2 py-0.5 rounded-full">
        +{task.xp_reward}
      </span>
    </div>
  )
}
