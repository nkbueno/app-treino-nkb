# 🧭 Decisões de Design & Arquitetura Técnica — SwimLift Pratique

Este documento consolida as decisões fechadas para a v1 do aplicativo, a stack técnica, o modelo de dados offline-first e o plano de implementação.

---

## 1. Decisões Fechadas

| Dimensão | Decisão Definida | Motivo |
| :--- | :--- | :--- |
| **Plataforma** | **PWA Instalável focado em Android** (React + TypeScript + Vite + Tailwind) | Instala via Chrome Android como WebAPK em tela cheia na tela inicial, zero burocracia de Play Store, atualiza rápido e suporta Wake Lock + Vibration API nativamente. |
| **Persistência** | **100% Local no Celular (Offline-first com IndexedDB)** + Exportação/Importação JSON | Independente do Notion; abertura instantânea e zero risco de perder dados se o sinal falhar na Pratique. |
| **Vídeos dos Movimentos** | **YouTube sob demanda (lazy embed)** + ilustrações locais offline | Simplifica curadoria e tamanho do app; ilustrações locais garantem uso imediato offline e não interrompem música no fone até o usuário clicar em play. |
| **Academia Cheia** | **Ordem livre durante a sessão + Plano B por exercício** | Permite pular aparelhos ocupados ou trocar para um substituto equivalente mantendo o histórico de carga separado. |
| **Evolução de Fichas** | **Editor de Treinos no App + Importação de JSON** | Facilita ajustes rápidos no celular e permite importar fichas novas geradas pelo assistente em 1 toque sem perder o histórico. |
| **Registro de Cargas** | **Série a série com memória automática da última sessão + sugestão de progressão** | Entrega base imediata do peso anterior em cada exercício, com ajustes de 1 mão (`−`/`+`) e unidades claras (`placas`, `kg/halter`, `kg total`, `corporal`). |
| **Identidade Visual** | **Tema Claro Aquático de alto contraste** (+ alternância opcional para Modo Escuro) | Combina com as 17 ilustrações de fundo branco já prontas e oferece leitura excelente sob iluminação forte de academia. |

---

## 2. Arquitetura Técnica & Stack

- **Core:** React 19 (ou 18) + TypeScript + Vite
- **Estilo:** Tailwind CSS + tokens semânticos (`tabular-nums` para cargas/timers, alvos de toque ≥ 48px)
- **Ícones:** `lucide-react`
- **PWA & Cache Offline:** `vite-plugin-pwa` (Workbox)
  - Pré-cache de todo o bundle JS/CSS, fontes locais/sistema, `workout_plan.json` inicial e das **17 imagens** em `assets/images/`.
  - `manifest.webmanifest` com `display: "standalone"`, `orientation: "portrait"`, `theme_color: "#0284C7"` e ícones Android (192×192, 512×512 e maskable).
- **Banco de Dados Local:** **IndexedDB** via **Dexie.js**
  - Mais robusto que `localStorage` para histórico crescente, consultas rápidas por `exerciseId` ("última carga", "melhor marca") e integridade transacional.
  - Solicita `navigator.storage.persist()` ao iniciar para evitar limpeza automática pelo Android.

### Recursos Nativos no Android via Web APIs
1. **Manter Tela Acesa (`Screen Wake Lock API`):** ativa automaticamente ao entrar no *Modo Treino Ativo* (configurável nas preferências) e re-solicita o lock ao retornar à aba (`document.visibilitychange`).
2. **Feedback Tátil (`navigator.vibrate`):** pulso curto (`35ms`) ao marcar série; padrão duplo (`[150, 80, 150]`) ao zerar o descanso ou bater metas da Prancha.
3. **Alerta Sonoro Opcional (`Web Audio API`):** beep suave sintetizado (tom curto, sem arquivo externo) com botão de silenciar direto na barra do timer — pensado para conviver bem com música no fone Bluetooth.
4. **Timer à Prova de Background:** salva `restEndsAt` (timestamp UTC em ms) no estado persistido. Mesmo bloqueando a tela ou trocando de app, o tempo restante permanece exato ao voltar.

---

## 3. Modelo de Dados (TypeScript / IndexedDB)

