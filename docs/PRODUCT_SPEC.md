# 📋 Especificação de Produto & UX — SwimLift Pratique (v1.0)

## 1. Visão do Produto

O **SwimLift Pratique** é um aplicativo mobile pessoal (PWA instalável para **Android**, 100% independente, sem vínculo com Notion) criado para ser o **companion de treino na academia Pratique** de um iniciante na musculação cujo foco principal é **melhorar o desempenho na natação** e **proteger os ombros**.

Ele une em um só lugar:
- **Guia visual + vídeos do YouTube** para tirar dúvidas de execução e reconhecer os aparelhos sem travar no meio do treino;
- **Checklist interativo com registro de cargas** que lembra automaticamente quanto peso foi usado na última sessão;
- **Timer de descanso automático** (com suporte a exercícios por tempo como a Prancha);
- **Flexibilidade real para academia cheia** (pular aparelhos ocupados ou trocar para um **Plano B** equivalente);
- **Gestão de treinos evolutiva** (criar/editar novos treinos direto no app ou importar fichas novas em JSON).

### Princípios de Uso Real na Academia
1. **Uso com uma mão só:** botões principais, checks de série e controles de timer ficam na metade inferior da tela (zona do polegar), com alvos de toque amplos (≥ 48px).
2. **Zero atrito de digitação:** a carga e as repetições já vêm pré-preenchidas com base na última sessão; ajustar peso ou reps exige no máximo toques em `−` / `+`.
3. **Offline-first no salão:** todo o treino, ilustrações, dicas, Plano B, timer e histórico funcionam sem internet; apenas o carregamento sob demanda dos vídeos do YouTube requer conexão.
4. **Academia cheia não trava o treino:** o usuário pode fazer os exercícios na ordem que estiver livre ou ativar o **Plano B** do exercício em 1 toque.
5. **Foco em nadador:** alertas práticos de **RIR 1–2** em véspera de piscina e acompanhamento de saúde dos ombros.

---

## 2. Arquitetura de Navegação

Navegação inferior fixa com **4 abas principais** (além da tela full-screen de **Modo Treino Ativo**, que assume o foco durante a sessão):

| Aba | Ícone | Papel Principal |
| :--- | :--- | :--- |
| **Hoje** | `Play` / `Home` | Iniciar o próximo treino sugerido, ativar *"Vou nadar amanhã?"* e acompanhar a semana |
| **Treinos** | `Dumbbell` | Ver Dia A / Dia B, criar/editar novos treinos, importar/exportar JSON e abrir infográficos |
| **Guia** | `BookOpen` | Biblioteca de exercícios (ilustrações + vídeos + Plano B) e central de dúvidas rápidas |
| **Histórico** | `TrendingUp` | Sessões concluídas, evolução de cargas por exercício e plano de 4 semanas |

---

## 3. Especificação Detalhada das Telas

### Tela 1 — Hoje (Dashboard Rápido)
Pensada para abrir na catraca da Pratique e começar em menos de 5 segundos:
- **Retomar treino em andamento (banner condicional):** se existir uma sessão não finalizada salva localmente, aparece no topo com botão `Continuar Treino`.
- **Card "Próximo Treino":**
  - Sugere automaticamente **Dia A** ou **Dia B** alternando a partir da última sessão concluída (ou o próximo da lista de treinos ativos).
  - Mostra duração estimada (`~45 min`), foco na natação, quantidade de exercícios (`7 exercícios`) e badge de recuperação:
    - Se passou ≥ 48h desde a última musculação: `✅ Recuperado (há X dias)`.
    - Se passou < 48h: `⏳ Última musculação há Xh (ideal ≥ 48h)`.
  - CTA principal grande: **`Iniciar Treino [Dia A]`**.
  - Ação secundária discreta: `Escolher outro treino` (permite iniciar Dia B ou qualquer treino customizado).
- **Toggle "Vou nadar amanhã?" (destaque fixo):**
  - Ao ligar, ativa o modo **Véspera de Piscina** na sessão: exibe lembretes visuais de **RIR 1–2** (*"Pare 1–2 repetições antes da falha para não chegar travado na água"*).
