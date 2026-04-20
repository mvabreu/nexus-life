'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useStore } from '@/lib/store'
import { Task, CustomCategory, DEFAULT_TASK_CATEGORIES } from '@/lib/types'
import { format } from 'date-fns'
import { Plus, Trash2, Tag, X } from 'lucide-react'

const DEFAULT_COLORS: Record<string, string> = {
  urgente: 'bg-red-900/40 text-red-400 border-red-800/40',
  estudos: 'bg-brand-900/40 text-brand-400 border-brand-800/40',
  saude:   'bg-green-900/40 text-green-400 border-green-800/40',
  casa:    'bg-blue-900/40 text-blue-400 border-blue-800/40',
  pessoal: 'bg-dark-600 text-gray-400 border-dark-500',
}

export default function TarefasPage() {
  const { profile, addXP, showToast } = useStore()
  const [tasks, setTasks]             = useState<Task[]>([])
  const [customCats, setCustomCats]   = useState<CustomCategory[]>([])
  const [showCatModal, setShowCatModal] = useState(false)

  // Form tarefa
  const [title, setTitle] = useState('')
  const [cat, setCat]     = useState('pessoal')
  const [due, setDue]     = useState(format(new Date(), 'yyyy-MM-dd'))
  const [filter, setFilter] = useState<'pendentes' | 'todas' | 'concluidas'>('pendentes')
  const [filterCat, setFilterCat] = useState('Todas')

  // Form categoria
  const [newCatName, setNewCatName]   = useState('')
  const [newCatIcon, setNewCatIcon]   = useState('📌')
  const [newCatColor, setNewCatColor] = useState('#7C3AED')

  const CAT_ICONS = ['📌','🎯','💼','🏠','❤️','🎮','✈️','📚','💰','🔧','🌱','⭐','🔥','💡','🎵']
  const CAT_COLORS_HEX = ['#7C3AED','#3B82F6','#10B981','#F59E0B','#EF4444','#EC4899','#14B8A6','#F97316','#8B5CF6','#6366F1']

  useEffect(() => { if (profile?.id) { loadTasks(); loadCategories() } }, [profile?.id])

  async function loadTasks() {
    const { data } = await supabase
      .from('tasks').select('*').eq('user_id', profile!.id)
      .order('done').order('due_date')
    setTasks(data ?? [])
  }

  async function loadCategories() {
    const { data } = await supabase
      .from('custom_categories').select('*').eq('user_id', profile!.id).eq('type', 'task')
    setCustomCats(data ?? [])
  }

  async function addTask(e: React.FormEvent) {
    e.preventDefault()
    if (!profile || !title.trim()) return
    const { data } = await supabase.from('tasks').insert({
      user_id: profile.id, title: title.trim(), category: cat,
      due_date: due, xp_reward: cat === 'estudos' ? 60 : 30,
    }).select().single()
    if (data) setTasks(prev => [data, ...prev])
    setTitle('')
    showToast('📝', 'Tarefa adicionada!')
  }

  async function addCategory(e: React.FormEvent) {
    e.preventDefault()
    if (!profile || !newCatName.trim()) return
    const { data } = await supabase.from('custom_categories').insert({
      user_id: profile.id, type: 'task', name: newCatName.trim(),
      icon: newCatIcon, color: newCatColor,
    }).select().single()
    if (data) { setCustomCats(prev => [...prev, data]); showToast('🏷️', 'Categoria criada!') }
    setNewCatName('')
  }

  async function deleteCategory(id: string, name: string) {
    await supabase.from('custom_categories').delete().eq('id', id)
    setCustomCats(prev => prev.filter(c => c.id !== id))
    if (cat === name) setCat('pessoal')
  }

  async function toggleTask(task: Task) {
    const done = !task.done
    await supabase.from('tasks').update({ done }).eq('id', task.id)
    setTasks(prev => prev.map(t => t.id === task.id ? { ...t, done } : t))
    if (done) { await addXP(task.xp_reward); showToast('✅', `+${task.xp_reward} XP!`) }
  }

  async function deleteTask(id: string) {
    await supabase.from('tasks').delete().eq('id', id)
    setTasks(prev => prev.filter(t => t.id !== id))
  }

  // Todas as categorias (default + custom)
  const allCats = [
    ...DEFAULT_TASK_CATEGORIES.map(c => ({ name: c, icon: '', color: '', isDefault: true })),
    ...customCats.map(c => ({ name: c.name, icon: c.icon, color: c.color, isDefault: false, id: c.id })),
  ]

  function getCatStyle(catName: string) {
    if (DEFAULT_COLORS[catName]) return DEFAULT_COLORS[catName]
    const custom = customCats.find(c => c.name === catName)
    return custom ? '' : 'bg-dark-600 text-gray-400 border-dark-500'
  }

  function getCatCustomColor(catName: string) {
    const custom = customCats.find(c => c.name === catName)
    return custom?.color ?? null
  }

  const filterCats = ['Todas', ...allCats.map(c => c.name)]
  const visible = tasks.filter(t =>
    (filterCat === 'Todas' || t.category === filterCat) &&
    (filter === 'todas' ? true : filter === 'pendentes' ? !t.done : t.done)
  )
  const done  = tasks.filter(t => t.done).length
  const total = tasks.length
  const pct   = total > 0 ? Math.round((done/total)*100) : 0

  if (!profile) return null

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-100">Tarefas & Rotina</h1>
          <p className="text-gray-500 text-sm mt-0.5">Organize tudo em categorias personalizadas</p>
        </div>
        <button onClick={() => setShowCatModal(true)}
          className="btn-ghost flex items-center gap-2 text-sm">
          <Tag size={14}/> Gerenciar categorias
        </button>
      </div>

      {/* Progresso */}
      <div className="card mb-6">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-300">Progresso geral</span>
          <span className="text-sm text-brand-400 font-medium">{done}/{total} concluidas</span>
        </div>
        <div className="h-2 bg-dark-700 rounded-full overflow-hidden">
          <div className="h-full bg-gradient-to-r from-brand-600 to-violet-400 rounded-full transition-all"
            style={{ width: `${pct}%` }}/>
        </div>
        <p className="text-xs text-gray-600 mt-1">{pct}% concluido</p>
      </div>

      {/* Form */}
      <form onSubmit={addTask} className="card mb-6">
        <p className="section-title">Nova tarefa</p>
        <div className="flex gap-3 flex-wrap">
          <input className="input flex-1 min-w-48" placeholder="Titulo..." value={title} onChange={e => setTitle(e.target.value)} required/>
          <select className="input w-40" value={cat} onChange={e => setCat(e.target.value)}>
            {allCats.map(c => (
              <option key={c.name} value={c.name}>
                {c.icon ? `${c.icon} ` : ''}{c.name}
              </option>
            ))}
          </select>
          <input className="input w-40" type="date" value={due} onChange={e => setDue(e.target.value)}/>
          <button type="submit" className="btn-primary flex items-center gap-2">
            <Plus size={14}/> Adicionar
          </button>
        </div>
      </form>

      {/* Filtros */}
      <div className="flex gap-2 mb-4 flex-wrap">
        {(['pendentes','todas','concluidas'] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              filter === f ? 'bg-brand-600 text-white' : 'bg-dark-800 border border-dark-600 text-gray-400 hover:text-gray-200'
            }`}>
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
        <div className="h-5 w-px bg-dark-600 mx-1 self-center"/>
        {filterCats.slice(0, 8).map(c => (
          <button key={c} onClick={() => setFilterCat(c)}
            className={`px-2.5 py-1 rounded-lg text-xs transition-all ${
              filterCat === c ? 'bg-dark-600 text-gray-200' : 'text-gray-500 hover:text-gray-300'
            }`}>{c}</button>
        ))}
      </div>

      {/* Lista */}
      <div className="space-y-2">
        {visible.length === 0 && (
          <div className="card text-center py-10 text-gray-600">Nenhuma tarefa aqui</div>
        )}
        {visible.map(task => {
          const customColor = getCatCustomColor(task.category)
          return (
            <div key={task.id}
              className={`card flex items-center gap-3 py-3 ${task.done ? 'opacity-50' : ''}`}>
              <button onClick={() => toggleTask(task)}
                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                  task.done ? 'bg-green-500 border-green-500 text-white' : 'border-dark-500 hover:border-brand-400'
                }`}>
                {task.done && <span className="text-[9px] font-bold">✓</span>}
              </button>
              <div className="flex-1 min-w-0">
                <p className={`text-sm ${task.done ? 'line-through text-gray-600' : 'text-gray-200'}`}>{task.title}</p>
                {task.due_date && (
                  <p className="text-xs text-gray-600 mt-0.5">
                    {format(new Date(task.due_date + 'T12:00'), 'dd/MM/yyyy')}
                  </p>
                )}
              </div>
              <span className={`badge border text-xs ${getCatStyle(task.category)}`}
                style={customColor ? { background: customColor + '22', color: customColor, borderColor: customColor + '44' } : undefined}>
                {customCats.find(c => c.name === task.category)?.icon ?? ''} {task.category}
              </span>
              <span className="text-xs text-brand-500 font-medium bg-brand-900/30 px-2 py-0.5 rounded-full border border-brand-800/30">
                +{task.xp_reward} XP
              </span>
              <button onClick={() => deleteTask(task.id)} className="text-dark-500 hover:text-red-400 transition-colors">
                <Trash2 size={13}/>
              </button>
            </div>
          )
        })}
      </div>

      {/* Modal de categorias */}
      {showCatModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-dark-800 border border-dark-600 rounded-2xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b border-dark-600">
              <h2 className="font-semibold text-gray-100">Gerenciar categorias</h2>
              <button onClick={() => setShowCatModal(false)} className="text-gray-500 hover:text-gray-200">
                <X size={18}/>
              </button>
            </div>
            <div className="p-5">
              {/* Categorias existentes */}
              <p className="text-xs text-gray-500 mb-3">Categorias padrao</p>
              <div className="flex flex-wrap gap-2 mb-4">
                {DEFAULT_TASK_CATEGORIES.map(c => (
                  <span key={c} className={`badge border text-xs ${DEFAULT_COLORS[c]}`}>{c}</span>
                ))}
              </div>

              {customCats.length > 0 && (
                <>
                  <p className="text-xs text-gray-500 mb-3">Categorias customizadas</p>
                  <div className="space-y-2 mb-4">
                    {customCats.map(c => (
                      <div key={c.id} className="flex items-center gap-3 p-2.5 bg-dark-750 rounded-lg">
                        <span className="text-base">{c.icon}</span>
                        <div className="w-3 h-3 rounded-full" style={{ background: c.color }}/>
                        <span className="text-sm text-gray-200 flex-1">{c.name}</span>
                        <button onClick={() => deleteCategory(c.id, c.name)}
                          className="text-dark-500 hover:text-red-400 transition-colors">
                          <Trash2 size={13}/>
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* Form nova categoria */}
              <div className="border-t border-dark-600 pt-4">
                <p className="text-xs text-gray-500 mb-3">Criar nova categoria</p>
                <form onSubmit={addCategory} className="space-y-3">
                  <input className="input" placeholder="Nome da categoria" value={newCatName} onChange={e => setNewCatName(e.target.value)} required/>
                  <div>
                    <label className="text-xs text-gray-500 mb-1.5 block">Icone</label>
                    <div className="flex flex-wrap gap-2">
                      {CAT_ICONS.map(ic => (
                        <button key={ic} type="button" onClick={() => setNewCatIcon(ic)}
                          className={`w-8 h-8 rounded-lg text-base flex items-center justify-center transition-all ${
                            newCatIcon === ic ? 'bg-brand-600/30 ring-1 ring-brand-500' : 'bg-dark-700 hover:bg-dark-600'
                          }`}>{ic}</button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 mb-1.5 block">Cor</label>
                    <div className="flex gap-2 flex-wrap">
                      {CAT_COLORS_HEX.map(c => (
                        <button key={c} type="button" onClick={() => setNewCatColor(c)}
                          className={`w-6 h-6 rounded-full transition-all ${newCatColor === c ? 'ring-2 ring-offset-2 ring-offset-dark-800 ring-white scale-110' : ''}`}
                          style={{ background: c }}/>
                      ))}
                    </div>
                  </div>
                  <button type="submit" className="btn-primary w-full flex items-center justify-center gap-2">
                    <Plus size={13}/> Criar categoria
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
