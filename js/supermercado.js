async function carregarSupermercado() {
  const hoje = hojeManausISO();
  document.getElementById('supermercado-data-titulo').textContent = `Lista de Hoje (${formatarDataBR(hoje)})`;

  const { data, error } = await db.from('compras_supermercado').select('*').eq('data_referencia', hoje).order('criado_em', { ascending: false });
  if (error) return toast('Erro ao carregar compras', 'err');

  const pendentes = (data || []).filter(i => !i.comprado);
  const comprados = (data || []).filter(i => i.comprado);
  document.getElementById('supermercado-resumo').textContent = ` • ${pendentes.length} pendentes • ${comprados.length} comprados`;

  const renderItem = (item) => `
    <div class="compra-item ${item.comprado ? 'comprado' : ''}">
      ${item.foto_url ? `<img src="${item.foto_url}" class="compra-foto" />` : ''}
      <div style="flex:1">
        <strong>${item.nome_produto}</strong>
        <div class="muted">${item.supermercado_nome || 'Sem mercado'} ${item.observacao ? `• ${item.observacao}` : ''}</div>
        ${item.comprado ? `<div class="muted">Pago: ${formatarMoeda(item.valor_pago)}</div>` : ''}
      </div>
      <div class="card-actions" style="margin:0">
        ${!item.comprado
          ? `<button class="btn btn-ok" onclick="confirmarCompra('${item.id}')">Comprado</button>`
          : `<button class="btn btn-secondary" onclick="desfazerCompra('${item.id}')">Desfazer</button>`}
        <button class="btn btn-secondary" onclick="abrirFormProduto('${item.id}')">Editar</button>
        <button class="btn btn-danger" onclick="apagarProduto('${item.id}')">Excluir</button>
      </div>
    </div>`;

  document.getElementById('lista-compras-pendentes').innerHTML = pendentes.map(renderItem).join('') || '<p class="muted">Nada pendente.</p>';
  document.getElementById('lista-compras-comprados').innerHTML = comprados.map(renderItem).join('') || '<p class="muted">Nenhum item comprado ainda.</p>';
}

async function abrirFormProduto(id = null) {
  let item = null;
  if (id) {
    const { data } = await db.from('compras_supermercado').select('*').eq('id', id).single();
    item = data;
  }
  const { data: mercados } = await db.from('supermercados').select('id, nome').eq('ativo', true).order('nome');

  abrirModal(item ? 'Editar Produto' : 'Adicionar Produto', `
    <form id="form-produto" class="form-grid">
      <label>Nome do produto *<input name="nome_produto" class="input" required value="${item?.nome_produto || ''}" /></label>
      <label>Supermercado (lista ou novo)
        <input list="lista-mercados-dl" name="supermercado_nome" class="input" value="${item?.supermercado_nome || ''}" />
        <datalist id="lista-mercados-dl">${(mercados || []).map(m => `<option value="${m.nome}">`).join('')}</datalist>
      </label>
      <label>Observação<input name="observacao" class="input" value="${item?.observacao || ''}" /></label>
      <label>Foto (opcional)<input type="file" name="foto" accept="image/*" class="input" /></label>
      <div class="card-actions">
        <button type="submit" class="btn btn-primary">Salvar</button>
        <button type="button" class="btn btn-secondary" onclick="fecharModal()">Cancelar</button>
      </div>
    </form>
  `, (corpo) => {
    corpo.querySelector('#form-produto').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      let foto_url = item?.foto_url || null;
      const arquivo = fd.get('foto');
      if (arquivo && arquivo.size > 0) {
        const nomeSeguro = arquivo.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9._-]/g, '_');
        const path = `compras/${Date.now()}_${nomeSeguro}`;
        const up = await db.storage.from('fotos').upload(path, arquivo);
        if (!up.error) foto_url = db.storage.from('fotos').getPublicUrl(path).data.publicUrl;
      }

      const mercadoNome = String(fd.get('supermercado_nome') || '').trim() || null;
      if (mercadoNome) {
        await db.from('supermercados').upsert({ nome: mercadoNome }, { onConflict: 'nome' });
      }

      const payload = {
        nome_produto: String(fd.get('nome_produto')).trim(),
        supermercado_nome: mercadoNome,
        observacao: String(fd.get('observacao') || '').trim() || null,
        foto_url,
        origem_dispositivo: DEVICE_ID,
        atualizado_em: new Date().toISOString()
      };

      const res = item
        ? await db.from('compras_supermercado').update(payload).eq('id', item.id)
        : await db.from('compras_supermercado').insert({ ...payload, data_referencia: hojeManausISO() });
      if (res.error) return toast('Erro ao salvar produto', 'err');

      toast('Produto salvo!');
      fecharModal();
      carregarSupermercado();
    });
  });
}

function confirmarCompra(id) {
  abrirModal('Confirmar Compra', `
    <form id="form-confirmar-compra" class="form-grid">
      <label>Valor efetivamente pago (R$) *<input type="number" step="0.01" min="0" name="valor_pago" class="input" required /></label>
      <div class="card-actions">
        <button type="submit" class="btn btn-ok">Confirmar</button>
        <button type="button" class="btn btn-secondary" onclick="fecharModal()">Cancelar</button>
      </div>
    </form>
  `, (corpo) => {
    corpo.querySelector('#form-confirmar-compra').addEventListener('submit', async (e) => {
      e.preventDefault();
      const valor = Number(new FormData(e.target).get('valor_pago'));
      const { error } = await db.from('compras_supermercado').update({
        comprado: true, valor_pago: valor, comprado_em: new Date().toISOString(), origem_dispositivo: DEVICE_ID
      }).eq('id', id);
      if (error) return toast('Erro ao confirmar', 'err');
      await registrarHistorico('compra_supermercado', id, 'confirmar', { valor_pago: valor });
      fecharModal();
      carregarSupermercado();
    });
  });
}

async function desfazerCompra(id) {
  const { error } = await db.from('compras_supermercado').update({
    comprado: false, valor_pago: null, comprado_em: null, origem_dispositivo: DEVICE_ID
  }).eq('id', id);
  if (error) return toast('Erro ao desfazer', 'err');
  await registrarHistorico('compra_supermercado', id, 'desfazer');
  carregarSupermercado();
}

async function apagarProduto(id) {
  if (!confirm('Deseja realmente excluir este produto da lista?')) return;
  const { error } = await db.from('compras_supermercado').delete().eq('id', id);
  if (error) return toast('Erro ao excluir', 'err');
  await registrarHistorico('compra_supermercado', id, 'excluir');
  carregarSupermercado();
}