- **Faixa Semanal (Seg–Dom):**
  - Mostra o ritmo planejado (Piscina / Dia A / Dia B / Off) e marca automaticamente os treinos de academia finalizados.
  - Permite tocar em qualquer dia para marcar rapidamente `🏊 Nadei hoje` (opcional, 1 toque, sem formulário pesado).

---

### Tela 2 — Modo Treino Ativo (Fluxo Principal na Pratique)
Tela dedicada em foco total (oculta a barra de abas inferior para evitar toques acidentais). Todo estado é persistido a cada ação no banco local.

#### 2.1 Barra Superior Fixa
- Nome curto do treino (`Dia A — Propulsão`) + cronômetro geral da sessão (`14:22`).
- Indicador de progresso (`3 de 7 feitos`) + chip âmbar `🏊 RIR 1–2` se "Vou nadar amanhã?" estiver ativo.
- Botão **`Lista / Ordem`** (abre um *bottom sheet* com os 7 exercícios):
  - Mostra status de cada exercício (`✅ Concluído`, `🔵 Atual`, `⏳ Pendente`, `🔄 Usando Plano B`).
  - Tocar em qualquer exercício muda imediatamente para ele — resolve na hora quando o aparelho da sequência está ocupado.
- Botão `Encerrar` (com confirmação se ainda houver exercícios pendentes, permitindo finalizar parcial ou descartar).

#### 2.2 Card Visual & Mídia do Exercício Atual
- **Alternador de Mídia:** `[🖼️ Ilustração]` | `[▶️ Vídeo YouTube]`
  - Por padrão abre na **Ilustração local** (instantânea, offline, toque para ampliar com zoom).
  - Ao tocar em `▶️ Vídeo YouTube`, carrega o player embutido sob demanda (*lazy embed*) — garante carregamento leve e **não interrompe Spotify/música no fone** até o usuário decidir dar play.
  - Inclui link discreto `Abrir no YouTube` e `Buscar outro vídeo` como rede de segurança caso o vídeo saia do ar.
- **Cabeçalho do Exercício:**
  - Bloco (`Aquecimento & Ombros` / `Força Principal` / `Core & Estabilidade`), nome, músculo alvo e meta (`3 × 10–12 • Descanso 90s`).
  - Badge **⭐ UPGRADE** nos exercícios marcados como destaque (ex.: Mesa Flexora, Elevação Pélvica).

#### 2.3 Faixa de Referência de Carga ("Última Vez")
Destaque permanente logo acima das séries — responde imediatamente *"quanto peso eu usei da última vez?"*:
- **Com histórico:** `📊 Última vez (18/12): 5 placas — 12, 12, 11 reps` (se houve nota específica daquele exercício, exibe em linha sutil abaixo).
- **Sem histórico (1ª vez):** `🆕 1ª vez neste exercício — comece leve (Teste das 2 últimas reps)`.
- **Sugestão de Progressão (condicional):** quando o critério de progressão for atingido (ver Seção 4.3), exibe badge verde: `⬆️ Pronto para evoluir: tente 6 placas hoje`.
- **Histórico isolado no Plano B:** se o usuário ativar o Plano B do exercício, essa faixa passa automaticamente a mostrar a última carga usada **naquele Plano B** (nunca misturando placas de uma máquina com kg de um halter).

#### 2.4 Abas Compactas de Apoio (Tirar Dúvidas na Hora)
Sem sair da tela do treino, 4 micro-abas recolhíveis dentro do card:
1. **`🔧 Aparelho`:** como reconhecer o equipamento/acessório na Pratique e ajustar altura/banco.
2. **`💡 Dica`:** passo a passo resumido + dica de novato para evitar erro comum.
3. **`🔄 Plano B`:** mostra o exercício substituto equivalente na Pratique + botão **`Usar Plano B hoje`** (reversível a qualquer momento durante a sessão).
4. **`🏊 Piscina`:** transferência biomecânica para a natação.

