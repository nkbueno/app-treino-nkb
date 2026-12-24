# 🏊 SwimLift Pratique — App de Treino para Natação

Aplicativo pessoal **PWA instalável para Android** (100% offline-first) para acompanhar os treinos de musculação na **Pratique** com foco em desempenho na **natação** e proteção dos ombros.

🌐 **Acesso online (GitHub Pages):** https://nkbueno.github.io/app-treino-nkb/

## 📱 Instalar no Android

1. Abra https://nkbueno.github.io/app-treino-nkb/ no **Google Chrome** do celular.
2. Toque em **Instalar aplicativo** (no banner interno ou no menu `⋮` do Chrome).
3. O ícone **SwimLift** aparecerá na tela inicial e funcionará em tela cheia e offline dentro da academia.

## 📁 Estrutura do Projeto

- [`docs/PRODUCT_SPEC.md`](docs/PRODUCT_SPEC.md) — Especificação completa de produto e UX (4 abas + Modo Treino Ativo, registro de cargas, timer inteligente, vídeos do YouTube, catálogo de **Plano B** para os 14 exercícios e gestão de novos treinos).
- [`docs/DESIGN_DECISIONS.md`](docs/DESIGN_DECISIONS.md) — Decisões de arquitetura (PWA Android, IndexedDB via Dexie, Wake Lock, vibração, modelo de dados TypeScript).
- [`data/workout_plan.json`](data/workout_plan.json) — Base estruturada dos treinos **Dia A** e **Dia B** (14 exercícios + 14 Planos B).
- [`assets/images/`](assets/images/) — 17 ilustrações offline (capa biomecânica, 2 infográficos completos e 14 figuras guias).
- [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) — Deploy automático no GitHub Pages a cada push na branch `main`.
