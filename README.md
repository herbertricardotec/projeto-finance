# Finanças por Conversa

Aplicativo mobile-first de organização de finanças pessoais que simplifica o controle do dinheiro através de conversas em linguagem natural com um Agente Financeiro virtual.

## Visão Geral

Finanças por Conversa reduz a complexidade dos aplicativos tradicionais de finanças. Em vez de formulários e planilhas, você registra receitas e despesas conversando com um assistente inteligente — como mandar uma mensagem para um amigo.

O app foi pensado para usuários iniciantes que querem organizar suas finanças sem precisar aprender conceitos complexos de contabilidade ou navegar por interfaces cheias de botões.

## Funcionalidades

### 1. Agente Financeiro (Chat)
O coração do aplicativo. Você conversa em linguagem natural para:
- **Registrar transações** — "Gastei R$ 45 no almoço", "Recebi R$ 3.200 de salário"
- **Criar metas** — "Quero juntar R$ 5.000 para viagem em dezembro"
- **Consultar resumos** — "Quanto gastei esse mês?", "Qual meu saldo?"

O agente entende o contexto, sugere categorias e confirma antes de salvar. Tudo acontece em uma única conversa contínua, sem telas interrompendo o fluxo.

### 2. Dashboard
Visão rápida da sua situação financeira:
- Saldo atual com evolução diária
- Últimas transações registradas
- Progresso das metas ativas
- Acesso rápido ao chat

### 3. Metas
Crie e acompanhe objetivos financeiros:
- Metas com valor, prazo e descrição
- Barra de progresso visual
- Depósitos manuais para atualizar o andamento
- Exemplos: viagem, emergência, novo celular

### 4. Relatórios
Análise mensal da sua movimentação:
- Gráfico de pizza por categoria de despesa
- Gráfico de barras com evolução mensal
- Total de receitas, despesas e saldo do período

### 5. Categorias
Sistema de categorias pré-cadastradas (Alimentação, Transporte, Moradia, Lazer, Saúde, Educação, Outros) com possibilidade de personalização nas configurações.

### 6. Configurações
- Editar perfil (nome, telefone)
- Gerenciar categorias personalizadas
- Preferências de notificações

## Stack Técnico

| Camada | Tecnologia |
|--------|-----------|
| Framework | TanStack Start (React + SSR) |
| Estilo | Tailwind CSS v4 |
| Backend | Lovable Cloud (PostgreSQL + Auth) |
| IA | Lovable AI Gateway (Gemini Flash) |
| Chat | AI SDK (useChat + streamText) |
| Gráficos | Recharts |
| Ícones | Lucide React |

## Arquitetura

- **Autenticação**: Email + senha via Lovable Cloud com sessão segura
- **Dados**: PostgreSQL com RLS (Row Level Security) — cada usuário vê apenas seus próprios dados
- **Agente IA**: Endpoint de streaming `/api/chat` com tool calling para registrar transações, criar metas e consultar resumos em tempo real
- **Design**: Direção visual "Editorial Sage" — paleta terrosa com verde-sálvia, terracota e creme, tipografia JetBrains Mono para valores financeiros

## Como Usar

1. Crie uma conta com email e senha
2. No Dashboard, acompanhe seu saldo e metas
3. Toque em **Chat** para conversar com o Agente Financeiro
4. Diga algo como "Gastei R$ 30 no Uber" — o agente registra automaticamente
5. Acesse **Relatórios** para ver análises mensais
6. Configure **Metas** para acompanhar objetivos de economia

## Próximos Passos

- Importação de extratos bancários
- Notificações inteligentes (alertas de orçamento, lembretes de metas)
- Gamificação para incentivar hábitos financeiros
- Modo família com compartilhamento de dados
- Conexão com Open Finance

---

Desenvolvido com foco em simplicidade, acessibilidade e empoderamento financeiro para iniciantes.