#### 2.5 Checklist de Séries & Registro de Carga (Ergonomia 1 Mão)
- Uma linha por série (`S1`, `S2`, `S3`), com campos grandes e pré-preenchidos pela última sessão:
  - **Carga:** controle `[−] valor [+]` + toque no número para digitar direto; unidade explícita no cabeçalho (`placas`, `kg/halter`, `kg total` ou `corporal`).
    - Ao ajustar a carga na **Série 1**, as séries ainda não concluídas abaixo acompanham automaticamente (poupa trabalho se o usuário subiu 1 placa hoje), mas cada série pode ser editada individualmente (ex.: drop ou ajuste na S3).
  - **Repetições:** controle `[−] reps [+]` pré-preenchido com a meta (ou resultado anterior).
  - **Exercícios Unilaterais** (`Rotação Externa`, `Pallof Press`, `Afundo`):
    - Mostra tag `Cada lado` + dois micro-indicadores clicáveis `[E]` e `[D]` na série para o usuário não perder a conta de qual lado já fez; marcar ambos (ou tocar no check `✓`) conclui a série.
  - **Exercícios por Tempo** (`Prancha Ventral — 30–45s`):
    - Em vez de apenas número, exibe botão **`⏱️ Iniciar`** na linha da série.
    - Conta progressivamente mostrando a zona-alvo (`30s` mínimo ✅ → `45s` meta 🎯), dá leve vibração ao atingir 30s e 45s, e ao tocar `Parar` grava os segundos automaticamente e inicia o descanso.
  - **Botão Check (`✓`):**
    - Marca a série como concluída, dá resposta tátil (`vibrate`) e **dispara o Timer de Descanso automaticamente**.
    - Tocar novamente permite desmarcar/corrigir.
- Botão discreto `+ Série` (para registrar uma série extra ou aquecimento) e campo opcional `+ Anotar observação do exercício` (ex.: *"polia do fundo é mais leve"*).

#### 2.6 Barra Fixa de Timer de Descanso (Bottom Bar)
- Aparece automaticamente ao concluir uma série (com tempo padrão do exercício: `30s`, `45s`, `60s`, `75s` ou `90s`).
- Baseado em **timestamp real** (`endsAt`): continua preciso mesmo se o usuário bloquear a tela ou alternar para WhatsApp/Spotify.
- Controles grandes: **`-15s`**, **`+15s`**, **`Pular`**.
- Texto de apoio durante o descanso:
  - Normal: `Ritmo: 1s firme • 2–3s voltando devagar`
  - Véspera de piscina ativa: `🏊 Véspera de piscina: pare 1–2 reps antes da falha`
- **Ao zerar:** vibração distinta no Android (`150ms – pausa – 150ms`), beep opcional suave (que não pausa música) e destaque visual `Descanso concluído — bora pra próxima!`.
- Ao concluir a última série do exercício, exibe CTA rápido **`Próximo Exercício →`** (ou **`Finalizar Treino`** se todos estiverem feitos).

#### 2.7 Tela de Encerramento & Check-in Pós-Treino
- Resumo visual imediato: duração total, exercícios concluídos, total de séries, cargas destacadas (`🏆 Nova marca` quando superar a sessão anterior).
- **Check-in de Ombros (1 toque):**
  - `😊 Tranquilo`
  - `😐 Leve cansaço`
  - `⚠️ Incômodo articular` → exibe cartão curto de orientação (não forçar dor pontual, priorizar manguito e manter ou reduzir carga na próxima sessão) e trava alertas de progressão de carga nos exercícios de superiores até o próximo check-in `😊`.
- Campo opcional de nota geral da sessão.
- Botão **`Salvar e Concluir`** → retorna para a aba **Hoje** com o próximo treino já rotacionado.

---

### Tela 3 — Treinos (Planos, Editor & JSON)
Resolve o ponto *"criar pelo app ou criar com a IA e importar"* unificando ambos os caminhos no mesmo formato de dados:

