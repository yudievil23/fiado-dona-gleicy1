-- =========================================================
-- FIADO RESTAURANTE DONA GLEICY - SETUP COMPLETO SUPABASE
-- Rode este arquivo inteiro de uma vez no SQL Editor.
-- (Equivale a schema.sql + configuracoes.sql + funcoes.sql + seguranca.sql)
-- =========================================================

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


-- =========================================================
-- DADOS INICIAIS (IDEMPOTENTES)
-- =========================================================

INSERT INTO public.configuracoes (nome_sistema, subtitulo_sistema, timezone, moeda)
SELECT 'FIADO', 'RESTAURANTE DONA GLEICY', 'America/Manaus', 'BRL'
WHERE NOT EXISTS (SELECT 1 FROM public.configuracoes);

INSERT INTO public.supermercados (nome) VALUES
  ('DB Supermercado'),
  ('Supermercado Vitória'),
  ('Supermercado Baratão')
ON CONFLICT (nome) DO NOTHING;


-- =========================================================
-- FUNÇÕES E REGRAS FINANCEIRAS (POSTGRESQL)
-- =========================================================

-- Helper: data atual em America/Manaus
CREATE OR REPLACE FUNCTION public.data_hoje_manaus()
RETURNS DATE
LANGUAGE sql
STABLE
AS $$
  SELECT (NOW() AT TIME ZONE 'America/Manaus')::date;
$$;

