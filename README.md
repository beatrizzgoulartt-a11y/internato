# Revisão Residência — Med Study Kit integrado (v6)

Aplicação Next.js 14 para organizar a preparação para residência médica, com o cronograma original de 46 semanas e módulos adicionais do Med Study Kit.

## O que foi preservado
- Cronograma de 46 semanas com aulas normais, bônus e deveres conforme a transcrição-base.
- Estudo livre/Férias independente do internato.
- Planejamento de rodadas do internato independente do cronograma normal.
- Revisões espaçadas SM-2, histórico de estudos, simulados e análise ENAMED.
- Integração opcional já existente com Notion.
- Identidade visual rosa e calendário no dashboard.
- Chaves de armazenamento local antigas (`cfg`, `store`, `extra`, `studyLogs`, `reviewHistory`, `mockExams`, `internWeek`, `internatoConfig`, `appTheme`) e as chaves `medkit.*`.


## Novidades da v6
- **Visual do Med Study Kit em rosa**: cabeçalho com título e frase manuscrita, abas em pílula fixas no topo, cartões macios, quadro semanal em colunas por dia, fontes Nunito/Fraunces/Caveat (com fontes de reserva se estiver offline). A paleta rosa e o tema escuro foram mantidos.
- **Cronômetro de estudos** (Iniciar, Pausar/Continuar, Zerar) no painel e na aba **Tempo de estudo**. Ao pausar ou zerar, o tempo é registrado automaticamente no histórico. Se a página for recarregada com o cronômetro rodando, ele continua contando. Sessões que atravessam a meia-noite são divididas entre os dias.
- **Horas por dia e por semana**: quadro de segunda a domingo com as horas de cada dia e o total da semana, tabela com todas as semanas que têm registro (clique para abrir a semana), histórico com exclusão, adição manual de horas e meta diária opcional. As horas também aparecem no calendário.
- **Vínculo opcional com a semana do cronograma**: ao estudar, você pode escolher a semana (01 a 46); o total aparece na aba Cronograma normal e em "Horas por semana do cronograma".
- **Relógio com horário atual** no cabeçalho (sempre visível) e na aba Tempo de estudo.
- **Gráfico de desempenho nos simulados** no painel e na aba Simulados: barras com o número de acertos e linha com a evolução do percentual ao longo do tempo, com filtro por tipo de simulado. Usa somente os simulados que você registrou.

### Novas chaves de armazenamento (localStorage)
`studyTime` (histórico de sessões), `studyTimerState` (cronômetro em andamento) e `studyGoalMin` (meta diária). Nenhuma chave antiga foi alterada. Sem Firebase.

## Módulos adicionais — Med Study Kit
A nova aba **Med Study Kit** inclui:
- Planejamento semanal de tarefas, duração, metas diárias, compromissos e Pomodoro.
- Banco pessoal de questões, importação/exportação JSON, resolução e histórico de respostas.
- Mapa de pontos fracos calculado a partir das tentativas registradas.
- Registro de correções de gabarito com campo de fonte/página.
- Gerador de guias/checklists por semana e área, usando os temas reais do cronograma.
- Exportação de cartões para Anki em TSV e geração de buscas para decks filtrados.
- Lista de videoaulas e biblioteca de links de materiais.
- Roteiro de tutoria ativa/teach-back e prática com questões próprias.
- Personalização de cores e fonte da área Med Study Kit.

## Limites de integrações externas
Os módulos locais não fingem possuir acesso a sistemas que não foram conectados. A busca automática em LMS/Drive/Panopto, sincronização direta de decks Anki, geração de guias a partir de PDFs não enviados e tutoria com IA exigem acesso/conector ou materiais específicos. Nesta versão há importação/exportação, organização por links e ferramentas locais. Questões importadas devem ser de autoria própria, fornecidas pela faculdade ou licenciadas para uso.

## Dados e privacidade
Os dados novos usam chaves `medkit.*` no `localStorage`. Os dados antigos não são sobrescritos. Os dados permanecem no mesmo navegador e domínio, mas não sincronizam automaticamente entre dispositivos. Exporte os bancos de questões e mantenha cópias de segurança dos registros importantes.

## Executar
```bash
npm install
npm run dev
```

Publicação: substitua os arquivos do projeto no repositório GitHub e faça commit/push; a Vercel inicia o deploy automaticamente quando conectada ao repositório.