- **Lista de Treinos:** exibe **Dia A**, **Dia B** e quaisquer treinos criados/importados (com opção de ativar/pausar da rotação automática ou reordenar).
- **Visualização do Treino:** mostra a ordem dos exercícios, metas, descanso e acesso direto aos **Infográficos completos** (`Dia A` e `Dia B`) com pinch-to-zoom.
- **Criar / Editar Treino no App:**
  - Nome, código (`A`, `B`, `C`...), cor do tema, foco principal e duração estimada.
  - Adicionar exercício a partir da **Biblioteca existente** ou criar **Exercício Novo** preenchendo:
    - Nome, bloco, grupo muscular, séries, faixa de reps (min–max), descanso (seg), unidade de carga (`placas`, `kg/halter`, `kg total`, `peso corporal`), flags (`unilateral`, `por tempo`);
    - Link do YouTube (aceita link normal, `youtu.be` ou Shorts — extrai o ID automaticamente);
    - Como achar o aparelho, dica rápida e Plano B opcional.
  - Reordenar exercícios (botões subir/descer) e duplicar treino para criar variações rapidamente (ex.: *"Dia A — Versão Express 30 min"*).
- **Importar / Exportar JSON (Ponte com o Assistente + Backup):**
  - **Importar Treino (JSON):** colar JSON ou selecionar arquivo `.json` gerado em conversa futura para adicionar/atualizar fichas sem perder nenhum histórico de cargas.
  - **Exportar Backup Completo:** gera arquivo `.json` com todos os treinos + histórico de sessões + cargas para guardar no Google Drive ou restaurar em outro celular.
  - **Restaurar Plano Padrão:** opção de segurança para restaurar Dia A e Dia B originais sem apagar o histórico.

---

### Tela 4 — Guia (Biblioteca Visual & Dúvidas Rápidas)
Pensada para estudar em casa antes da academia ou consultar rápido durante o descanso:
- **Sub-aba 1 — Exercícios:**
  - Busca por nome/aparelho + filtros por chip: `Todos`, `Dia A`, `Dia B`, `Ombros`, `Costas/Peito`, `Pernas`, `Core`.
  - Card de detalhes completo: Ilustração em zoom, Vídeo do YouTube, Aparelho na Pratique, Passo a passo, Dica de novato, Transferência na piscina, **Plano B** e atalho `Ver meu histórico de carga`.
- **Sub-aba 2 — Dúvidas Rápidas (Offline):**
  - **As 3 Regras de Ouro:** Teste das 2 Últimas Reps, Véspera de Piscina (RIR 1–2) e Ritmo Controlado (`1s / 2–3s`).
  - **Mini-guia da Torre de Polia (Crossover):** como mudar altura do pino, trocar mosquetão/acessórios (corda, triângulo, barra curta, puxador simples) e ajustar placas.
  - **Guia de Unidades de Carga:** como registrar halteres (`kg/halter`), Leg Press (`kg total`) e máquinas (`placas`).
  - **Protocolo de Segurança para Ombros:** diferença entre fadiga muscular normal e dor articular aguda + o que fazer.

---

### Tela 5 — Histórico & Evolução de Cargas
- **Sub-aba 1 — Minhas Cargas (por exercício):**
  - Lista de exercícios com a **última carga registrada**, data, melhor marca (PR) e indicador de status (`⬆️ Pronto pra subir` / `Consolidando`).
  - Ao tocar em um exercício, abre a **Linha do Tempo de Cargas**: gráfico simples de evolução (carga × sessões) + lista detalhada das últimas execuções (ex.: `18/12 • 5 placas • 12, 12, 11 reps` + observação).
- **Sub-aba 2 — Sessões Concluídas:**
  - Calendário/lista cronológica dos treinos realizados (data, Dia A/B, duração, check-in de ombro, badge de véspera de piscina, notas). Toque para abrir o resumo completo da sessão (e corrigir alguma carga anotada errado, se necessário).
- **Card Plano de Progressão (4 Semanas):**
  - Mostra as 4 fases do plano (`Semana 1: Aprender postura` → `Semana 2: Peso certo` → `Semana 3: Ritmo 1s/2–3s` → `Semana 4+: Progressão gradual`) com destaque automático na semana atual do usuário.

---

## 4. Regras de Negócio & Inteligência de Treino

