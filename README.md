# FIADO — Restaurante Dona Gleicy

Sistema web para controle de fiados, pagamentos, comprovantes térmicos (80 mm) e lista de compras de supermercado em tempo real com Supabase (com quantidade, valor unitário, total automático por item e total geral da compra).

## Estrutura
- `index.html` — página principal
- `css/` — estilos (`style.css`, `responsivo.css`, `clientes.css`, `fiados.css`, `pagamentos.css`, `supermercado.css`, `impressao.css`)
- `js/` — scripts (`supabase.js` com a URL e a chave do projeto, `app.js`, `clientes.js`, `fiados.js`, `pagamentos.js`, `supermercado.js`, `historico-compras.js`, `relatorios.js`, `impressao.js`, `navegacao.js`, `notificacoes.js`, `utilitarios.js`)
- `database/` — SQL do Supabase

## Setup rápido
1. No Supabase, rode `database/supabase_setup.sql` inteiro no SQL Editor (ele já cria as tabelas, os dados iniciais, as funções de pagamento, o bucket público `fotos` e liga o Realtime da lista de compras). Os arquivos `schema.sql`, `configuracoes.sql`, `funcoes.sql` e `seguranca.sql` são as mesmas partes separadas, para rodar na ordem se preferir.
2. `js/supabase.js` já vem preenchido com a URL e a chave pública do projeto Supabase **fiado-dona-gleicy** (organização dona gleicy, região São Paulo), criado em 12/12/2026 com o banco já rodado e testado.
3. Publique no GitHub Pages (repositório público, Settings → Pages → branch `main`, pasta raiz).

## Aviso de privacidade
Esta versão abre direto sem login. Não armazene dados pessoais sensíveis em ambiente público sem adicionar autenticação ou PIN no servidor.
