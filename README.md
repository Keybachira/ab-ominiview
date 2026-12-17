# OMNIVIEW

**Think. Visualize. Build. Evolve.**

Centro de comando local para projetos e canvas infinito, com assistente de IA local (Ollama).
Funciona no Windows, sem Docker e sem internet para as funcionalidades essenciais.

## Início rápido

```bat
start.bat
```

O script cria o ambiente Python, instala dependências, compila a interface (na primeira vez) e abre
`http://127.0.0.1:8765`. Os dados ficam em `data/omniview.db` (SQLite), os ficheiros importados em
`data/files/` e as cópias de segurança automáticas de migração em `data/backups/`.

Também disponível em Git Bash / Linux / macOS: `./start.sh`.

Desenvolvimento com recarga automática:

```bash
# terminal 1 — API
cd backend && .venv/Scripts/python.exe -m uvicorn app.main:app --reload --port 8765
# terminal 2 — interface
cd frontend && npm run dev        # http://localhost:5173 (proxy /api -> 8765)
```

Testes do backend: `cd backend && .venv/Scripts/python.exe -m pytest tests -q`

## O que está implementado (fases 1–6)

| Módulo | Estado |
| --- | --- |
| **Foundation** | FastAPI + SQLite com migrations versionadas (+ backup antes de migrar), React + TS + Vite + Tailwind + Zustand, design dark neo-minimal / neo-brutal, persistência real, validação Pydantic, toasts, estados de erro |
| **Infinite Canvas** | React Flow: pan/zoom, canvas infinito, minimap, seleção múltipla, drag, snap to grid (16 px), undo/redo, autosave por elemento, atalhos, ligações por conectores, propriedades editáveis, redimensionamento, vários boards |
| **Elementos do canvas** | Sticky notes, títulos/secções, texto livre, formas, cards de projeto, cards de tarefa, gráficos ligados a dados reais, conectores com label |
| **Project Management** | CRUD de projetos, tarefas, dependências com deteção de ciclos, milestones, objetivos, riscos, orçamento, responsáveis, histórico de eventos; vistas Lista, Kanban (drag & drop), Roadmap, Dashboard |
| **Analytics** | KPIs e gráficos calculados em SQL (barras, linhas, área, circular, radar), explorador de métricas, gráficos no canvas que atualizam automaticamente |
| **Local AI Engine** | Ollama: endpoint configurável, lista de modelos, troca de modelo, verificação de ligação, streaming (SSE), temperatura e `num_ctx`, contexto global ou por projeto, histórico de conversas em SQLite, estados offline e recuperação |
| **AI Canvas Assistant** | Comandos em linguagem natural (SWOT, roadmap, kanban, gráfico, dependências, ideias → plano, reorganizar em grelha) com **pré-visualização e aprovação obrigatória**; validação no backend; funciona offline sem LLM |
| **AI Monitoring Engine** | AI Insights determinístico: prazos, bloqueios, dependências, milestones, progresso vs plano, previsão por ritmo, inatividade, carga, riscos. Cada achado indica a regra e a evidência, e distingue **Facto / Estimativa / Previsão** |
| **Knowledge** | Notas, ideias, links e documentos com tags, associação a projetos e pesquisa por texto |
| **Backup** | Exportar/importar backup JSON completo; base SQLite local; restauro pede confirmação |
| **Qualidade** | 28 testes de integração da API (pytest), validação de dados, confirmação antes de apagar, logs de eventos, CORS restrito |

## Sprint 2 — Project Intelligence, Advanced Canvas & Automation