### 4.1 Notação Clara de Cargas
Para eliminar dúvidas comuns de iniciante na hora de anotar:
| Tipo de Exercício | `loadUnit` | Incremento Rápido (`+`/`−`) | Exemplo na Tela |
| :--- | :--- | :--- | :--- |
| Polias e Máquinas com pinos | `placas` | `1` (permite `0.5` digitado) | `5 placas` |
| Exercícios com par de halteres | `kg_per_dumbbell` | `1` ou `2` kg | `8 kg (cada halter)` |
| Máquinas com anilhas (Leg Press) | `kg_total` | `5` ou `10` kg | `60 kg (total anilhas)` |
| Peso corporal puro / com carga extra opcional | `bodyweight` | `0` (ou `+2 kg` se evoluir) | `Peso corporal` ou `+6 kg` |

### 4.2 Memória da Última Sessão & Pré-preenchimento
- Ao iniciar um treino, para cada exercício (identificado por `exerciseId` + modo `principal` ou `planB`), o app busca a **sessão concluída mais recente** em que pelo menos 1 série daquele exercício foi completada.
- Exibe o resumo da última sessão no banner superior e pré-preenche as séries do treino atual com a **carga da última sessão** (mantendo os checks desmarcados até Nathan executar).
- Se na última sessão o exercício foi pulado ou feito via Plano B, a referência do exercício principal continua puxando a última vez em que o **principal** foi realmente feito (sem sobrescrever com zero ou com peso de outro aparelho).

### 4.3 Sugestão de Progressão (Dupla Progressão Segura)
O app sugere aumento de carga (`⬆️ Sugestão: subir +1 placa / próximo halter`) apenas quando **todas** as condições abaixo forem verdadeiras:
1. O exercício possui carga variável (não apenas peso corporal fixo);
2. Nas **2 últimas sessões válidas** daquele exercício, o usuário atingiu `reps >= repMax` em **todas** as séries planejadas (ex.: `3 × 12` no Supino `10–12`), usando a mesma carga ou superior;
3. Na última sessão concluída, o check-in de ombro **não** foi `⚠️ Incômodo articular` (regra de proteção aplicada especialmente aos exercícios de membros superiores e aquecimento de ombro).

### 4.4 Véspera de Piscina & Descanso de 48h
- Quando o toggle **"Vou nadar amanhã?"** está ativo, o treino registra `swimTomorrow: true` no histórico e mantém o lembrete **RIR 1–2** visível durante o descanso.
- Na tela **Hoje**, o app calcula o intervalo desde a última musculação concluída e sinaliza se já se passaram 48h (evitando treinar dois dias seguidos sem querer).

---

## 5. Catálogo de Plano B (Substitutos na Pratique)

Todos os 14 exercícios do plano base contam com um **Plano B biomecanicamente equivalente** para quando o aparelho estiver ocupado ou em manutenção:

### Dia A — Propulsão, Empurrada & Impulso
| # | Exercício Principal | Plano B na Pratique | Unidade Plano B | Por que funciona como substituto |
| :--- | :--- | :--- | :--- | :--- |
| A1 | Rotação Externa na Polia | **Rotação Externa Deitado de Lado com Halter Leve** (colchonete) | `kg/halter` | Trabalha o mesmo manguito rotador externo sem depender da torre de polia. |
| A2 | Puxada Frontal no Pulley | **Puxada Máquina Articulada** (ou Puxada na Polia Alta sentado/ajoelhado) | `placas` / `kg` | Mesmo padrão de puxada vertical para dorsais com estabilização segura. |
| A3 | Supino Reto com Halteres | **Supino Reto Máquina (Chest Press)** | `placas` | Movimento guiado no plano horizontal; mantém cotovelos seguros (~45°). |
| A4 | Tríceps Corda na Polia | **Tríceps Francês ou Testa com Halter** (no banco) | `kg/halter` | Isola o tríceps para finalização da braçada sem precisar do crossover. |
| A5 | Leg Press 45° | **Leg Press Horizontal (Máquina)** ou **Agachamento Goblet com Halter** | `placas` / `kg` | Trabalha quadríceps e glúteos para impulso de virada com baixo risco lombar. |
| A6 | Pallof Press na Polia | **Prancha com Toque Alternado no Ombro** (colchonete) | `corporal` | Mesmo estímulo de core anti-rotação sem precisar da torre de polia. |
| A7 | Prancha Ventral | **Prancha Inclinada (antebraços no banco)** | `corporal` (seg) | Mantém alinhamento de tronco com menor sobrecarga se o colchonete ou lombar limitar. |

