let clienteSelecionadoId = null;

async function carregarClientes() {
  const busca = (document.getElementById('busca-cliente')?.value || '').trim().toLowerCase();
  const mostrarInativos = document.getElementById('filtro-inativos')?.checked;

  let query = db.from('clientes').select('*').order('nome_completo');
  if (!mostrarInativos) query = query.eq('ativo', true);

  const { data, error } = await query;
  if (error) return toast('Erro ao carregar clientes', 'err');

  const filtrados = (data || []).filter(c =>
    c.nome_completo.toLowerCase().includes(busca) || (c.cpf || '').includes(busca)
  );

  const grid = document.getElementById('lista-clientes');
  grid.innerHTML = filtrados.map(c => `
    <div class="cliente-card" onclick="abrirDetalheCliente('${c.id}')">
      <div class="cliente-avatar">${c.foto_url ? `<img src="${c.foto_url}" class="cliente-avatar" />` : c.nome_completo.slice(0,2).toUpperCase()}</div>
      <div>
        <strong>${c.nome_completo}</strong>
        <div class="muted">${c.telefone || 'Sem telefone'} ${!c.ativo ? '• Inativo' : ''}</div>
      </div>
    </div>
  `).join('') || '<p class="muted">Nenhum cliente encontrado.</p>';
}

function abrirFormCliente(cliente = null) {
  abrirModal(cliente ? 'Editar Cliente' : 'Novo Cliente', `
    <form id="form-cliente" class="form-grid">
      <label>Nome completo *<input name="nome_completo" class="input" required value="${cliente?.nome_completo || ''}" /></label>
      <label>Telefone<input name="telefone" class="input" value="${cliente?.telefone || ''}" /></label>
      <label>CPF<input name="cpf" class="input" value="${cliente?.cpf || ''}" /></label>
      <label>Foto (opcional)<input type="file" name="foto" accept="image/*" class="input" /></label>
      <div class="card-actions">
        <button type="submit" class="btn btn-primary">Salvar</button>
        <button type="button" class="btn btn-secondary" onclick="fecharModal()">Cancelar</button>
      </div>
    </form>
  `, (corpo) => {
    corpo.querySelector('#form-cliente').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector('button[type="submit"]');
      setBotaoCarregando(btn, true);
      const fd = new FormData(e.target);
      let foto_url = cliente?.foto_url || null;

      const arquivo = fd.get('foto');
      if (arquivo && arquivo.size > 0) {
        const nomeSeguro = arquivo.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9._-]/g, '_');
        const path = `clientes/${Date.now()}_${nomeSeguro}`;
        const up = await db.storage.from('fotos').upload(path, arquivo);
        if (!up.error) foto_url = db.storage.from('fotos').getPublicUrl(path).data.publicUrl;
      }

      const payload = {
        nome_completo: String(fd.get('nome_completo')).trim(),
        telefone: String(fd.get('telefone') || '').trim() || null,
        cpf: String(fd.get('cpf') || '').replace(/\D/g, '') || null,
        foto_url
      };

      const res = cliente
        ? await db.from('clientes').update({ ...payload, atualizado_em: new Date().toISOString() }).eq('id', cliente.id).select().single()
        : await db.from('clientes').insert(payload).select().single();

      setBotaoCarregando(btn, false);
      if (res.error) return toast(res.error.message.includes('uq_clientes_cpf') ? 'CPF já cadastrado.' : 'Erro ao salvar cliente.', 'err');

      await registrarHistorico('cliente', res.data.id, cliente ? 'editar' : 'criar', payload);
      toast('Cliente salvo!');
      fecharModal();
      carregarClientes();
      if (clienteSelecionadoId === res.data.id) abrirDetalheCliente(res.data.id);
    });
  });
}