```ts
export type LoadUnit =
  | 'placas'
  | 'kg_per_dumbbell'
  | 'kg_total'
  | 'bodyweight';

export type ShoulderStatus = 'good' | 'mild_fatigue' | 'pain';

export interface PlanBExercise {
  name: string;
  muscles: string;
  loadUnit: LoadUnit;
  equipmentPratique: string;
  howTo: string;
  beginnerTip: string;
  youtubeVideoId?: string;
  videoSearchQuery: string;
}

export interface ExerciseDefinition {
  id: string;                 // ex: "a02" ou UUID para exercícios criados pelo usuário
  order: number;
  block: string;              // "Aquecimento & Ombros" | "Força Principal" | "Core & Estabilidade"
  name: string;
  muscles: string;
  sets: number;
  repsLabel: string;          // ex: "10–12", "30–45 seg", "10 cada perna"
  repMin: number;
  repMax: number;
  unilateral: boolean;
  timed: boolean;             // true para Prancha (usa cronômetro integrado)
  restSeconds: number;
  loadUnit: LoadUnit;
  isUpgrade?: boolean;
  image?: string;             // caminho local opcional (ex: "assets/images/...")
  youtubeVideoId?: string;    // ID do vídeo curto no YouTube
  videoSearchQuery: string;   // fallback de busca
  equipmentPratique: string;
  howTo: string;
  beginnerTip: string;
  poolTransfer?: string;
  planB?: PlanBExercise;
}

export interface WorkoutTemplate {
  id: string;                 // ex: "dia_a", "dia_b" ou UUID
  code: string;               // "A", "B", "C"...
  title: string;
  shortTitle: string;
  themeColor: string;         // "#0284C7", "#0D9488", etc.
  estimatedMinutes: number;
  poolFocus?: string;
  muscleTags: string[];
  infographicImage?: string;
  optionalWarmupNote?: string;
  activeInRotation: boolean;  // participa da sugestão automática na Home
  isDefault?: boolean;        // identifica os planos originais Dia A / Dia B
  exercises: ExerciseDefinition[];
  updatedAt: string;
}

export interface SetLog {
  setNumber: number;
  weight: number | null;      // null quando peso corporal puro
  loadUnit: LoadUnit;
  reps: number | null;        // preenchido para exercícios de repetição
  durationSeconds?: number;   // preenchido para exercícios timed (Prancha)
  leftDone?: boolean;         // auxílio visual para unilaterais
  rightDone?: boolean;
  completed: boolean;
  completedAt?: string;
}

export interface SessionExerciseEntry {
  exerciseId: string;
  exerciseName: string;       // snapshot para preservar histórico se o treino for editado depois
  usedPlanB: boolean;
  planBName?: string;
  historyKey: string;         // `${exerciseId}::main` ou `${exerciseId}::planB` (separa cargas!)
  orderCompleted?: number;
  skipped: boolean;
  note?: string;
  sets: SetLog[];
}

export interface WorkoutSession {
  id: string;
  workoutId: string;
  workoutCode: string;
  workoutTitle: string;
  status: 'in_progress' | 'completed' | 'abandoned';
  startedAt: string;
  finishedAt?: string;
  durationSeconds?: number;
  swimTomorrow: boolean;
  shoulderStatus?: ShoulderStatus;
  notes?: string;
  currentExerciseId?: string;
  restTimer?: {
    endsAt: number;           // epoch ms
    totalSeconds: number;
    exerciseId: string;
  } | null;
  entries: SessionExerciseEntry[];
}

export interface SwimLog {
  date: string;               // "YYYY-MM-DD" (chave primária)
  swam: boolean;
  note?: string;
}

export interface UserSettings {
  id: 'singleton';
  theme: 'light' | 'dark' | 'system';
  keepScreenOn: boolean;
  vibrationEnabled: boolean;
  soundEnabled: boolean;
  programStartDate: string;   // calcula automaticamente Semana 1..4+
  videoOverrides: Record<string, string>; // exerciseId -> youtubeVideoId customizado
}
```

