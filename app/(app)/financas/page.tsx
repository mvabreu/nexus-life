'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useStore } from '@/lib/store'
import { Transaction, CreditPurchase, CustomCategory, DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES } from '@/lib/types'
import { format, subMonths, endOfMonth, addMonths } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { Plus, Trash2, CreditCard, TrendingUp, TrendingDown, DollarSign, Tag, X } from 'lucide-react'

type FinTab = 'lancamentos' | 'cartao' | 'categorias'

export default function FinancasPage() {
  const { profile, showToast } = useStore()
  const [tab, setTab]           = useState<FinTab>('lancamentos')
  const [txns, setTxns]         = useState<Transaction[]>([])
  const [credits, setCredits]   = useState<CreditPurchase[]>([])
  const [customCats, setCustomCats] = useState<CustomCategory[]>([])
  const [chartData, setChartData]   = useState<any[]>([])
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), 'yyyy-MM'))

  // Form lançamento
  const [form, setForm] = useState({
    description: '', amount: '', type: 'despesa' as 'receita' | 'despesa',
    category: 'Outros', date: format(new Date(), 'yyyy-MM-dd'),
  })
  // Form cartão
  const [creditForm, setCreditForm] = useState({
    description: '', total_amount: '', installments: '1',
    category: 'Outros', card_name: 'Cartao principal',
    start_date: format(new Date(), 'yyyy-MM-dd'),
  })
  // Form categoria
  const [newCatType, setNewCatType]   = useState<'expense' | 'income'>('expense')
  const [newCatName, setNewCatName]   = useState('')
  const [newCatIcon, setNewCatIcon]   = useState('💳')
  const [newCatColor, setNewCatColor] = useState('#7C3AED')
  const [filterCat, setFilterCat]     = useState('Todas')

  const CAT_ICONS  = ['💳','🏠','🚗','🍔','💊','📚','🎮','✈️','👗','💰','💼','🎵','🛒','⚡','🌐','💡','🎁','🐾']
  const CAT_COLORS = ['#7C3AED','#3B82F6','#10B981','#F59E0B','#EF4444','#EC4899','#14B8A6','#F97316','#8B5CF6','#6366F1','#0EA5E9','#84CC16']

  useEffect(() => { if (profile?.id) { loadAll() } }, [profile?.id, selectedMonth])

  async function loadAll() {
    const start = selectedMonth + '-01'
    const end   = format(endOfMonth(new Date(start + 'T12:00')), 'yyyy-MM-dd')
    const [{ data: t }, { data: cr }, { data: cats }] = await Promise.all([
      supabase.from('transactions').select('*').eq('user_id', profile!.id).gte('date', start).lte('date', end).order('date', { ascending: false }),
      supabase.from('credit_purchases').select('*').eq('user_id', profile!.id).order('start_date', { ascending: false }),
      supabase.from('custom_categories').select('*').eq('user_id', profile!.id),
    ])
    setTxns(t ?? [])
    setCredits(cr ?? [])
    setCustomCats(cats ?? [])
    await loadChart()
  }

  async function loadChart() {
    const months6 = Array.from({ length: 6 }, (_, i) => {
      const d = subMonths(new Date(), 5 - i)
      return { key: format(d, 'yyyy-MM'), label: format(d, 'MMM', { locale: ptBR }) }
    })
    const results = await Promise.all(months6.map(async m => {
      const start = m.key + '-01'
      const end   = format(endOfMonth(new Date(start + 'T12:00')), 'yyyy-MM-dd')
      const { data } = await supabase.from('transactions').select('amount, type').eq('user_id', profile!.id).gte('date', start).lte('date', end)
      const receitas = (data ?? []).filter((t: any) => t.type === 'receita').reduce((a: number, t: any) => a + Number(t.amount), 0)
      const despesas = (data ?? []).filter((t: any) => t.type === 'despesa').reduce((a: number, t: any) => a + Number(t.amount), 0)
      return { mes: m.label, Receitas: receitas, Despesas: despesas }
    }))
    setChartData(results)
  }

  async function addTransaction(e: React.FormEvent) {
    e.preventDefault()
    if (!profile) return
    const { data } = await supabase.from('transactions').insert({
      user_id: profile.id, ...form, amount: Number(form.amount),
    }).select().single()
    if (data) setTxns(prev => [data, ...prev])
    setForm(f => ({ ...f, description: '', amount: '' }))
    showToast(form.type === 'receita' ? '💚' : '💸', 'Lancamento registrado!')
    loadChart()
  }

  async function addCreditPurchase(e: React.FormEvent) {
    e.preventDefault()
    if (!profile) return
    const { data } = await supabase.from('credit_purchases').insert({
      user_id: profile.id,
      description: creditForm.description,
      total_amount: Number(creditForm.total_amount),
      installments: Number(creditForm.installments),
      category: creditForm.category,
      card_name: creditForm.card_name,
      start_date: creditForm.start_date,
    }).select().single()
    if (data) setCredits(prev => [data, ...prev])
    setCreditForm(f => ({ ...f, description: '', total_amount: '' }))
    showToast('💳', `Compra parcelada em ${creditForm.installments}x registrada!`)
  }

  async function addCustomCategory(e: React.FormEvent) {
    e.preventDefault()
    if (!profile || !newCatName.trim()) return
    const { data } = await supabase.from('custom_categories').insert({
      user_id: profile.id, type: newCatType === 'expense' ? 'expense' : 'income',
      name: newCatName.trim(), icon: newCatIcon, color: newCatColor,
    }).select().single()
    if (data) { setCustomCats(prev => [...prev, data]); showToast('🏷️', 'Categoria criada!') }
    setNewCatName('')
  }

  async function deleteCustomCategory(id: string) {
    await supabase.from('custom_categories').delete().eq('id', id)
    setCustomCats(prev => prev.filter(c => c.id !== id))
  }

  async function deleteTxn(id: string) {
    await supabase.from('transactions').delete().eq('id', id)
    setTxns(prev => prev.filter(t => t.id !== id))
    loadChart()
  }

  async function deleteCredit(id: string) {
    await supabase.from('credit_purchases').delete().eq('id', id)
    setCredits(prev => prev.filter(c => c.id !== id))
  }

  // Parcelas do mês atual por cartão
  const currentMonthCredits = credits.flatMap(c => {
    const installmentAmount = Number(c.total_amount) / c.installments
    return Array.from({ length: c.installments }, (_, i) => {
      const monthDate = format(addMonths(new Date(c.start_date + 'T12:00'), i), 'yyyy-MM')
      if (monthDate === selectedMonth) {
        return { ...c, installmentNum: i + 1, installmentAmount }
      }
      return null
    }).filter(Boolean)
  }) as (CreditPurchase & { installmentNum: number; installmentAmount: number })[]

  const totalCredit = currentMonthCredits.reduce((a, c) => a + c.installmentAmount, 0)
  const receitas    = txns.filter(t => t.type === 'receita').reduce((a, t) => a + Number(t.amount), 0)
  const despesas    = txns.filter(t => t.type === 'despesa').reduce((a, t) => a + Number(t.amount), 0) + totalCredit
  const saldo       = receitas - despesas

  const allExpCats  = [...DEFAULT_EXPENSE_CATEGORIES, ...customCats.filter(c => c.type === 'expense').map(c => c.name)]
  const allIncCats  = [...DEFAULT_INCOME_CATEGORIES,  ...customCats.filter(c => c.type === 'income').map(c => c.name)]
  const currentCats = form.type === 'despesa' ? allExpCats : allIncCats

  // Agrupa despesas + parcelas do cartao por categoria
  const byCategory = (() => {
    const acc: Record<string, number> = {}
    txns.filter(t => t.type === 'despesa').forEach(t => {
      acc[t.category] = (acc[t.category] ?? 0) + Number(t.amount)
    })
    currentMonthCredits.forEach(c => {
      acc[c.category] = (acc[c.category] ?? 0) + c.installmentAmount
    })
    return acc
  })()
  const catList = Object.entries(byCategory).sort((a, b) => b[1] - a[1])

  // Lista unificada: transacoes normais + parcelas do cartao do mes
  const allItems = [
    ...txns.map(t => ({
      id:          t.id,
      type:        t.type as 'receita' | 'despesa' | 'cartao',
      description: t.description,
      amount:      Number(t.amount),
      category:    t.category,
      date:        t.date,
      extra:       null as null | string,
      txnId:       t.id,
    })),
    ...currentMonthCredits.map(c => ({
      id:          `credit-${c.id}-${c.installmentNum}`,
      type:        'cartao' as 'receita' | 'despesa' | 'cartao',
      description: c.description,
      amount:      c.installmentAmount,
      category:    c.category,
      date:        format(addMonths(new Date(c.start_date + 'T12:00'), c.installmentNum - 1), 'yyyy-MM-dd'),
      extra:       `${c.card_name} · ${c.installmentNum}/${c.installments}`,
      txnId:       null as null | string,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date))

  const allCategories = ['Todas', ...Array.from(new Set(allItems.map(i => i.category)))]
  const visibleItems  = filterCat === 'Todas' ? allItems : allItems.filter(i => i.category === filterCat)
  // Mantém compatibilidade com variavel antiga usada em outros lugares
  const visibleTxns = txns
  const filterCats  = allCategories
  const fmtBRL      = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

  const months6 = Array.from({ length: 6 }, (_, i) => {
    const d = subMonths(new Date(), 5 - i)
    return { key: format(d, 'yyyy-MM'), label: format(d, "MMM/yy", { locale: ptBR }) }
  })

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-100">Gestao Financeira</h1>
          <p className="text-gray-500 text-sm mt-0.5">Receitas, despesas e cartao de credito</p>
        </div>
        <select className="input w-36" value={selectedMonth} onChange={e => setSelectedMonth(e.target.value)}>
          {months6.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
        </select>
      </div>

      {/* Resumo */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="card border-green-800/30">
          <div className="flex items-center gap-2 mb-2"><TrendingUp size={15} className="text-green-400"/><span className="text-xs text-gray-500">Receitas</span></div>
          <p className="text-xl font-bold text-green-400">{fmtBRL(receitas)}</p>
        </div>
        <div className="card border-red-800/30">
          <div className="flex items-center gap-2 mb-2"><TrendingDown size={15} className="text-red-400"/><span className="text-xs text-gray-500">Despesas</span></div>
          <p className="text-xl font-bold text-red-400">{fmtBRL(despesas)}</p>
          {totalCredit > 0 && <p className="text-xs text-orange-400 mt-0.5">incl. {fmtBRL(totalCredit)} cartao</p>}
        </div>
        <div className="card border-brand-800/30">
          <div className="flex items-center gap-2 mb-2"><CreditCard size={15} className="text-orange-400"/><span className="text-xs text-gray-500">Cartao (mes)</span></div>
          <p className="text-xl font-bold text-orange-400">{fmtBRL(totalCredit)}</p>
          {currentMonthCredits.length > 0 && <p className="text-xs text-gray-600 mt-0.5">{currentMonthCredits.length} parcela(s)</p>}
        </div>
        <div className={`card ${saldo >= 0 ? 'border-brand-800/30' : 'border-red-800/30'}`}>
          <div className="flex items-center gap-2 mb-2"><DollarSign size={15} className={saldo >= 0 ? 'text-brand-400' : 'text-red-400'}/><span className="text-xs text-gray-500">Saldo</span></div>
          <p className={`text-xl font-bold ${saldo >= 0 ? 'text-brand-400' : 'text-red-400'}`}>{fmtBRL(saldo)}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-dark-800 rounded-xl p-1 mb-6 border border-dark-600">
        {([
          { key: 'lancamentos', label: '💰 Lancamentos'    },
          { key: 'cartao',      label: '💳 Cartao/Parcelas' },
          { key: 'categorias',  label: '🏷️ Categorias'     },
        ] as const).map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
              tab === t.key ? 'bg-brand-600 text-white' : 'text-gray-400 hover:text-gray-200 hover:bg-dark-700'
            }`}>{t.label}</button>
        ))}
      </div>

      {/* ── TAB LANCAMENTOS ── */}
      {tab === 'lancamentos' && (
        <div className="grid grid-cols-3 gap-6">
          <div className="col-span-2 space-y-4">
            {/* Gráfico */}
            <div className="card">
              <p className="section-title">Ultimos 6 meses</p>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={chartData} barGap={2}>
                  <XAxis dataKey="mes" tick={{ fill:'#6b7280', fontSize:11 }} axisLine={false} tickLine={false}/>
                  <YAxis tick={{ fill:'#6b7280', fontSize:10 }} axisLine={false} tickLine={false} tickFormatter={v=>`R$${(v/1000).toFixed(0)}k`}/>
                  <Tooltip contentStyle={{ background:'#1C1C28', border:'1px solid #32324A', borderRadius:8 }}
                    labelStyle={{ color:'#d1d5db', fontSize:12 }}
                    formatter={(v:number,name:string) => [fmtBRL(v),name]}/>
                  <Bar dataKey="Receitas" fill="#22c55e" radius={[3,3,0,0]} opacity={0.8}/>
                  <Bar dataKey="Despesas" fill="#ef4444" radius={[3,3,0,0]} opacity={0.8}/>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Lista */}
            <div className="card">
              <div className="flex items-center gap-2 mb-4 flex-wrap">
                <p className="section-title mb-0 flex-1">Transacoes</p>
                {allCategories.map(c => (
                  <button key={c} onClick={() => setFilterCat(c)}
                    className={`px-2 py-1 rounded-lg text-xs transition-all ${
                      filterCat === c ? 'bg-brand-600 text-white' : 'bg-dark-700 text-gray-500 hover:text-gray-200'
                    }`}>{c}</button>
                ))}
              </div>
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {visibleItems.length === 0 && <p className="text-center text-gray-600 py-6 text-sm">Nenhuma transacao</p>}
                {visibleItems.map(item => (
                  <div key={item.id} className="flex items-center gap-3 p-3 bg-dark-750 rounded-lg group">
                    <div className={`w-2 h-2 rounded-full shrink-0 ${
                      item.type === 'receita' ? 'bg-green-500' :
                      item.type === 'cartao'  ? 'bg-orange-400' : 'bg-red-500'
                    }`}/>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm text-gray-200 truncate">{item.description}</p>
                        {item.type === 'cartao' && (
                          <span className="text-[10px] bg-orange-900/40 text-orange-400 border border-orange-800/30 px-1.5 py-0.5 rounded-full shrink-0">
                            cartao
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-600">
                        {item.date} · {item.category}
                        {item.extra && <span className="text-gray-700"> · {item.extra}</span>}
                      </p>
                    </div>
                    <span className={`text-sm font-semibold ${
                      item.type === 'receita' ? 'text-green-400' :
                      item.type === 'cartao'  ? 'text-orange-400' : 'text-red-400'
                    }`}>
                      {item.type === 'receita' ? '+' : '-'}{fmtBRL(item.amount)}
                    </span>
                    {item.txnId && (
                      <button onClick={() => deleteTxn(item.txnId!)} className="text-dark-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all">
                        <Trash2 size={13}/>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Form + categorias por tipo */}
          <div className="space-y-4">
            <form onSubmit={addTransaction} className="card">
              <p className="section-title">Novo lancamento</p>
              <div className="space-y-3">
                <div className="flex bg-dark-700 rounded-lg p-0.5">
                  {(['despesa','receita'] as const).map(tp => (
                    <button key={tp} type="button"
                      onClick={() => setForm(f => ({ ...f, type: tp, category: tp === 'despesa' ? 'Outros' : 'Salario' }))}
                      className={`flex-1 py-1.5 rounded-md text-xs font-medium transition-all ${
                        form.type === tp ? tp === 'despesa' ? 'bg-red-600 text-white' : 'bg-green-600 text-white' : 'text-gray-500'
                      }`}>
                      {tp === 'despesa' ? '💸 Despesa' : '💚 Receita'}
                    </button>
                  ))}
                </div>
                <input className="input" placeholder="Descricao" value={form.description} onChange={e => setForm(f => ({...f, description: e.target.value}))} required/>
                <input className="input" type="number" step="0.01" min="0" placeholder="Valor (R$)" value={form.amount} onChange={e => setForm(f => ({...f, amount: e.target.value}))} required/>
                <select className="input" value={form.category} onChange={e => setForm(f => ({...f, category: e.target.value}))}>
                  {currentCats.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <input className="input" type="date" value={form.date} onChange={e => setForm(f => ({...f, date: e.target.value}))}/>
                <button type="submit" className="btn-primary w-full flex items-center justify-center gap-2">
                  <Plus size={14}/> Lancar
                </button>
              </div>
            </form>

            {catList.length > 0 && (
              <div className="card">
                <p className="section-title">Por categoria</p>
                <div className="space-y-2">
                  {catList.slice(0, 6).map(([c, v]) => (
                    <div key={c}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-gray-400">{c}</span>
                        <span className="text-red-400 font-medium">{fmtBRL(v)}</span>
                      </div>
                      <div className="h-1 bg-dark-700 rounded-full overflow-hidden">
                        <div className="h-full bg-red-600/60 rounded-full"
                          style={{ width: `${Math.min((v/(catList[0][1]))*100, 100)}%` }}/>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── TAB CARTAO ── */}
      {tab === 'cartao' && (
        <div className="grid grid-cols-3 gap-6">
          <div>
            <form onSubmit={addCreditPurchase} className="card">
              <p className="section-title">Nova compra parcelada</p>
              <div className="space-y-3">
                <input className="input" placeholder="Descricao (ex: iPhone 15)" value={creditForm.description} onChange={e => setCreditForm(f=>({...f,description:e.target.value}))} required/>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">Total (R$)</label>
                    <input className="input" type="number" step="0.01" min="0" placeholder="1200.00" value={creditForm.total_amount} onChange={e => setCreditForm(f=>({...f,total_amount:e.target.value}))} required/>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">Parcelas</label>
                    <select className="input" value={creditForm.installments} onChange={e => setCreditForm(f=>({...f,installments:e.target.value}))}>
                      {[1,2,3,4,5,6,7,8,9,10,11,12,18,24].map(n=><option key={n} value={n}>{n}x</option>)}
                    </select>
                  </div>
                </div>
                {creditForm.total_amount && (
                  <p className="text-xs text-gray-500 text-center">
                    = {fmtBRL(Number(creditForm.total_amount)/Number(creditForm.installments))} / mes
                  </p>
                )}
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Cartao</label>
                  <input className="input" placeholder="Nome do cartao" value={creditForm.card_name} onChange={e => setCreditForm(f=>({...f,card_name:e.target.value}))}/>
                </div>
                <select className="input" value={creditForm.category} onChange={e => setCreditForm(f=>({...f,category:e.target.value}))}>
                  {allExpCats.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Primeira parcela</label>
                  <input className="input" type="date" value={creditForm.start_date} onChange={e => setCreditForm(f=>({...f,start_date:e.target.value}))}/>
                </div>
                <button type="submit" className="btn-primary w-full flex items-center justify-center gap-2">
                  <CreditCard size={14}/> Registrar parcelamento
                </button>
              </div>
            </form>
          </div>

          <div className="col-span-2 space-y-4">
            {/* Parcelas do mês */}
            {currentMonthCredits.length > 0 && (
              <div className="card border-orange-800/30">
                <div className="flex items-center justify-between mb-3">
                  <p className="section-title mb-0">Parcelas em {selectedMonth}</p>
                  <span className="text-sm font-semibold text-orange-400">{fmtBRL(totalCredit)}</span>
                </div>
                <div className="space-y-2">
                  {currentMonthCredits.map(c => (
                    <div key={`${c.id}-${c.installmentNum}`} className="flex items-center gap-3 p-3 bg-dark-750 rounded-lg">
                      <CreditCard size={14} className="text-orange-400 shrink-0"/>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-gray-200 truncate">{c.description}</p>
                        <p className="text-xs text-gray-500">{c.card_name} · {c.category} · parcela {c.installmentNum}/{c.installments}</p>
                      </div>
                      <span className="text-sm font-semibold text-orange-400">{fmtBRL(c.installmentAmount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Todos os parcelamentos */}
            <div className="card">
              <p className="section-title">Todos os parcelamentos</p>
              {credits.length === 0 ? (
                <p className="text-center text-gray-600 py-8 text-sm">Nenhum parcelamento cadastrado</p>
              ) : (
                <div className="space-y-3">
                  {credits.map(c => {
                    const installmentAmt = Number(c.total_amount) / c.installments
                    const endDate = format(addMonths(new Date(c.start_date + 'T12:00'), c.installments - 1), 'MM/yyyy')
                    const paidCount = Math.min(
                      Math.max(0, Math.round((new Date().getTime() - new Date(c.start_date + 'T12:00').getTime()) / (30 * 86400000))),
                      c.installments
                    )
                    return (
                      <div key={c.id} className="p-4 bg-dark-750 rounded-xl border border-dark-600">
                        <div className="flex items-start gap-3">
                          <CreditCard size={16} className="text-orange-400 mt-0.5 shrink-0"/>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-1">
                              <p className="text-sm font-medium text-gray-200">{c.description}</p>
                              <button onClick={() => deleteCredit(c.id)} className="text-dark-500 hover:text-red-400 transition-colors">
                                <Trash2 size={13}/>
                              </button>
                            </div>
                            <p className="text-xs text-gray-500 mb-2">{c.card_name} · {c.category}</p>
                            <div className="flex items-center justify-between text-xs mb-2">
                              <span className="text-gray-400">{fmtBRL(installmentAmt)}/mes</span>
                              <span className="text-gray-500">{paidCount}/{c.installments} parcelas · ate {endDate}</span>
                              <span className="text-orange-400 font-medium">Total: {fmtBRL(Number(c.total_amount))}</span>
                            </div>
                            <div className="h-1.5 bg-dark-600 rounded-full overflow-hidden">
                              <div className="h-full bg-orange-500/60 rounded-full transition-all"
                                style={{ width: `${(paidCount/c.installments)*100}%` }}/>
                            </div>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── TAB CATEGORIAS ── */}
      {tab === 'categorias' && (
        <div className="grid grid-cols-2 gap-6">
          {/* Form nova categoria */}
          <div>
            <form onSubmit={addCustomCategory} className="card">
              <p className="section-title">Nova categoria financeira</p>
              <div className="space-y-4">
                <div className="flex bg-dark-700 rounded-lg p-0.5">
                  {(['expense','income'] as const).map(tp => (
                    <button key={tp} type="button" onClick={() => setNewCatType(tp)}
                      className={`flex-1 py-2 rounded-md text-xs font-medium transition-all ${
                        newCatType === tp ? tp === 'expense' ? 'bg-red-600 text-white' : 'bg-green-600 text-white' : 'text-gray-500'
                      }`}>
                      {tp === 'expense' ? '💸 Despesa' : '💚 Receita'}
                    </button>
                  ))}
                </div>
                <input className="input" placeholder="Nome da categoria" value={newCatName} onChange={e => setNewCatName(e.target.value)} required/>
                <div>
                  <label className="text-xs text-gray-500 mb-2 block">Icone</label>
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
                  <label className="text-xs text-gray-500 mb-2 block">Cor</label>
                  <div className="flex flex-wrap gap-2">
                    {CAT_COLORS.map(c => (
                      <button key={c} type="button" onClick={() => setNewCatColor(c)}
                        className={`w-6 h-6 rounded-full transition-all ${newCatColor === c ? 'ring-2 ring-offset-2 ring-offset-dark-800 ring-white scale-110' : ''}`}
                        style={{ background: c }}/>
                    ))}
                  </div>
                </div>
                <button type="submit" className="btn-primary w-full flex items-center justify-center gap-2">
                  <Plus size={14}/> Criar categoria
                </button>
              </div>
            </form>
          </div>

          {/* Categorias existentes */}
          <div className="space-y-4">
            <div className="card">
              <p className="section-title">Categorias de despesa</p>
              <div className="flex flex-wrap gap-2 mb-4">
                {DEFAULT_EXPENSE_CATEGORIES.map(c => (
                  <span key={c} className="badge bg-dark-700 text-gray-400 border border-dark-600 text-xs">{c}</span>
                ))}
              </div>
              {customCats.filter(c => c.type === 'expense').length > 0 && (
                <>
                  <p className="text-xs text-gray-600 mb-2">Customizadas</p>
                  <div className="space-y-2">
                    {customCats.filter(c => c.type === 'expense').map(c => (
                      <div key={c.id} className="flex items-center gap-2.5 p-2 bg-dark-750 rounded-lg">
                        <span>{c.icon}</span>
                        <div className="w-3 h-3 rounded-full" style={{ background: c.color }}/>
                        <span className="text-sm text-gray-200 flex-1">{c.name}</span>
                        <button onClick={() => deleteCustomCategory(c.id)} className="text-dark-500 hover:text-red-400">
                          <X size={13}/>
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="card">
              <p className="section-title">Categorias de receita</p>
              <div className="flex flex-wrap gap-2 mb-4">
                {DEFAULT_INCOME_CATEGORIES.map(c => (
                  <span key={c} className="badge bg-dark-700 text-gray-400 border border-dark-600 text-xs">{c}</span>
                ))}
              </div>
              {customCats.filter(c => c.type === 'income').length > 0 && (
                <>
                  <p className="text-xs text-gray-600 mb-2">Customizadas</p>
                  <div className="space-y-2">
                    {customCats.filter(c => c.type === 'income').map(c => (
                      <div key={c.id} className="flex items-center gap-2.5 p-2 bg-dark-750 rounded-lg">
                        <span>{c.icon}</span>
                        <div className="w-3 h-3 rounded-full" style={{ background: c.color }}/>
                        <span className="text-sm text-gray-200 flex-1">{c.name}</span>
                        <button onClick={() => deleteCustomCategory(c.id)} className="text-dark-500 hover:text-red-400">
                          <X size={13}/>
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