async function abrirDetalheCliente(id) {
  clienteSelecionadoId = id;
  const [{ data: cliente }, { data: fiados }, { data: pagamentos }] = await Promise.all([
    db.from('clientes').select('*').eq('id', id).single(),
    db.from('fiados').select('*').eq('cliente_id', id).order('criado_em', { ascending: false }),
    db.from('pagamentos').select('*').eq('cliente_id', id).order('criado_em', { ascending: false })
  ]);
  if (!cliente) return;

  const saldoDevedor = (fiados || []).filter(f => f.status_financeiro !== 'cancelado').reduce((s, f) => s + Number(f.saldo_restante || 0), 0);
  const totalPago = (pagamentos || []).reduce((s, p) => s + Number(p.valor_recebido || 0), 0);

  const box = document.getElementById('detalhe-cliente');
  box.hidden = false;
  box.innerHTML = `
    <div class="detalhe-header">
      <div>
        <h3>${cliente.nome_completo}</h3>
        <div class="muted">Tel: ${cliente.telefone || '-'} | CPF: ${cliente.cpf || '-'} | Cadastro: ${formatarDataBR(cliente.criado_em)}</div>
      </div>
      <div class="card-actions">
        <button type="button" class="btn btn-primary" onclick="abrirFormFiado('${cliente.id}')">+ Adicionar Fiado</button>
        <button type="button" class="btn btn-secondary" id="btn-editar-cli">Editar</button>
        <button type="button" class="btn btn-secondary" id="btn-extrato-cli">Extrato 80mm</button>
        <button type="button" class="btn btn-danger" onclick="alternarAtivoCliente('${cliente.id}', ${!cliente.ativo})">${cliente.ativo ? 'Inativar' : 'Reativar'}</button>
      </div>
    </div>
    <div class="kpi-grid">
      <article class="kpi-card warn"><span>Saldo Devedor</span><strong>${formatarMoeda(saldoDevedor)}</strong></article>
      <article class="kpi-card ok"><span>Total Pago</span><strong>${formatarMoeda(totalPago)}</strong></article>
    </div>
    <h4>Histórico de Fiados</h4>
    <div class="table-wrap"><table><thead><tr><th>Consumo</th><th>Vencimento</th><th>Situação</th><th>Saldo</th><th>Ações</th></tr></thead><tbody>
      ${(fiados || []).map(f => {
        const venc = situacaoVencimento(f.data_vencimento, f.status_financeiro);
        return `<tr>
          <td>${formatarDataBR(f.data_consumo)}</td>
          <td>${formatarDataBR(f.data_vencimento)} <span class="muted">(${venc.label})</span></td>
          <td><span class="badge badge-${f.status_financeiro}">${f.status_financeiro}</span></td>
          <td>${formatarMoeda(f.saldo_restante)}</td>
          <td>
            ${f.status_financeiro !== 'cancelado' && Number(f.saldo_restante) > 0 ? `<button class="btn btn-ok" onclick="abrirFormPagamento('${f.id}')">Pagar</button>` : ''}
            <button class="btn btn-secondary" onclick="imprimirFiadoPorId('${f.id}')">Imprimir</button>
            ${f.status_financeiro !== 'cancelado' ? `<button class="btn btn-danger" onclick="cancelarFiado('${f.id}')">Cancelar</button>` : ''}
          </td>
        </tr>`;
      }).join('') || '<tr><td colspan="5">Sem lançamentos.</td></tr>'}
    </tbody></table></div>
  `;
  box.querySelector('#btn-editar-cli').onclick = () => abrirFormCliente(cliente);
  box.querySelector('#btn-extrato-cli').onclick = () => imprimirExtratoCliente(cliente, fiados || [], pagamentos || []);
}

async function alternarAtivoCliente(id, novoEstado) {
  if (!confirm(novoEstado ? 'Reativar cliente?' : 'Inativar cliente? O histórico financeiro será mantido.')) return;
  const { error } = await db.from('clientes').update({ ativo: novoEstado }).eq('id', id);
  if (error) return toast('Erro ao atualizar cliente', 'err');
  await registrarHistorico('cliente', id, novoEstado ? 'reativar' : 'inativar');
  toast('Status do cliente atualizado!');
  carregarClientes();
  abrirDetalheCliente(id);
}