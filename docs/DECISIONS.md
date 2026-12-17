# Decisões técnicas — OMNIVIEW

## Arquitetura

- **Local-first, dois processos num só servidor.** O backend FastAPI serve a API em `/api` e, em produção, os ficheiros estáticos de `frontend/dist`. Um único comando (`start.bat`) arranca tudo em `http://127.0.0.1:8765`. Em desenvolvimento, o Vite corre na 5173 com proxy para a 8765.
- **Sem Docker, sem cloud.** SQLite em ficheiro (`data/omniview.db`) e ficheiros locais. Nenhuma funcionalidade essencial precisa de rede.
- **Sem WebSockets nesta versão.** A UI atualiza após cada ação e o Topbar faz polling ligeiro de insights/AI status/notificações. A arquitetura de routers deixa espaço para adicionar um canal WS depois.

## Backend

- **FastAPI + Pydantic v2** para validação de entrada e documentação automática (`/docs`).
- **SQLite em modo WAL**, uma ligação partilhada protegida por lock. `db.tx()` para operações atómicas (sync do canvas, import).
- **Migrations versionadas** em `app/migrations.py` (`schema_migrations`). Nunca se edita uma migration aplicada; adiciona-se uma nova.
- **Backup automático antes de migrar**: se existirem migrations pendentes e a base tiver dados, `db.backup_db()` cria uma cópia em `data/backups/omniview-pre-vN-<timestamp>.db` antes de aplicar o SQL.
- **Campos JSON como texto** (`owners`, `canvas_nodes.data`, `tags`, `events.data`) para flexibilidade dos elementos do canvas, mantendo colunas relacionais para projetos/tarefas/dependências.
- **Autosave do canvas por elemento** (`PUT /boards/{id}/nodes/{nid}`) com debounce no cliente; operações em lote (undo/redo, aplicar plano, alinhar/agrupar, templates) usam `PUT /boards/{id}/sync` que substitui o board inteiro numa transação.
- **Dependências validadas no servidor**: sem auto-dependência, só dentro do mesmo projeto, deteção de ciclos por percurso do grafo.
- **Eventos**: cada mutação relevante escreve em `events` (tipo, entidade, mensagem, dados). É o histórico de decisões e auditoria usado em AI Insights e no histórico de alterações.
- **Export/import** em JSON inclui todas as tabelas de dados e definições; import pede confirmação e é transacional. Diagramas do canvas têm formato próprio (`omniview-board` v1), exportados por `GET /boards/{id}/export` e importados por `POST /boards/import` como **novo board** com ids remapeados (evita colisões com a PK global de `canvas_nodes`).

## IA

- **Ollama via HTTP** (`httpx`), streaming SSE reencaminhado pela API (`/api/ai/chat`). O cliente nunca fala diretamente com o Ollama.
- **Contexto factual compacto** (`ollama.build_context`): projetos (incluindo `projects.memory`), tarefas, milestones, riscos e notas (por projeto ou global), limitado a ~5000 caracteres. O system prompt obriga a distinguir Facto / Estimativa / Previsão, proíbe inventar dados e cita fontes `[Fonte N]`.
- **Histórico de conversas em SQLite** (`conversations`, `messages`).
- **AI Canvas Assistant é determinístico, não LLM.** Comandos são reconhecidos por regex normalizada (sem acentos) e mapeados para planos estruturados a partir dos dados reais. Vantagens: funciona offline, resultados previsíveis e testáveis. Todo o plano é devolvido como **pré-visualização**; só é escrito após `POST /boards/{id}/ai/apply` (aprovação do utilizador), e o backend valida cada ação.
- **AI Monitoring Engine é baseado em regras** (`services/insights.py`), não em LLM: cada achado tem `kind` (fact/estimate/forecast), `reason` (regra) e `evidence` (linhas concretas). Resultados em cache por hash da versão dos dados (`insight_runs`), com histórico de runs.

## Sprint 2 — Project Intelligence, Advanced Canvas & Automation

