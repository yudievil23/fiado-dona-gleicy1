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
