'use client'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useStore } from '@/lib/store'
import { Play, Pause, RotateCcw } from 'lucide-react'

const MODES = { focus: 25 * 60, short: 5 * 60, long: 15 * 60 }
type Mode = keyof typeof MODES

export default function PomodoroTimer() {
  const { profile, addXP, showToast } = useStore()
  const [mode, setMode]       = useState<Mode>('focus')
  const [left, setLeft]       = useState(MODES.focus)
  const [running, setRunning] = useState(false)
  const [subject, setSubject] = useState('Direito Constitucional')
  const [sessions, setSessions] = useState(0)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const startRef    = useRef<number>(0)

  useEffect(() => {
    if (running) {
      startRef.current = Date.now()
      intervalRef.current = setInterval(() => {
        setLeft(prev => {
          if (prev <= 1) { handleComplete(); return 0 }
          return prev - 1
        })
      }, 1000)
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current) }
  }, [running])

  async function handleComplete() {
    if (intervalRef.current) clearInterval(intervalRef.current)
    setRunning(false)

    if (mode === 'focus') {
      const elapsed = Math.round((Date.now() - startRef.current) / 1000 / 60)
      const xp = Math.max(10, elapsed * 2)

      if (profile) {
        await supabase.from('study_sessions').insert({
          user_id: profile.id,
          subject,
          duration_min: elapsed,
          xp_earned: xp,
          session_date: new Date().toISOString().split('T')[0],
        })
        await addXP(xp)
      }

      setSessions(s => s + 1)
      showToast('🍅', `Pomodoro concluído! +${xp} XP`)
      setMode('short')
      setLeft(MODES.short)
    } else {
      showToast('☕', 'Pausa concluída! Hora de focar.')
      setMode('focus')
      setLeft(MODES.focus)
    }
  }

  function reset() {
    if (intervalRef.current) clearInterval(intervalRef.current)
    setRunning(false)
    setLeft(MODES[mode])
  }

  function changeMode(m: Mode) {
    if (intervalRef.current) clearInterval(intervalRef.current)
    setRunning(false)
    setMode(m)
    setLeft(MODES[m])
  }

  const min = String(Math.floor(left / 60)).padStart(2, '0')
  const sec = String(left % 60).padStart(2, '0')
  const pct = Math.round(((MODES[mode] - left) / MODES[mode]) * 100)

  return (
    <div className="card">
      {/* Mode tabs */}
      <div className="flex bg-gray-100 rounded-lg p-0.5 mb-4 text-xs">
        {(Object.keys(MODES) as Mode[]).map(m => (
          <button
            key={m}
            onClick={() => changeMode(m)}
            className={`flex-1 py-1.5 rounded-md font-medium transition-all ${
              mode === m ? 'bg-white text-brand-600 shadow-sm' : 'text-gray-500'
            }`}
          >
            {m === 'focus' ? '🍅 Foco' : m === 'short' ? '☕ Pausa' : '😴 Descanso'}
          </button>
        ))}
      </div>

      {/* Timer circular */}
      <div className="flex items-center justify-center mb-4">
        <div className="relative w-32 h-32">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="54" fill="none" stroke="#f3f4f6" strokeWidth="8" />
            <circle
              cx="60" cy="60" r="54" fill="none"
              stroke={mode === 'focus' ? '#7C3AED' : '#10B981'}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={`${2 * Math.PI * 54}`}
              strokeDashoffset={`${2 * Math.PI * 54 * (1 - pct / 100)}`}
              className="transition-all duration-1000"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-bold font-mono text-gray-800">{min}:{sec}</span>
            <span className="text-xs text-gray-400 mt-0.5">{pct}%</span>
          </div>
        </div>
      </div>

      {/* Matéria */}
      <select
        className="input text-xs mb-3"
        value={subject}
        onChange={e => setSubject(e.target.value)}
        disabled={running}
      >
        <option>Direito Constitucional</option>
        <option>Português</option>
        <option>Raciocínio Lógico</option>
        <option>Administrativo</option>
        <option>Informática</option>
        <option>Legislação</option>
      </select>

      {/* Controles */}
      <div className="flex gap-2">
        <button onClick={reset} className="btn-ghost p-2">
          <RotateCcw size={16} />
        </button>
        <button
          onClick={() => setRunning(r => !r)}
          className="btn-primary flex-1 flex items-center justify-center gap-2"
        >
          {running ? <Pause size={16} /> : <Play size={16} />}
          {running ? 'Pausar' : 'Iniciar'}
        </button>
      </div>

      {sessions > 0 && (
        <p className="text-center text-xs text-brand-500 mt-2 font-medium">
          🍅 {sessions} pomodoro{sessions > 1 ? 's' : ''} hoje
        </p>
      )}
    </div>
  )
}
