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