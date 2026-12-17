<img src="assets/cabecalho.svg" width="100%" alt="OMNIVIEW">
<img src="assets/corpo.svg" width="100%" alt="Think. Visualize. Build. Evolve. Centro de comando local para projectos e canvas infinito, com assistente de IA. Corre no Windows, sem Docker e sem internet para as funcionalidades essenciais. Os dados ficam na tua máquina, numa base SQLite. Canvas infinito: Sticky notes, formas, cards de projecto e tarefa, gráficos com dados reais. Alinhar, agrupar, 6 templates e exportação para PNG e PDF. Gestão de projectos: Tarefas, milestones, objectivos, riscos, orçamento e histórico de eventos. Vistas Roadmap, Calendário e Dashboard. Assistente de IA: Chat com streaming; as ferramentas de leitura correm sozinhas. As acções de escrita ficam como propostas para aprovar ou rejeitar. Provider Hub: OpenAI, Anthropic, Gemini, OpenRouter, Groq, DeepSeek, Mistral e Ollama. Conhecimento e RAG: Upload de PDF, TXT, MD, CSV, JSON, código e imagens (até 25 MB). O chat cita as fontes como [Fonte N]. Projectos locais: Descobre projectos nas pastas autorizadas e gera um relatório técnico em 6 etapas. Monitoriza alterações por hash SHA-256 e nunca indexa .env, chaves ou tokens. Insights e automações: Prazos, bloqueios, ritmo, inactividade e carga de trabalho. Automações com condições e intervalo, e notificações no sino. Cofre de credenciais: As chaves nunca entram nos backups JSON. Arranque: O start.bat cria o ambiente Python, instala as dependências, compila a interface na primeira vez e abre http://127.0.0.1:8765. Local primeiro: O FastAPI serve a API e a interface compilada. Dados em data/omniview.db, ficheiros em data/files e cópias de segurança em data/backups. A IA propõe, tu decides: O backend valida cada acção antes de a escrever. BACK-END: FastAPI, Pydantic, SQLite, httpx, watchdog, pypdf, cryptography FRONT-END: React 18, TypeScript, Vite, Tailwind CSS 4, Zustand, React Flow, Recharts, framer-motion EXPORTAÇÃO: html-to-image, jsPDF start.bat: Windows ./start.sh: Git Bash, Linux npm run dev: Interface pytest tests -q: Testes Requer Python 3.11+ e Node.js 18+. Aplicação local de utilizador único, sem autenticação. Sem WebSockets: a interface faz polling de 15 a 30 s.">

<img src="assets/seccao0.svg" width="100%" alt="INÍCIO RÁPIDO">

```bat
start.bat
```

Em Git Bash, Linux ou macOS: `./start.sh`

Desenvolvimento com recarga automática:

```bash
# terminal 1: API
cd backend && .venv/Scripts/python.exe -m uvicorn app.main:app --reload --port 8765

# terminal 2: interface (http://localhost:5173, proxy /api para 8765)
cd frontend && npm run dev
```

Testes do backend:

```bash
cd backend && .venv/Scripts/python.exe -m pytest tests -q
```

<img src="assets/seccao1.svg" width="100%" alt="IA LOCAL">

1. Instala o [Ollama](https://ollama.com) e um modelo, por exemplo `ollama pull llama3.2:3b`.
2. Para pesquisa semântica, instala também `ollama pull bge-m3`.
3. Em **Settings**, confirma o endpoint (por omissão `http://localhost:11434`) e clica em **Testar ligação**.
4. No painel direito, escolhe o contexto (global ou um projecto) e conversa com o assistente.

Sem Ollama, tudo o resto continua a funcionar; o chat mostra o estado offline.

<img src="assets/seccao2.svg" width="100%" alt="AINDA NÃO IMPLEMENTADO">

- Notificações em tempo real (WebSockets)
- OCR de imagens e PDFs digitalizados
- Agendamentos com expressões cron
- Arrastar datas nas barras do Gantt
- Empacotamento desktop com Tauri
- Autenticação e multiutilizador
- Editor visual de workflows

Decisões técnicas em [`docs/DECISIONS.md`](docs/DECISIONS.md).
