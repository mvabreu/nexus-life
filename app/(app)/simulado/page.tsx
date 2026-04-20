'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useStore } from '@/lib/store'
import { Question, QuestionAttempt } from '@/lib/types'
import { CheckCircle2, XCircle, RefreshCw, BookOpen } from 'lucide-react'

const OPTIONS = ['a','b','c','d'] as const
const OPTION_LABELS: Record<string, string> = { a:'A', b:'B', c:'C', d:'D' }
const SUBJECTS = ['Todas','Direito Constitucional','Português','Raciocínio Lógico','Administrativo','Informática']
const DIFF_COLORS: Record<string, string> = {
  facil:'bg-green-100 text-green-700',
  media:'bg-yellow-100 text-yellow-700',
  dificil:'bg-red-100 text-red-700',
}

export default function SimuladoPage() {
  const { profile, addXP, showToast } = useStore()
  const [question, setQuestion]   = useState<Question | null>(null)
  const [answered, setAnswered]   = useState<string | null>(null)
  const [loading, setLoading]     = useState(false)
  const [subject, setSubject]     = useState('Todas')
  const [stats, setStats]         = useState({ total: 0, correct: 0 })
  const [streak, setStreak]       = useState(0)

  useEffect(() => { if (profile) { loadStats(); nextQuestion() } }, [profile])

  async function loadStats() {
    const { data } = await supabase
      .from('question_attempts')
      .select('correct')
      .eq('user_id', profile!.id)
    if (data) {
      setStats({ total: data.length, correct: data.filter((r: QuestionAttempt) => r.correct).length })
    }
  }

  async function nextQuestion() {
    setLoading(true)
    setAnswered(null)
    let query = supabase.from('questions').select('*')
    if (subject !== 'Todas') query = query.eq('subject', subject)
    const { data } = await query
    if (data && data.length > 0) {
      setQuestion(data[Math.floor(Math.random() * data.length)])
    }
    setLoading(false)
  }

  async function answer(opt: string) {
    if (answered || !question || !profile) return
    setAnswered(opt)
    const correct = opt === question.correct
    await supabase.from('question_attempts').insert({
      user_id: profile.id,
      question_id: question.id,
      answer: opt,
      correct,
    })
    setStats(prev => ({
      total: prev.total + 1,
      correct: prev.correct + (correct ? 1 : 0),
    }))
    if (correct) {
      const xp = question.difficulty === 'facil' ? 20 : question.difficulty === 'media' ? 40 : 60
      const newStreak = streak + 1
      setStreak(newStreak)
      await addXP(xp)
      showToast('🎯', `Correto! +${xp} XP${newStreak > 2 ? ` · 🔥 ${newStreak} seguidas!` : ''}`)
    } else {
      setStreak(0)
      showToast('❌', `Errou! A correta era ${OPTION_LABELS[question.correct]}`)
    }
  }

  const accuracy = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <h1 className="text-xl font-semibold text-gray-900 mb-1">Simulado & Questões</h1>
      <p className="text-gray-400 text-sm mb-6">Pratique e suba no ranking</p>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="card text-center">
          <p className="text-2xl font-semibold text-brand-600">{stats.total}</p>
          <p className="text-xs text-gray-400 mt-1">questões feitas</p>
        </div>
        <div className="card text-center">
          <p className="text-2xl font-semibold text-green-500">{stats.correct}</p>
          <p className="text-xs text-gray-400 mt-1">corretas</p>
        </div>
        <div className="card text-center">
          <p className={`text-2xl font-semibold ${accuracy >= 70 ? 'text-green-500' : accuracy >= 50 ? 'text-yellow-500' : 'text-red-400'}`}>
            {accuracy}%
          </p>
          <p className="text-xs text-gray-400 mt-1">taxa de acerto</p>
        </div>
        <div className="card text-center">
          <p className="text-2xl font-semibold text-amber-500">🔥 {streak}</p>
          <p className="text-xs text-gray-400 mt-1">seguidas</p>
        </div>
      </div>

      {/* Filtro por matéria */}
      <div className="flex gap-2 flex-wrap mb-6">
        {SUBJECTS.map(s => (
          <button
            key={s}
            onClick={() => { setSubject(s); setTimeout(() => nextQuestion(), 50) }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              subject === s ? 'bg-brand-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >{s}</button>
        ))}
      </div>

      {/* Questão */}
      {loading ? (
        <div className="card text-center py-16">
          <div className="w-8 h-8 border-2 border-brand-600 border-t-transparent rounded-full animate-spin mx-auto" />
        </div>
      ) : question ? (
        <div className="card mb-4">
          {/* Header */}
          <div className="flex items-center gap-2 mb-4">
            <BookOpen size={16} className="text-brand-500" />
            <span className="text-sm text-brand-600 font-medium">{question.subject}</span>
            <span className={`badge ml-auto ${DIFF_COLORS[question.difficulty]}`}>
              {question.difficulty}
            </span>
          </div>

          {/* Enunciado */}
          <p className="text-gray-800 text-sm leading-relaxed mb-6">{question.statement}</p>

          {/* Opções */}
          <div className="space-y-3">
            {OPTIONS.map(opt => {
              const isAnswered = answered !== null
              const isSelected = answered === opt
              const isCorrect  = opt === question.correct

              let cls = 'border-gray-200 hover:border-brand-300 hover:bg-brand-50'
              if (isAnswered) {
                if (isCorrect) cls = 'border-green-400 bg-green-50'
                else if (isSelected) cls = 'border-red-400 bg-red-50'
                else cls = 'border-gray-100 opacity-50'
              }

              return (
                <button
                  key={opt}
                  onClick={() => answer(opt)}
                  disabled={!!answered}
                  className={`w-full flex items-start gap-3 p-4 rounded-xl border-2 text-left transition-all ${cls}`}
                >
                  <span className={`w-6 h-6 rounded-full border-2 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 ${
                    isAnswered && isCorrect ? 'border-green-500 bg-green-500 text-white' :
                    isAnswered && isSelected ? 'border-red-500 bg-red-500 text-white' :
                    'border-current'
                  }`}>
                    {OPTION_LABELS[opt]}
                  </span>
                  <span className="text-sm text-gray-700">
                    {question[`option_${opt}` as keyof Question] as string}
                  </span>
                  {isAnswered && isCorrect && <CheckCircle2 size={18} className="text-green-500 ml-auto shrink-0" />}
                  {isAnswered && isSelected && !isCorrect && <XCircle size={18} className="text-red-500 ml-auto shrink-0" />}
                </button>
              )
            })}
          </div>

          {/* Explicação */}
          {answered && question.explanation && (
            <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-xl">
              <p className="text-xs font-semibold text-blue-700 mb-1">💡 Explicação</p>
              <p className="text-sm text-blue-700">{question.explanation}</p>
            </div>
          )}
        </div>
      ) : (
        <div className="card text-center py-12 text-gray-400">
          <p>Nenhuma questão encontrada para esta matéria.</p>
        </div>
      )}

      {/* Próxima */}
      <button
        onClick={nextQuestion}
        className="btn-primary w-full flex items-center justify-center gap-2"
      >
        <RefreshCw size={16} />
        {answered ? 'Próxima questão' : 'Pular questão'}
      </button>
    </div>
  )
}