### Dia B — Agarre, Postura & Pernada Contínua
| # | Exercício Principal | Plano B na Pratique | Unidade Plano B | Por que funciona como substituto |
| :--- | :--- | :--- | :--- | :--- |
| B1 | Face Pull na Polia com Corda | **Crucifixo Inverso na Máquina (Peck Deck Invertido)** | `placas` | Ativa deltoide posterior e retratores escapulares com ajuste rápido. |
| B2 | Pulldown Braços Estendidos | **Pullover com Halter no Banco Reto** | `kg/halter` | Reproduz a extensão de ombro em alavanca longa do agarre (*catch*) do crawl. |
| B3 | Remada Baixa com Triângulo | **Remada Máquina (com apoio no peito)** | `placas` | Puxada horizontal segura que evita roubar balançando o tronco. |
| B4 | Afundo (Passada) com Halteres | **Subida no Banco / Step-Up** (ou Afundo sem peso) | `corporal` / `kg` | Mantém trabalho unilateral de perna e equilíbrio para pernada contínua. |
| B5 | ⭐ Mesa Flexora | **Cadeira Flexora (sentado)** | `placas` | Foco direto nos isquiotibiais (posterior de coxa) sem depender da mesa deitada. |
| B6 | ⭐ Elevação Pélvica no Banco com Barra (Hip Thrust) | **Elevação Pélvica na Máquina (ou com Halter no Banco)** | `placas` | Mesmo foco em glúteos e quadril alto na piscina com ajuste rápido em máquina guiada. |
| B7 | Abdominal na Máquina | **Abdominal Crunch na Polia Alta com Corda** | `placas` | Mesmo padrão de flexão de tronco com carga ajustável para força de core nas viradas. |

---

## 6. Estratégia de Vídeos do YouTube

- Cada exercício armazena:
  - `youtubeVideoId` (opcional): ID de um vídeo curto e didático de execução correta;
  - `videoSearchQuery`: termo de busca otimizado (ex.: `"execução correta puxada frontal pulley"`).
- **Comportamento no app:**
  - Na abertura do exercício, exibe primeiro a **ilustração local** (0 ms, sem consumir dados, sem pausar áudio externo).
  - Ao tocar em `▶️ Vídeo`, renderiza o player embutido via `https://www.youtube-nocookie.com/embed/{id}?rel=0&modestbranding=1`.
  - Se o celular estiver offline no momento, avisa discretamente *"Sem internet — use a ilustração e o passo a passo abaixo"* sem quebrar a tela.
  - Botões discretos abaixo do player: `Trocar link do vídeo` (salva override pessoal do usuário para aquele exercício!) e `Buscar no YouTube` (abre a busca otimizada como fallback).

---

## 7. Cenários Reais de Academia (Casos de Borda Previstos)

1. **Aparelho ocupado na hora:** o usuário toca em `Lista / Ordem` e salta para qualquer outro exercício livre, ou abre `🔄 Plano B` e troca o exercício na sessão atual.
2. **Trocar de app (WhatsApp / Spotify) ou bloquear a tela durante o descanso:** o estado do treino fica salvo no IndexedDB e o timer usa o horário de término (`restEndsAt`), então ao voltar o cronômetro está sincronizado e o progresso nunca se perde.
3. **Sinal 4G/Wi-Fi fraco em alguma área da academia:** todas as telas, ilustrações, dicas, Plano B, histórico e timer funcionam 100% offline via Service Worker.
4. **Esquecer o lado em exercício unilateral:** micro-botões `[E]` e `[D]` por série evitam fazer 2 vezes o mesmo lado.
5. **Mudar a carga no meio das séries:** editar a S1 propaga para as séries pendentes; editar S2 ou S3 altera apenas dali para frente sem estragar a S1 já concluída.
6. **Evoluir a ficha daqui a 1–2 meses:** o usuário pode criar/editar treinos direto no celular **ou** pedir uma ficha nova em JSON e importar em 1 toque preservando 100% do histórico anterior.