-- Registrar pagamento com bloqueio de linha (FOR UPDATE)
CREATE OR REPLACE FUNCTION public.registrar_pagamento_fiado(
  p_fiado_id UUID,
  p_valor_recebido NUMERIC,
  p_forma_pagamento VARCHAR,
  p_data_pagamento DATE,
  p_observacao TEXT DEFAULT NULL,
  p_permitir_excedente BOOLEAN DEFAULT FALSE,
  p_origem_dispositivo VARCHAR DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_fiado public.fiados%ROWTYPE;
  v_novo_pago NUMERIC(12,2);
  v_novo_saldo NUMERIC(12,2);
  v_novo_status VARCHAR(20);
  v_pagamento_id UUID;
BEGIN
  SELECT * INTO v_fiado
  FROM public.fiados
  WHERE id = p_fiado_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Fiado não encontrado.';
  END IF;

  IF v_fiado.status_financeiro = 'cancelado' THEN
    RAISE EXCEPTION 'Não é possível registrar pagamento em um fiado cancelado.';
  END IF;

  IF p_valor_recebido <= 0 THEN
    RAISE EXCEPTION 'O valor recebido deve ser maior que zero.';
  END IF;

  IF p_valor_recebido > v_fiado.saldo_restante AND NOT COALESCE(p_permitir_excedente, FALSE) THEN
    RAISE EXCEPTION 'Valor superior ao saldo restante (R$ %). Confirme o excedente para prosseguir.', v_fiado.saldo_restante;
  END IF;

  INSERT INTO public.pagamentos (
    fiado_id, cliente_id, valor_recebido, forma_pagamento, data_pagamento, observacao
  ) VALUES (
    v_fiado.id, v_fiado.cliente_id, p_valor_recebido, p_forma_pagamento,
    COALESCE(p_data_pagamento, public.data_hoje_manaus()), p_observacao
  )
  RETURNING id INTO v_pagamento_id;

  SELECT COALESCE(SUM(valor_recebido), 0)::NUMERIC(12,2)
  INTO v_novo_pago
  FROM public.pagamentos
  WHERE fiado_id = v_fiado.id;

  v_novo_saldo := GREATEST(0, (v_fiado.valor_total - v_novo_pago))::NUMERIC(12,2);

  IF v_novo_saldo = 0 THEN
    v_novo_status := 'pago';
  ELSIF v_novo_pago > 0 THEN
    v_novo_status := 'parcial';
  ELSE
    v_novo_status := 'pendente';
  END IF;

  UPDATE public.fiados
  SET valor_pago = v_novo_pago,
      saldo_restante = v_novo_saldo,
      status_financeiro = v_novo_status,
      atualizado_em = NOW()
  WHERE id = v_fiado.id;

  INSERT INTO public.historico (entidade, entidade_id, acao, origem_dispositivo, detalhes)
  VALUES (
    'pagamento',
    v_pagamento_id,
    'registrar_pagamento',
    p_origem_dispositivo,
    jsonb_build_object(
      'fiado_id', v_fiado.id,
      'cliente_id', v_fiado.cliente_id,
      'valor_recebido', p_valor_recebido,
      'forma_pagamento', p_forma_pagamento,
      'saldo_restante', v_novo_saldo,
      'status_financeiro', v_novo_status
    )
  );

  RETURN jsonb_build_object(
    'pagamento_id', v_pagamento_id,
    'valor_pago', v_novo_pago,
    'saldo_restante', v_novo_saldo,
    'status_financeiro', v_novo_status
  );
END;
$$;

-- Recalcular totais de um fiado após edição de itens
CREATE OR REPLACE FUNCTION public.recalcular_fiado(
  p_fiado_id UUID,
  p_origem_dispositivo VARCHAR DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_fiado public.fiados%ROWTYPE;
  v_total_itens NUMERIC(12,2);
  v_total_pago NUMERIC(12,2);
  v_saldo NUMERIC(12,2);
  v_status VARCHAR(20);
BEGIN
  SELECT * INTO v_fiado FROM public.fiados WHERE id = p_fiado_id FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;

  SELECT COALESCE(SUM(subtotal), 0)::NUMERIC(12,2)
  INTO v_total_itens FROM public.itens_fiado WHERE fiado_id = p_fiado_id;

  SELECT COALESCE(SUM(valor_recebido), 0)::NUMERIC(12,2)
  INTO v_total_pago FROM public.pagamentos WHERE fiado_id = p_fiado_id;

  v_saldo := GREATEST(0, (v_total_itens - v_total_pago))::NUMERIC(12,2);

  IF v_fiado.status_financeiro = 'cancelado' THEN
    v_status := 'cancelado';
  ELSIF v_saldo = 0 AND v_total_itens > 0 THEN
    v_status := 'pago';
  ELSIF v_total_pago > 0 THEN
    v_status := 'parcial';
  ELSE
    v_status := 'pendente';
  END IF;

  UPDATE public.fiados
  SET valor_total = v_total_itens,
      valor_pago = v_total_pago,
      saldo_restante = v_saldo,
      status_financeiro = v_status,
      atualizado_em = NOW()
  WHERE id = p_fiado_id;

  INSERT INTO public.historico (entidade, entidade_id, acao, origem_dispositivo, detalhes)
  VALUES (
    'fiado', p_fiado_id, 'recalcular', p_origem_dispositivo,
    jsonb_build_object('valor_total', v_total_itens, 'valor_pago', v_total_pago, 'saldo_restante', v_saldo)
  );
END;
$$;

-- Permite chamar as funções pelo app (chave anon)
GRANT EXECUTE ON FUNCTION public.data_hoje_manaus() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_pagamento_fiado(UUID, NUMERIC, VARCHAR, DATE, TEXT, BOOLEAN, VARCHAR) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.recalcular_fiado(UUID, VARCHAR) TO anon, authenticated;


-- =========================================================
-- SEGURANÇA (RLS) - ATENÇÃO: MODO SEM LOGIN (TESTE/INTERNO)
-- Para dados financeiros reais em produção, adicione autenticação
-- ou RPCs protegidas por PIN/token no servidor.
-- =========================================================

ALTER TABLE public.configuracoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fiados ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.itens_fiado ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pagamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historico ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supermercados ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.compras_supermercado ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOR t IN
    SELECT unnest(ARRAY[
      'configuracoes', 'clientes', 'fiados', 'itens_fiado',
      'pagamentos', 'historico', 'supermercados', 'compras_supermercado'
    ])
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS allow_all_%I ON public.%I;', t, t);
    EXECUTE format(
      'CREATE POLICY allow_all_%I ON public.%I FOR ALL USING (true) WITH CHECK (true);',
      t, t
    );
  END LOOP;
END $$;

-- =========================================================
-- PERMISSÕES DE ACESSO VIA API (PostgREST / chave anon)
-- =========================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.configuracoes, public.clientes, public.fiados, public.itens_fiado,
  public.pagamentos, public.historico, public.supermercados, public.compras_supermercado
TO anon, authenticated;

-- =========================================================
-- STORAGE: bucket público "fotos" (fotos de clientes e produtos)
-- =========================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('fotos', 'fotos', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "fotos leitura publica" ON storage.objects;
CREATE POLICY "fotos leitura publica" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'fotos');

DROP POLICY IF EXISTS "fotos envio" ON storage.objects;
CREATE POLICY "fotos envio" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'fotos');

DROP POLICY IF EXISTS "fotos atualizar" ON storage.objects;
CREATE POLICY "fotos atualizar" ON storage.objects
  FOR UPDATE TO anon, authenticated
  USING (bucket_id = 'fotos')
  WITH CHECK (bucket_id = 'fotos');

DROP POLICY IF EXISTS "fotos apagar" ON storage.objects;
CREATE POLICY "fotos apagar" ON storage.objects
  FOR DELETE TO anon, authenticated
  USING (bucket_id = 'fotos');

-- =========================================================
-- REALTIME: lista de compras sincronizada entre aparelhos
-- =========================================================
ALTER TABLE public.compras_supermercado REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'compras_supermercado'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.compras_supermercado;
  END IF;
END $$;
