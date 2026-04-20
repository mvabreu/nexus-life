export interface Profile {
  id: string; name: string | null; avatar_url: string | null
  level: number; xp: number; coins: number; streak: number
  last_active: string; created_at: string
}
export interface Task {
  id: string; user_id: string; title: string
  category: 'pessoal' | 'estudos' | 'saude' | 'casa' | 'urgente'
  done: boolean; xp_reward: number; due_date: string | null; created_at: string
}
export interface Habit {
  id: string; user_id: string; name: string; icon: string
  description: string | null; current_streak: number; best_streak: number
  xp_reward: number; created_at: string; completed_today?: boolean
}
export interface HabitLog {
  id: string; habit_id: string; user_id: string; completed_at: string
}
export interface Subject {
  id: string; user_id: string; name: string; color: string
  target_hours: number; studied_hours: number
  questions_correct: number; questions_total: number; created_at: string
}
export interface StudySession {
  id: string; user_id: string; subject_id: string | null; subject_name: string
  topic: string | null; duration_min: number; questions_done: number
  xp_earned: number; session_date: string; created_at: string
}
export interface Revision {
  id: string; user_id: string; subject_id: string | null; subject_name: string
  topic: string; scheduled_date: string; done: boolean; created_at: string
}
export interface Meal {
  id: string; user_id: string; name: string
  meal_type: 'cafe' | 'almoco' | 'lanche' | 'jantar' | 'ceia'
  calories: number; protein: number; carbs: number; fat: number
  eaten_at: string; created_at: string
}
export interface WaterLog {
  id: string; user_id: string; glasses: number; log_date: string
}
export interface Workout {
  id: string; user_id: string; name: string
  workout_type: 'musculacao' | 'cardio' | 'yoga' | 'outro'
  duration_min: number; calories_burned: number; done: boolean
  workout_date: string; created_at: string; exercises?: Exercise[]
}
export interface Exercise {
  id: string; workout_id: string; name: string
  sets: number; reps: number; weight_kg: number; done: boolean
}
// FINANCAS
export interface Transaction {
  id: string; user_id: string; description: string
  amount: number; type: 'receita' | 'despesa'
  category: string; date: string; created_at: string
}
export interface Achievement {
  id: string; key: string; name: string
  description: string | null; icon: string; xp_reward: number
}
export interface UserAchievement {
  id: string; user_id: string; achievement_id: string
  earned_at: string; achievement?: Achievement
}

export const XP_PER_LEVEL = 1000
export function levelFromXP(xp: number) { return Math.floor(xp / XP_PER_LEVEL) + 1 }
export function xpProgress(xp: number)  { return xp % XP_PER_LEVEL }

export const EXPENSE_CATEGORIES = ['Moradia','Alimentacao','Transporte','Saude','Educacao','Lazer','Vestuario','Assinaturas','Investimento','Outros']
export const INCOME_CATEGORIES  = ['Salario','Freelance','Investimentos','Aluguel','Outros']

// QUESTOES ERRADAS
export interface WrongQuestion {
  id: string; user_id: string; subject_id: string | null
  subject_name: string; topic: string; question: string
  user_answer: string | null; correct_answer: string | null
  notes: string | null; reviewed: boolean; created_at: string
}

// PLANOS DE ESTUDO SALVOS
export interface StudyPlan {
  id: string; user_id: string; title: string
  content: string; exam_date: string | null; created_at: string
}

// CATEGORIAS CUSTOMIZADAS
export interface CustomCategory {
  id: string; user_id: string; type: 'task' | 'expense' | 'income'
  name: string; color: string; icon: string; created_at: string
}

// CARTAO DE CREDITO / PARCELAMENTOS
export interface CreditPurchase {
  id: string; user_id: string; description: string
  total_amount: number; installments: number; start_date: string
  category: string; card_name: string; created_at: string
}

// Categorias default de tarefas
export const DEFAULT_TASK_CATEGORIES = ['pessoal','estudos','saude','casa','urgente'] as const
export const DEFAULT_EXPENSE_CATEGORIES = ['Moradia','Alimentacao','Transporte','Saude','Educacao','Lazer','Vestuario','Assinaturas','Investimento','Outros']
export const DEFAULT_INCOME_CATEGORIES  = ['Salario','Freelance','Investimentos','Aluguel','Outros']