- **Tool calling (Project Brain 2.0)** — `services/tools.py` define ferramentas no formato OpenAI/Ollama. **Leitura** (`list_projects`, `get_project`, `list_tasks`, `get_insights`, `get_analytics`, `search_knowledge`, `list_board_summary`) executa logo e o resultado volta ao modelo como mensagem `tool`. **Escrita** (`create_task`, `update_task_status`, `create_milestone`, `create_note`, `add_canvas_sticky`, `save_project_memory`) **nunca é executada durante a geração**: é gravada em `ai_proposals` com estado `pending`, o cartão aparece no chat e só `POST /api/ai/proposals/{id}/approve` a executa (com validação; falhas ficam `failed`). Rejeitar fica `rejected`. Aprovar uma proposta já decidida é no-op.
- **Streaming com ferramentas** — `ollama.stream_round()` faz uma ronda de chat em streaming e acumula `tool_calls`. O endpoint corre até 5 rondas. Se um modelo emitir texto antes de pedir uma ferramenta, o frontend recebe `{"type":"reset"}` e limpa essa mensagem parcial. Eventos SSE: `meta` (com `sources`), `token`, `reset`, `tool`, `proposal`, `done` (com `sources`, `tools`, `proposals`), `error`.
- **RAG local** — `services/rag.py`: upload guarda o ficheiro em `data/files/` e cria uma nota `doc` com o texto extraído (PDF via `pypdf`; texto/MD/CSV/JSON/código via UTF-8). Imagens são guardadas e exibidas, sem OCR (não há extração de texto). Chunking por parágrafos (900 caracteres, overlap 150). Embeddings via Ollama `/api/embed` com o modelo configurado em `settings.embed_model` (vazio = primeiro modelo com capacidade `embedding`, ex. `bge-m3`). Vetores guardados como JSON em `kb_chunks`; similaridade de cosseno calculada em Python. Se não houver modelo/embeddings, a pesquisa degrada para palavras-chave e o modo é indicado na resposta (`mode`). No chat, os 4 melhores blocos acima de 0,25 são injetados no prompt e as fontes são devolvidas e mostradas como `[Fonte N]`. Notas criadas/editadas são indexadas em segundo plano (best-effort).
- **Memória por projeto** — coluna `projects.memory` (migração 3), editável na Visão geral do projeto, incluída no contexto do chat; a IA pode propor `save_project_memory`.
- **Automation Engine** — tabelas `automations`, `automation_runs`, `notifications`. Condições (`task_overdue`, `task_due_soon`, `project_stalled`, `milestone_due_soon`, `risk_high`) e agendamentos (`every_minutes`). Ações: `notify` e `create_task`. Um loop asyncio no lifespan do FastAPI corre `run_due()` a cada 60 s (env `OMNIVIEW_AUTOMATION_INTERVAL`); executar manualmente (`POST /api/automations/{id}/run`) ignora o intervalo e dedupe. Execuções automáticas não duplicam notificações não lidas com o mesmo `source + title`. Três automações por omissão são criadas apenas numa base nova. Ações destrutivas/estruturais continuam a ser alterações de dados explícitas do utilizador.
- **Canvas avançado** — grupos implementados como nó contentor `type: "group"` com `data.memberIds` (não `parentId`, para manter posições absolutas simples e compatíveis com sync/undo). O grupo é renderizado atrás dos restantes; ao arrastá-lo, o handler `onNodeDrag` move os membros pelo mesmo delta e persiste todos no fim. Guias de alinhamento: durante o arraste mostram-se linhas ciano quando uma borda/centro do nó coincide (≤6 px no ecrã) com borda/centro de outro nó; ao largar, o nó encaixa nessas linhas. Alinhar/distribuir/agrupar aparecem na barra inferior quando há 2+ elementos selecionados. Templates (Brainstorm, Eisenhower, Retrospetiva, Roadmap trimestral, Mapa mental, Arquitetura) são definições no cliente (`components/canvas/templates.ts`) inseridas a partir do centro da vista e guardadas via sync.
- **Exportação** — PNG/PDF do canvas capturam o `.react-flow__viewport` com `html-to-image` (largura/altura calculadas pela bounding box dos nós, fundo escuro) e o PDF é montado com `jsPDF`. Relatório de Analytics: captura da vista + `jsPDF`. Estas bibliotecas só correm no browser; nada é enviado para fora.
- **Vistas Gantt e Calendário** (projeto) — componentes em `components/ProjectViews.tsx`; clicar numa barra/dia abre o modal de edição da tarefa. Não há arrasto de datas na barra do Gantt (edição pelo modal).
- **Analytics dinâmico** — `GET /api/analytics/chart` aceita `project_id` e a nova métrica `cumulative_completed`; filtro por projeto e KPIs de produtividade na página.

## Frontend

- **React 18 + TypeScript + Vite + Tailwind v4** (plugin Vite, tema em CSS `@theme`).
- **Zustand** para estado de UI (painel direito, nó selecionado, toasts, estado da IA, `dataRev` para refresh).
- **React Flow (`@xyflow/react`) para o canvas**, escolhido sobre tldraw por ser data-driven: os nós são objetos JSON simples, o que combina com persistência por elemento, renderização de gráficos dentro de nós e planos de IA que criam/movem nós. Tipos de nó mapeados para um único componente `OVNode` (estilo varia com `node.type`).
- **Undo/redo no cliente** com snapshots de nós/arestas; ao fazer undo/redo o board é sincronizado para o servidor. Drag inicia snapshot; edições de propriedades agrupam snapshots (debounce 800 ms).
- **Recharts** para gráficos (dashboards e nó de gráfico no canvas, que faz polling de 20 s + refresh em foco + quando `dataRev` muda).
- **Framer Motion** para animações de entrada de modais, toasts e cartões.
- **Design system** em `components/ui.tsx` e `index.css`: fundo zinc quase preto, painéis com borda 1px e sombra dura (neo-brutal), acento ácido `#d4ff3f`, tipografia mono para labels.

## Segurança e integridade

- CORS restrito a localhost; servidor liga a `127.0.0.1` por omissão no script.
- Operações destrutivas pedem confirmação (apagar projeto, tarefa, board, nota, conversa, automação, restaurar backup).
- Plano da IA nunca é aplicado automaticamente; ferramentas de escrita da IA ficam pendentes de aprovação humana.
- Import valida `format: omniview-backup` (backup) ou `omniview-board` (diagrama); uploads limitados a 25 MB.
- Limites: sem autenticação (aplicação local de utilizador único); a chave/API local não é exposta.

## Riscos e limitações conhecidas

- Concorrência: uma única ligação SQLite com lock; suficiente para uso local, não para multiutilizador.
- Modelos pequenos (ex.: `llama3.2:3b`) podem produzir respostas pobres ou não chamar ferramentas; o contexto é limitado e truncado.
- Embeddings em JSON + cosseno em Python: adequado a centenas/milhares de blocos, não a um corpus muito grande (aí faria sentido um índice vetorial dedicado).
- Sem OCR para imagens; PDFs digitalizados sem camada de texto não geram conteúdo pesquisável.
- Exportação PNG/PDF depende do browser (html-to-image); captura o conteúdo do canvas, não os controlos de interface.
