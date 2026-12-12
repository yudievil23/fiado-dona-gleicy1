-- =========================================================
-- FIADO RESTAURANTE DONA GLEICY - SCHEMA PRINCIPAL (POSTGRESQL)
-- =========================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA extensions;

-- Tabela de configurações gerais do sistema
CREATE TABLE IF NOT EXISTS public.configuracoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome_sistema VARCHAR(120) NOT NULL DEFAULT 'FIADO',
  subtitulo_sistema VARCHAR(160) NOT NULL DEFAULT 'RESTAURANTE DONA GLEICY',
  timezone VARCHAR(60) NOT NULL DEFAULT 'America/Manaus',
  moeda VARCHAR(10) NOT NULL DEFAULT 'BRL',
  pin_exclusao_hash TEXT,
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tabela de clientes
CREATE TABLE IF NOT EXISTS public.clientes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome_completo VARCHAR(160) NOT NULL,
  telefone VARCHAR(30),
  cpf VARCHAR(14),
  foto_url TEXT,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_clientes_nome_nao_vazio CHECK (char_length(trim(nome_completo)) > 0)
);

-- Impede CPF duplicado apenas quando informado
CREATE UNIQUE INDEX IF NOT EXISTS uq_clientes_cpf_notnull
  ON public.clientes (cpf)
  WHERE cpf IS NOT NULL AND btrim(cpf) <> '';

CREATE INDEX IF NOT EXISTS idx_clientes_nome ON public.clientes (nome_completo);
CREATE INDEX IF NOT EXISTS idx_clientes_ativo ON public.clientes (ativo);

-- Tabela de lançamentos de fiado
CREATE TABLE IF NOT EXISTS public.fiados (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id UUID NOT NULL REFERENCES public.clientes(id) ON DELETE RESTRICT,
  data_consumo DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'America/Manaus')::date,
  data_vencimento DATE NOT NULL,
  observacao TEXT,
  valor_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  valor_pago NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  saldo_restante NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  status_financeiro VARCHAR(20) NOT NULL DEFAULT 'pendente',
  motivo_cancelamento TEXT,
  cancelado_em TIMESTAMPTZ,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_fiados_status CHECK (status_financeiro IN ('pendente', 'parcial', 'pago', 'cancelado')),
  CONSTRAINT chk_fiados_valores CHECK (
    valor_total >= 0 AND valor_pago >= 0 AND saldo_restante >= 0
  )
);

CREATE INDEX IF NOT EXISTS idx_fiados_cliente ON public.fiados (cliente_id);
CREATE INDEX IF NOT EXISTS idx_fiados_vencimento ON public.fiados (data_vencimento);
CREATE INDEX IF NOT EXISTS idx_fiados_status ON public.fiados (status_financeiro);

-- Itens de cada fiado
CREATE TABLE IF NOT EXISTS public.itens_fiado (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fiado_id UUID NOT NULL REFERENCES public.fiados(id) ON DELETE CASCADE,
  descricao VARCHAR(200) NOT NULL,
  quantidade NUMERIC(12,3) NOT NULL,
  valor_unitario NUMERIC(12,2) NOT NULL,
  subtotal NUMERIC(12,2) NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_itens_qtd CHECK (quantidade > 0),
  CONSTRAINT chk_itens_unit CHECK (valor_unitario >= 0),
  CONSTRAINT chk_itens_sub CHECK (subtotal >= 0)
);

CREATE INDEX IF NOT EXISTS idx_itens_fiado ON public.itens_fiado (fiado_id);

-- Pagamentos (totais ou parciais)
CREATE TABLE IF NOT EXISTS public.pagamentos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fiado_id UUID NOT NULL REFERENCES public.fiados(id) ON DELETE RESTRICT,
  cliente_id UUID NOT NULL REFERENCES public.clientes(id) ON DELETE RESTRICT,
  valor_recebido NUMERIC(12,2) NOT NULL,
  forma_pagamento VARCHAR(40) NOT NULL DEFAULT 'pix',
  data_pagamento DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'America/Manaus')::date,
  observacao TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_pagamentos_valor CHECK (valor_recebido > 0),
  CONSTRAINT chk_pagamentos_forma CHECK (forma_pagamento IN ('dinheiro', 'pix', 'cartao', 'outros'))
);

CREATE INDEX IF NOT EXISTS idx_pagamentos_fiado ON public.pagamentos (fiado_id);
CREATE INDEX IF NOT EXISTS idx_pagamentos_cliente ON public.pagamentos (cliente_id);
CREATE INDEX IF NOT EXISTS idx_pagamentos_data ON public.pagamentos (data_pagamento);

-- Auditoria / histórico imutável de operações
CREATE TABLE IF NOT EXISTS public.historico (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entidade VARCHAR(50) NOT NULL,
  entidade_id UUID NOT NULL,
  acao VARCHAR(50) NOT NULL,
  origem_dispositivo VARCHAR(120),
  detalhes JSONB NOT NULL DEFAULT '{}'::jsonb,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_historico_entidade ON public.historico (entidade, entidade_id);
CREATE INDEX IF NOT EXISTS idx_historico_data ON public.historico (criado_em DESC);

-- Supermercados cadastrados
CREATE TABLE IF NOT EXISTS public.supermercados (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome VARCHAR(140) NOT NULL UNIQUE,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Compras de supermercado do dia
CREATE TABLE IF NOT EXISTS public.compras_supermercado (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome_produto VARCHAR(180) NOT NULL,
  quantidade NUMERIC(12,3) NOT NULL DEFAULT 1,
  valor_unitario NUMERIC(12,2),
  valor_total_item NUMERIC(12,2),
  foto_url TEXT,
  supermercado_id UUID REFERENCES public.supermercados(id) ON DELETE SET NULL,
  supermercado_nome VARCHAR(140),
  observacao TEXT,
  data_referencia DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'America/Manaus')::date,
  comprado BOOLEAN NOT NULL DEFAULT FALSE,
  valor_pago NUMERIC(12,2),
  comprado_em TIMESTAMPTZ,
  origem_dispositivo VARCHAR(120),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_compras_valor CHECK (valor_pago IS NULL OR valor_pago >= 0),
  CONSTRAINT chk_compras_quantidade CHECK (quantidade > 0),
  CONSTRAINT chk_compras_unitario CHECK (valor_unitario IS NULL OR valor_unitario >= 0),
  CONSTRAINT chk_compras_total_item CHECK (valor_total_item IS NULL OR valor_total_item >= 0)
);

CREATE INDEX IF NOT EXISTS idx_compras_data ON public.compras_supermercado (data_referencia);
CREATE INDEX IF NOT EXISTS idx_compras_comprado ON public.compras_supermercado (comprado);