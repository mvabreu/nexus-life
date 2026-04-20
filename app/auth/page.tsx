'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Zap } from 'lucide-react'

export default function AuthPage() {
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [name, setName]         = useState('')
  const [mode, setMode]         = useState<'login' | 'signup'>('login')
  const [loading, setLoading]   = useState(false)
  const [msg, setMsg]           = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true); setMsg('')
    if (mode === 'signup') {
      const { error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name } } })
      if (error) setMsg(error.message)
      else setMsg('Verifique seu e-mail para confirmar!')
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setMsg('E-mail ou senha incorretos.')
      else window.location.href = '/'
    }
    setLoading(false)
  }

  async function loginWithGoogle() {
    await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/` } })
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-dark-900 p-4">
      {/* Background glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-brand-600/10 rounded-full blur-3xl"/>
      </div>

      <div className="w-full max-w-md relative">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-brand-600 rounded-2xl mb-4 glow-purple">
            <Zap size={26} className="text-white"/>
          </div>
          <h1 className="text-2xl font-bold gradient-text">Nexus Life</h1>
          <p className="text-gray-500 text-sm mt-1">Concursos + Vida Completa</p>
        </div>

        <div className="card border-dark-600">
          {/* Tabs */}
          <div className="flex bg-dark-700 rounded-lg p-0.5 mb-6">
            {(['login','signup'] as const).map(m => (
              <button key={m} onClick={() => setMode(m)}
                className={`flex-1 py-2 rounded-md text-sm font-medium transition-all ${
                  mode === m ? 'bg-dark-800 text-brand-400 shadow-sm' : 'text-gray-500 hover:text-gray-300'
                }`}>
                {m === 'login' ? 'Entrar' : 'Criar conta'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="text-xs text-gray-500 mb-1.5 block">Nome completo</label>
                <input className="input" type="text" placeholder="Seu nome" value={name} onChange={e=>setName(e.target.value)} required/>
              </div>
            )}
            <div>
              <label className="text-xs text-gray-500 mb-1.5 block">E-mail</label>
              <input className="input" type="email" placeholder="seu@email.com" value={email} onChange={e=>setEmail(e.target.value)} required/>
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1.5 block">Senha</label>
              <input className="input" type="password" placeholder="••••••••" value={password} onChange={e=>setPassword(e.target.value)} required minLength={6}/>
            </div>
            {msg && (
              <p className={`text-xs p-3 rounded-lg ${msg.includes('Verifique') ? 'bg-green-900/30 text-green-400 border border-green-800/40' : 'bg-red-900/30 text-red-400 border border-red-800/40'}`}>{msg}</p>
            )}
            <button className="btn-primary w-full py-2.5" disabled={loading}>
              {loading ? 'Aguarde...' : mode === 'login' ? 'Entrar' : 'Criar conta'}
            </button>
          </form>

          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-dark-600"/></div>
            <div className="relative flex justify-center"><span className="bg-dark-800 px-3 text-xs text-gray-600">ou</span></div>
          </div>

          <button onClick={loginWithGoogle} className="btn-ghost w-full flex items-center justify-center gap-2">
            <svg width="16" height="16" viewBox="0 0 18 18">
              <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"/>
              <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 009 18z"/>
              <path fill="#FBBC05" d="M3.964 10.707A5.41 5.41 0 013.682 9c0-.593.102-1.17.282-1.707V4.961H.957A8.996 8.996 0 000 9c0 1.452.348 2.827.957 4.039l3.007-2.332z"/>
              <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 00.957 4.961L3.964 7.293C4.672 5.163 6.656 3.58 9 3.58z"/>
            </svg>
            Continuar com Google
          </button>
        </div>
      </div>
    </div>
  )
}
