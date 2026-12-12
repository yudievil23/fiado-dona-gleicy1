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