| Módulo | Estado |
| --- | --- |
| **Project Brain 2.0** | Tool calling com Ollama (ferramentas de leitura automáticas + ferramentas de escrita que ficam como **propostas pendentes de aprovação** no chat). Memória contextual por projeto (`projects.memory`, editável na Visão geral e proposta pela IA). Ferramentas para projetos, tarefas, canvas, insights, analytics, conhecimento, milestones, notas e canvas |
| **Knowledge Intelligence** | Upload de PDF (extração de texto com `pypdf`), TXT/MD/CSV/JSON/código e imagens (25 MB máx.); embeddings locais com `bge-m3` via Ollama; vector store em SQLite (`kb_chunks`); pesquisa semântica com fallback por palavras-chave; RAG no chat com **citações `[Fonte N]`** e lista de fontes; reindexação manual ou em segundo plano |
| **Advanced Canvas** | Grupos de elementos (arrastar grupo move membros), alinhar esquerda/centro/direita/topo/centro/base, distribuir horizontal/vertical, guias visuais durante o arraste com encaixe, 6 templates (Brainstorm, Eisenhower, Retrospetiva, Roadmap trimestral, Mapa mental, Arquitetura), exportação PNG e PDF, exportação/importação de diagramas JSON (novo board), novas métricas nos gráficos |
| **Vistas de projeto** | Gantt interativo (barras por tarefa, progresso, linha de hoje, clique para editar) e Calendário mensal (prazos e milestones, clique para editar) |
| **Dynamic Analytics** | Filtro por projeto no explorador de métricas, métrica `cumulative_completed`, KPIs de produtividade, exportação de relatório PDF |
| **Automation Engine** | Automações configuráveis: condições (`task_overdue`, `task_due_soon`, `project_stalled`, `milestone_due_soon`, `risk_high`), agendamentos por intervalo, ações (notificação com recomendação ou criar tarefa), histórico de execuções, ligar/desligar, executar agora, 3 regras por omissão (tarefas em atraso, projeto sem atividade, resumo diário). Loop interno a cada 60 s sem duplicar notificações não lidas. Notificações no sino da topbar com severidade e "marcar lidas" |

## Sprint 3 — Descoberta e gestão de projetos locais

| Módulo | Estado |
| --- | --- |
| **Workspace Connection** | Ligação de várias pastas autorizadas, seletor nativo de diretórios no Windows (Tkinter), adição/remoção de pastas, validação de caminho no disco, ativação/desativação da monitorização por pasta |
| **Project Discovery** | Scanner por marcadores (`package.json`, `pyproject.toml`, `requirements.txt`, `composer.json`, `Cargo.toml`, `go.mod`, `pom.xml`, `build.gradle`, `.sln`, `.csproj`, `*.uproject`, `README.md`, `.git`), deteção de monorepos, exclusão de `node_modules`, `vendor`, `dist`, `build` e caches, limites de profundidade e número de ficheiros |
| **Project Import** | Importação individual ou em lote sem copiar ficheiros, referências aos diretórios originais, ignorar projetos, desassociar sem apagar ficheiros |
| **Project Intelligence Scanner** | Relatório técnico em 6 etapas: estrutura, stack e dependências, documentação e scripts, testes e build, Git, riscos e sugestões; progresso em tempo real; sem execução de scripts/builds |
| **File System Monitoring** | Eventos do sistema de ficheiros (watchdog) e sincronização manual por hash SHA-256; histórico de alterações; metadados e hashes (nunca conteúdo completo); deteção de alterações de configuração/estrutura |
| **Project Brain Integration** | Ferramentas de IA: `list_local_projects`, `get_local_project`, `compare_local_projects`, `find_duplicate_files`; respostas com factos, inferências e sugestões; comparação de arquitetura e stack |
| **Dashboard** | My Workspace com KPIs, projetos por tecnologia, distribuição por diretório, estado da análise, projetos sem atividade recente, problemas, últimas alterações; ligação entre dimensão de gestão e dimensão de código |
| **Local Project Canvas** | Geração de 7 tipos de diagramas a partir da análise real com pré-visualização e aprovação antes de aplicar ao canvas; elementos ligados ao projeto local (`localProjectId`) |
| **Segurança** | Funcionamento local por defeito; leitura apenas; sem execução automática; exclusão de pastas sensíveis; nunca indexa `.env`, chaves, tokens, passwords ou credenciais; logs de operações; limites de profundidade e tamanho |

## Ainda NÃO implementado

- WebSockets / notificações push em tempo real (a UI usa polling ligeiro: 15–30 s)
- OCR de imagens ou PDFs digitalizados sem camada de texto
- Agendamentos com expressões cron completas (apenas intervalo em minutos)
- Arrastar datas diretamente nas barras do Gantt (edição pelo modal da tarefa)
- Editor de labels de conectores e undo para todos os tipos de edição
- Empacotamento desktop com Tauri
- Autenticação / multiusuário (aplicação local de utilizador único)
- Editor visual de workflows (as automações são configuradas por formulário)

