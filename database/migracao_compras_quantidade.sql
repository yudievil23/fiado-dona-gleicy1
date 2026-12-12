-- =========================================================
-- MIGRAÇÃO: quantidade, valor unitário e total nas Compras do Dia
-- Aditiva e segura para rodar com o site em uso: só adiciona
-- colunas novas (com padrão) e preenche os itens já comprados.
-- Rode uma vez no SQL Editor do Supabase.
-- =========================================================

ALTER TABLE public.compras_supermercado
  ADD COLUMN IF NOT EXISTS quantidade NUMERIC(12,3) NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS valor_unitario NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS valor_total_item NUMERIC(12,2);

DO $$
BEGIN
  BEGIN
    ALTER TABLE public.compras_supermercado
      ADD CONSTRAINT chk_compras_quantidade CHECK (quantidade > 0);
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER TABLE public.compras_supermercado
      ADD CONSTRAINT chk_compras_unitario CHECK (valor_unitario IS NULL OR valor_unitario >= 0);
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER TABLE public.compras_supermercado
      ADD CONSTRAINT chk_compras_total_item CHECK (valor_total_item IS NULL OR valor_total_item >= 0);
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;

-- Itens já comprados antes desta melhoria: o valor pago vira o
-- total do item (quantidade 1), para os totais continuarem certos.
UPDATE public.compras_supermercado
SET valor_total_item = valor_pago,
    valor_unitario = valor_pago
WHERE comprado = TRUE
  AND valor_pago IS NOT NULL
  AND valor_total_item IS NULL;