### Tabelas no IndexedDB (Dexie)
- `workouts`: `&id, code, activeInRotation`
- `sessions`: `&id, workoutId, status, startedAt, finishedAt`
- `exerciseHistoryIndex` *(ou consulta indexada em `sessions`)*: busca instantânea das últimas sessões por `historyKey` (`a02::main`, `a02::planB`, etc.)
- `swimLogs`: `&date`
- `settings`: `&id`

### Contrato de Portabilidade JSON (Importar / Exportar)
- **Exportação Completa (`swimlift-backup-YYYY-MM-DD.json`):** `{ schemaVersion: 1, exportedAt, workouts, sessions, swimLogs, settings }`.
- **Importação de Treino Único (`swimlift-workout.json`):** aceita um `WorkoutTemplate` (ou array de `WorkoutTemplate`) validado na entrada; cria um treino novo ou atualiza um existente **sem apagar ou sobrescrever `sessions`**.

---

## 4. Direção Visual & Design System

- **Estética:** Clean esportivo-aquático, leitura instantânea em movimento, inspirado na limpeza visual das 17 ilustrações anatômicas de fundo branco.
- **Paleta Semântica:**
  - Fundo principal (Light): `#F8FAFC` (Slate 50) com cards `#FFFFFF` e bordas suaves `#E2E8F0`.
  - Dia A: `#0284C7` (Sky 600)
  - Dia B: `#0D9488` (Teal 600)
  - Véspera de Piscina (RIR 1–2): `#D97706` (Amber 600) sobre fundo `#FEF3C7`
  - Concluído / Evolução de Carga: `#10B981` (Emerald 500)
  - Alerta de Ombro: `#EF4444` (Red 500)
  - Modo Escuro (opcional): fundo `#0F172A` com molduras claras (`#F8FAFC`, cantos arredondados) apenas ao redor das ilustrações para preservar o contraste anatômico.
- **Tipografia:** Sans-serif geométrica limpa (`Inter` / system UI), números de carga, reps e cronômetro sempre em `font-variant-numeric: tabular-nums` para não tremer durante a contagem.

---

## 5. Estratégia de Deploy & Uso no Android

1. Hospedagem estática gratuita em **HTTPS** (ex.: Vercel, Cloudflare Pages ou GitHub Pages) — obrigatório para o Android habilitar instalação PWA e Service Worker.
2. No celular Android: abrir a URL no **Google Chrome** → menu `⋮` → **Instalar aplicativo** (ou banner nativo de instalação dentro do app).
3. Após instalado, abre em tela cheia sem barra de endereço e funciona offline dentro da Pratique.

---

## 6. Plano de Implementação Recomendado

1. **Etapa 1 — Base & Dados Enriquecidos:**
   - Inicializar projeto React + TypeScript + Vite + Tailwind + `vite-plugin-pwa` + Dexie.
   - Enriquecer `data/workout_plan.json` com `planB`, `loadUnit` padronizado e `youtubeVideoId` / `videoSearchQuery` para os 14 exercícios, além de copiar/servir `assets/images/` no bundle offline.
2. **Etapa 2 — Fluxo Principal de Academia (MVP Core):**
   - Tela **Hoje** (próximo treino, 48h, toggle "Vou nadar amanhã?", semana).
   - **Modo Treino Ativo** completo: ilustrações com zoom + YouTube lazy embed, banner de última carga, pré-preenchimento e steppers `−`/`+`, unilaterais `[E][D]`, cronômetro integrado de Prancha, troca para Plano B, drawer de ordem livre, timer de descanso com timestamp real + Wake Lock + vibração/beep, e check-in de ombros.
3. **Etapa 3 — Histórico, Guia & Gestão de Treinos:**
   - Tela **Histórico & Minhas Cargas** (evolução por exercício, PRs, motor de sugestão de progressão, sessões concluídas, plano de 4 semanas).
   - Tela **Guia & Dúvidas Rápidas** + visualizador de infográficos com zoom.
   - Tela **Treinos** com **Editor completo** (criar/editar/duplicar treinos e exercícios, colar link do YouTube) + **Importar/Exportar JSON**.
4. **Etapa 4 — Validação & Build PWA Android:**
   - Testes em viewport mobile (e auditoria Lighthouse PWA / offline).
   - Guia de publicação rápida para instalar no Android do Nathan.
