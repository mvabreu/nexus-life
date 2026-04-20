# Nexus Life v2 — Dark Theme + IA + Financas

## Novidades desta versao
- Layout 100% dark mode (roxo + cinza escuro)
- Gestao financeira com grafico de 6 meses
- IA para plano de estudos, resumos e flashcards
- Sessoes de estudo integradas com materias
- Planejador de revisao espacada
- Dashboard com grafico radial (6 areas da vida)
- Simulado removido / Estudos reestruturado

## Estrutura de pastas
```
nexus-life/
├── app/
│   ├── layout.tsx              ← HTML global (dark mode)
│   ├── globals.css             ← Estilos dark theme
│   ├── auth/page.tsx           ← Login dark
│   ├── api/ai/route.ts         ← API route Claude AI ← NOVO
│   └── (app)/
│       ├── layout.tsx          ← Sidebar dark
│       ├── page.tsx            ← Dashboard + Radar chart
│       ├── estudos/page.tsx    ← Sessoes + timer + revisoes ← NOVO
│       ├── materias/page.tsx   ← Materias integradas
│       ├── ia/page.tsx         ← IA: plano, resumo, flashcards ← NOVO
│       ├── financas/page.tsx   ← Gestao financeira ← NOVO
│       ├── planner/page.tsx
│       ├── tarefas/page.tsx
│       ├── nutricao/page.tsx
│       ├── fitness/page.tsx
│       ├── habitos/page.tsx
│       ├── progresso/page.tsx
│       └── conquistas/page.tsx
├── lib/
│   ├── supabase.ts
│   ├── types.ts                ← Transaction, Revision adicionados
│   └── store.ts
└── supabase/
    └── schema.sql              ← Tabelas transactions + revisions adicionadas
```

## Instalacao

### 1. Instalar dependencias
```bash
npm install
```

### 2. Variaveis de ambiente
Renomeie `.env.local.example` para `.env.local` e preencha:
```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
ANTHROPIC_API_KEY=sk-ant-...   ← console.anthropic.com
```

### 3. Banco de dados
No SQL Editor do Supabase, rode todo o arquivo `supabase/schema.sql`.
Se ja tinha o banco da v1, rode apenas a parte de financas e revisoes (final do arquivo).

### 4. Rodar
```bash
npm run dev
```

### 5. Deploy Vercel
```bash
git add . && git commit -m "v2 dark theme + IA + financas"
git push origin main
```
No Vercel, adicione a variavel `ANTHROPIC_API_KEY` em Environment Variables.

## Custo
| Servico     | Custo                           |
|-------------|---------------------------------|
| Supabase    | Gratis (500MB, 50k usuarios)    |
| Vercel      | Gratis                          |
| Anthropic   | ~R$5-15/mes (uso pessoal)       |
"# nexus-life" 