## Sprint 4 — AI Provider Hub + UX

| Módulo | Estado |
| --- | --- |
| **AI Provider Hub** | Gestão de providers (OpenAI, Anthropic, Google Gemini, OpenRouter, Groq, DeepSeek, Mistral, Ollama, Custom OpenAI-compatible), várias contas por provider, ativar/desativar, testar conexão, listar/atualizar modelos, configuração de modelos por funcionalidade (General Assistant, Project Brain, Code Intelligence, Knowledge & RAG, Canvas Assistant, Vision, Quick Tasks), fallback, timeout e limites de tokens, overrides por projeto, dashboard de uso |
| **Secure Credential Vault** | Credenciais apenas no backend, encriptação autenticada AES-256-GCM com chave mestra externa à base SQLite (`OMNIVIEW_MASTER_KEY` ou `data/master.key`), mascaramento, substituição e revogação, sem chaves em backups JSON, proteção contra chave ausente/inválida |
| **Unified AI Runtime** | Camada unificada de chat/streaming/tool calling sobre adaptadores por provider; compatibilidade com Ollama preservada; fallback apenas em operações seguras para repetição |
| **UX Overhaul (parcial)** | Sidebar reorganizada por grupos (Workspace, Management, Visualization, Intelligence, System), nova página AI Providers, navegação por grupos; design system existente preservado |

## Estrutura

```
backend/
  app/
    main.py            FastAPI + servir a interface compilada + loop de automações
    db.py              SQLite, migrations, backup, helpers
    migrations.py      Schema versionado (v1–v5)
    schemas.py         Validação Pydantic
    routers/           projects, tasks, boards, analytics, ai, knowledge, automations, local
    services/          insights, analytics, canvas_ai, ollama, events, store, tools, rag, automations, discovery, local_common, local_analysis, watcher, workspace, local_dashboard, local_canvas
  tests/
    test_api.py        Testes da API (Sprint 1)
    test_sprint2.py    Testes de automações, RAG, propostas, import/export, filtros
    test_sprint3.py    Testes de workspace, discovery, import, análise, monitorização, Project Brain e canvas local
    test_sprint4.py    Testes de vault, providers, routing, usage
    conftest.py        Fixture partilhada (base temporária)
    fixtures/sample.pdf
frontend/
  src/
    components/        Sidebar, Topbar, RightPanel, ui, ProjectViews (Gantt/Calendário), canvas/CanvasNodes, canvas/templates
    pages/             Overview, Projects, ProjectDetail, CanvasPage, Tasks, Knowledge, Analytics, Insights, Automations, Settings, Workspace, LocalProjects, Explorer, Brain
    lib/               api.ts, store.ts (Zustand), types.ts
docs/DECISIONS.md      Decisões técnicas
data/omniview.db       Base de dados local (criada no arranque)
```

## IA local

1. Instale o Ollama (`https://ollama.com`) e um modelo, ex.: `ollama pull llama3.2:3b`.
2. Para pesquisa semântica/RAG, instale também um modelo de embeddings: `ollama pull bge-m3` (ou escolha outro em **Settings → Modelo de embeddings**).
3. Em **Settings** confirme o endpoint (por omissão `http://localhost:11434`) e clique **Testar ligação**.
4. No painel direito, escolha o contexto (global ou um projeto) e converse com o assistente. As ferramentas de leitura são chamadas automaticamente; as ações de escrita aparecem como cartões para **Aprovar e executar** ou **Rejeitar**.
5. Sem Ollama, o resto da aplicação, os AI Insights, as automações e a pesquisa por palavras-chave continuam a funcionar; o chat mostra o estado offline.

## Automações

- **Automations** na barra lateral: criar, editar, ativar/desativar, executar agora e ver histórico.
- O backend avalia as condições e agendamentos a cada 60 s (`OMNIVIEW_AUTOMATION_INTERVAL` para alterar).
- As notificações aparecem no sino da topbar; "Marcar lidas" limpa o contador.
- A execução automática não repete notificações não lidas com o mesmo título; "Executar agora" força sempre uma nova execução.
