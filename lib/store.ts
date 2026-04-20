import { create } from 'zustand'
import { Profile } from './types'
import { supabase } from './supabase'

interface AppState {
  profile: Profile | null
  loading: boolean
  toastMsg: string
  toastIcon: string

  setProfile: (p: Profile) => void
  fetchProfile: () => Promise<void>
  addXP: (amount: number) => Promise<void>
  showToast: (icon: string, msg: string) => void
}

export const useStore = create<AppState>((set, get) => ({
  profile: null,
  loading: true,
  toastMsg: '',
  toastIcon: '',

  setProfile: (p) => set({ profile: p }),

  fetchProfile: async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { set({ loading: false }); return }

    let { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()

    // Se perfil nao existe (trigger pode ter falhado), cria manualmente
    if (!data) {
      const { data: created } = await supabase
        .from('profiles')
        .insert({
          id: user.id,
          name: user.user_metadata?.full_name
            ?? user.email?.split('@')[0]
            ?? 'Usuario',
          avatar_url: user.user_metadata?.avatar_url ?? null,
        })
        .select('*')
        .single()
      data = created
    }

    set({ profile: data ?? null, loading: false })
  },

  addXP: async (amount) => {
    const { profile } = get()
    if (!profile) return

    const newXP    = profile.xp + amount
    const newLevel = Math.floor(newXP / 1000) + 1
    const newCoins = profile.coins + Math.floor(amount / 10)

    await supabase
      .from('profiles')
      .update({ xp: newXP, level: newLevel, coins: newCoins })
      .eq('id', profile.id)

    set({ profile: { ...profile, xp: newXP, level: newLevel, coins: newCoins } })
    get().showToast('\u26A1', `+${amount} XP ganhos!`)
  },

  showToast: (icon, msg) => {
    set({ toastIcon: icon, toastMsg: msg })
    setTimeout(() => set({ toastMsg: '', toastIcon: '' }), 3000)
  },
}))
