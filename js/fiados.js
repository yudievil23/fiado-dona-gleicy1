async function carregarFiados() {
  const status = document.getElementById('filtro-status-fiado')?.value || '';
  let q = db.from('fiados').select('*, clientes(nome_completo)').order('criado_em', { ascending: false });
  if (status) q = q.eq('status_financeiro', status);
  const { data } = await q;

  document.getElementById('lista-fiados').innerHTML = `<table><thead><tr><th>Cliente</th><th>Consumo</th><th>Vencimento</th><th>Status</th><th>Saldo</th><th>Ações</th></tr></thead><tbody>
    ${(data || []).map(f => {
      const v = situacaoVencimento(f.data_vencimento, f.status_financeiro);
      return `<tr>
        <td>${f.clientes?.nome_completo || '-'}</td>
        <td>${formatarDataBR(f.data_consumo)}</td>
        <td>${formatarDataBR(f.data_vencimento)} <span class="muted">(${v.label})</span></td>
        <td><span class="badge badge-${f.status_financeiro}">${f.status_financeiro}</span></td>
        <td>${formatarMoeda(f.saldo_restante)}</td>
        <td>
          ${f.status_financeiro !== 'cancelado' && Number(f.saldo_restante) > 0 ? `<button class="btn btn-ok" onclick="abrirFormPagamento('${f.id}')">Pagar</button>` : ''}
          <button class="btn btn-secondary" onclick="imprimirFiadoPorId('${f.id}')">Imprimir</button>
        </td>
      </tr>`;
    }).join('') || '<tr><td colspan="6">Nenhum fiado encontrado.</td></tr>'}
  </tbody></table>`;
}

async function abrirFormFiado(clientePreSelecionado = '') {
  const { data: clientes } = await db.from('clientes').select('id, nome_completo').eq('ativo', true).order('nome_completo');
  const hoje = hojeManausISO();

  abrirModal('Adicionar Fiado', `
    <form id="form-fiado" class="form-grid">
      <label>Cliente *<select name="cliente_id" class="input" required>
        ${(clientes || []).map(c => `<option value="${c.id}" ${c.id === clientePreSelecionado ? 'selected' : ''}>${c.nome_completo}</option>`).join('')}
      </select></label>
      <div class="inline-form">
        <label>Data consumo<input type="date" name="data_consumo" class="input" value="${hoje}" required /></label>
        <label>Vencimento<input type="date" name="data_vencimento" class="input" value="${hoje}" required /></label>
      </div>
      <strong>Produtos</strong>
      <div id="itens-fiado-container" class="itens-lista"></div>
      <button type="button" id="btn-add-item" class="btn btn-secondary">+ Item</button>
      <div class="fiado-total-box"><span>Total</span><span id="fiado-total-preview">R$ 0,00</span></div>
      <label>Observação<input name="observacao" class="input" /></label>
      <div class="card-actions">
        <button type="submit" class="btn btn-primary">Salvar Fiado</button>
        <button type="button" class="btn btn-secondary" onclick="fecharModal()">Cancelar</button>
      </div>
    </form>
  `, (corpo) => {
    const container = corpo.querySelector('#itens-fiado-container');
    const addLinha = () => {
      const row = document.createElement('div');
      row.className = 'item-row';
      row.innerHTML = `
        <input class="input item-desc" placeholder="Produto" required />
        <input type="number" step="0.001" min="0.001" class="input item-qtd" value="1" required />
        <input type="number" step="0.01" min="0" class="input item-unit" placeholder="0,00" required />
        <button type="button" class="btn btn-danger">✕</button>`;
      row.querySelector('button').onclick = () => { row.remove(); recalc(); };
      row.querySelectorAll('input').forEach(i => i.oninput = recalc);
      container.appendChild(row);
    };
    const recalc = () => {
      let total = 0;
      container.querySelectorAll('.item-row').forEach(r => {
        total += Number(r.querySelector('.item-qtd').value || 0) * Number(r.querySelector('.item-unit').value || 0);
      });
      corpo.querySelector('#fiado-total-preview').textContent = formatarMoeda(total);
    };
    corpo.querySelector('#btn-add-item').onclick = addLinha;
    addLinha();

    corpo.querySelector('#form-fiado').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const itens = [...container.querySelectorAll('.item-row')].map(r => {
        const qtd = Number(r.querySelector('.item-qtd').value);
        const unit = Number(r.querySelector('.item-unit').value);
        return { descricao: r.querySelector('.item-desc').value.trim(), quantidade: qtd, valor_unitario: unit, subtotal: Number((qtd * unit).toFixed(2)) };
      });
      const total = Number(itens.reduce((s, i) => s + i.subtotal, 0).toFixed(2));
      if (total <= 0) return toast('Informe ao menos um item com valor.', 'err');

      const btn = e.target.querySelector('button[type="submit"]');
      setBotaoCarregando(btn, true);

      const { data: fiado, error } = await db.from('fiados').insert({
        cliente_id: fd.get('cliente_id'),
        data_consumo: fd.get('data_consumo'),
        data_vencimento: fd.get('data_vencimento'),
        observacao: fd.get('observacao') || null,
        valor_total: total,
        valor_pago: 0,
        saldo_restante: total,
        status_financeiro: 'pendente'
      }).select().single();
      if (error) { setBotaoCarregando(btn, false); return toast('Erro ao criar fiado', 'err'); }

      await db.from('itens_fiado').insert(itens.map(i => ({ ...i, fiado_id: fiado.id })));
      await registrarHistorico('fiado', fiado.id, 'criar', { valor_total: total });

      setBotaoCarregando(btn, false);
      toast('Fiado salvo!');
      fecharModal();
      carregarFiados();
      carregarDashboard();
      if (clienteSelecionadoId === fiado.cliente_id) abrirDetalheCliente(fiado.cliente_id);
    });
  });
}

async function cancelarFiado(id) {
  const motivo = prompt('Motivo do cancelamento:');
  if (!motivo) return;
  const { error } = await db.from('fiados').update({
    status_financeiro: 'cancelado', saldo_restante: 0, motivo_cancelamento: motivo, cancelado_em: new Date().toISOString()
  }).eq('id', id);
  if (error) return toast('Erro ao cancelar', 'err');
  await registrarHistorico('fiado', id, 'cancelar', { motivo });
  toast('Fiado cancelado!');
  if (clienteSelecionadoId) abrirDetalheCliente(clienteSelecionadoId);
  carregarFiados();
  carregarDashboard();
}

async function imprimirFiadoPorId(id) {
  const { data: fiado } = await db.from('fiados').select('*, clientes(*)').eq('id', id).single();
  const { data: itens } = await db.from('itens_fiado').select('*').eq('fiado_id', id);
  if (fiado) imprimirComprovanteFiado(fiado, itens || [], fiado.clientes);
}