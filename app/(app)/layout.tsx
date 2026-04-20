'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { useStore } from '@/lib/store'
import { XP_PER_LEVEL } from '@/lib/types'
import {
  LayoutDashboard, Calendar, BookOpen, Apple,
  Dumbbell, TrendingUp, CheckSquare, Trophy,
  LogOut, Flame, Star, Zap, Wallet, Brain,
} from 'lucide-react'

const NAV = [
  { section: 'Principal', items: [
    { href: '/',           icon: LayoutDashboard, label: 'Dashboard'   },
    { href: '/planner',    icon: Calendar,        label: 'Planner'     },
    { href: '/tarefas',    icon: CheckSquare,     label: 'Tarefas'     },
  ]},
  { section: 'Estudos', items: [
    { href: '/estudos',    icon: BookOpen,        label: 'Sessoes'     },
    { href: '/materias',   icon: Brain,           label: 'Materias'    },
    { href: '/ia',         icon: Zap,             label: 'IA Estudos'  },
  ]},
  { section: 'Saude & Vida', items: [
    { href: '/nutricao',   icon: Apple,           label: 'Nutricao'    },
    { href: '/fitness',    icon: Dumbbell,        label: 'Fitness'     },
    { href: '/habitos',    icon: TrendingUp,      label: 'Habitos'     },
  ]},
  { section: 'Financas & Evolucao', items: [
    { href: '/financas',   icon: Wallet,          label: 'Financas'    },
    { href: '/progresso',  icon: TrendingUp,      label: 'Progresso'   },
    { href: '/conquistas', icon: Trophy,          label: 'Conquistas'  },
  ]},
]

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router   = useRouter()
  const { profile, fetchProfile, toastMsg, toastIcon } = useStore()
  const [authChecked, setAuthChecked] = useState(false)

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) { router.push('/auth'); return }
      fetchProfile().then(() => setAuthChecked(true))
    })
  }, [])

  async function logout() {
    await supabase.auth.signOut()
    router.push('/auth')
  }

  if (!authChecked || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-dark-900">
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-gray-500 text-sm">Carregando...</p>
        </div>
      </div>
    )
  }

  const xpInLevel = profile.xp % XP_PER_LEVEL
  const xpPct     = Math.round((xpInLevel / XP_PER_LEVEL) * 100)

  return (
    <div className="flex h-screen bg-dark-900 overflow-hidden">
      {/* SIDEBAR */}
      <aside className="w-52 bg-dark-950 border-r border-dark-700 flex flex-col shrink-0 overflow-y-auto">
        {/* Brand */}
        <div className="p-4 border-b border-dark-700">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-brand-600 rounded-lg flex items-center justify-center glow-purple-sm">
              <Zap size={15} className="text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold gradient-text leading-none">Nexus Life</p>
              <p className="text-[10px] text-gray-600 mt-0.5">Concursos + Vida</p>
            </div>
          </div>
        </div>

        {/* XP Bar */}
        <div className="p-3 border-b border-dark-700">
          <div className="flex justify-between text-[10px] text-gray-500 mb-1.5">
            <span className="text-brand-400 font-medium">Nivel {profile.level}</span>
            <span>{xpInLevel.toLocaleString()} / {XP_PER_LEVEL}</span>
          </div>
          <div className="h-1.5 bg-dark-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-brand-600 to-violet-400 rounded-full transition-all duration-500"
              style={{ width: `${xpPct}%` }}
            />
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-1 overflow-y-auto">
          {NAV.map(sec => (
            <div key={sec.section}>
              <p className="px-4 pt-4 pb-1.5 text-[9px] font-semibold text-gray-600 uppercase tracking-widest">
                {sec.section}
              </p>
              {sec.items.map(item => {
                const active = pathname === item.href
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2.5 px-4 py-2 text-[13px] transition-all border-l-2 ${
                      active
                        ? 'bg-brand-600/10 text-brand-400 border-brand-500 font-medium'
                        : 'text-gray-500 border-transparent hover:bg-dark-800 hover:text-gray-300'
                    }`}
                  >
                    <item.icon size={14} />
                    {item.label}
                  </Link>
                )
              })}
            </div>
          ))}
        </nav>

        {/* Streak + Coins */}
        <div className="p-3 space-y-2 border-t border-dark-700">
          <div className="flex items-center justify-between bg-amber-950/50 border border-amber-800/40 rounded-xl p-2.5">
            <div>
              <p className="text-base font-semibold text-amber-400 leading-none">{profile.streak}</p>
              <p className="text-[10px] text-amber-600">dias seguidos</p>
            </div>
            <Flame size={18} className="text-amber-500" />
          </div>
          <div className="flex items-center justify-between bg-brand-950/30 border border-brand-800/30 rounded-xl p-2.5">
            <div>
              <p className="text-sm font-semibold text-brand-400">{profile.coins.toLocaleString()}</p>
              <p className="text-[10px] text-brand-600">moedas</p>
            </div>
            <Star size={15} className="text-brand-500" />
          </div>
        </div>

        {/* User */}
        <div className="p-3 border-t border-dark-700">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-brand-600 flex items-center justify-center text-white text-xs font-semibold shrink-0">
              {profile.name?.charAt(0).toUpperCase() ?? 'U'}
            </div>
            <p className="text-xs text-gray-400 flex-1 truncate">{profile.name}</p>
            <button onClick={logout} className="text-gray-600 hover:text-gray-300 transition-colors" title="Sair">
              <LogOut size={13} />
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN */}
      <main className="flex-1 overflow-y-auto">{children}</main>

      {/* TOAST */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 bg-dark-800 border border-dark-600 rounded-xl shadow-2xl px-4 py-3 flex items-center gap-3 z-50 text-sm max-w-xs animate-slide-up glow-purple-sm">
          <span className="text-lg">{toastIcon}</span>
          <span className="text-gray-200">{toastMsg}</span>
        </div>
      )}
    </div>
  )
}
