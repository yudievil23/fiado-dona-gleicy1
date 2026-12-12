async function carregarPagamentos() {
  const { data, error } = await db.from('pagamentos').select('*, clientes(nome_completo)').order('criado_em', { ascending: false });
  if (error) return toast('Erro ao carregar pagamentos', 'err');
  document.getElementById('lista-pagamentos').innerHTML = `<table><thead><tr><th>Data</th><th>Cliente</th><th>Forma</th><th>Valor</th><th>Obs.</th></tr></thead><tbody>
    ${(data || []).map(p => `<tr>
      <td>${formatarDataBR(p.data_pagamento)}</td>
      <td>${p.clientes?.nome_completo || '-'}</td>
      <td>${p.forma_pagamento}</td>
      <td>${formatarMoeda(p.valor_recebido)}</td>
      <td>${p.observacao || '-'}</td>
    </tr>`).join('') || '<tr><td colspan="5">Nenhum pagamento registrado.</td></tr>'}
  </tbody></table>`;
}

async function abrirFormPagamento(fiadoId) {
  const { data: fiado } = await db.from('fiados').select('*, clientes(nome_completo)').eq('id', fiadoId).single();
  if (!fiado) return;

  abrirModal('Registrar Pagamento', `
    <div class="saldo-destaque"><span>Saldo atual da dívida</span><strong>${formatarMoeda(fiado.saldo_restante)}</strong></div>
    <form id="form-pagamento" class="form-grid">
      <label>Valor recebido (R$) *<input type="number" step="0.01" min="0.01" name="valor_recebido" class="input" required value="${fiado.saldo_restante}" /></label>
      <label>Forma de pagamento<select name="forma_pagamento" class="input">
        <option value="pix">Pix</option><option value="dinheiro">Dinheiro</option><option value="cartao">Cartão</option><option value="outros">Outros</option>
      </select></label>
      <label>Data do pagamento<input type="date" name="data_pagamento" class="input" value="${hojeManausISO()}" /></label>
      <label>Observação<input name="observacao" class="input" /></label>
      <div class="card-actions">
        <button type="submit" class="btn btn-primary">Confirmar Pagamento</button>
        <button type="button" class="btn btn-secondary" onclick="fecharModal()">Cancelar</button>
      </div>
    </form>
  `, (corpo) => {
    corpo.querySelector('#form-pagamento').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const valor = Number(fd.get('valor_recebido'));
      let permitirExcedente = false;
      if (valor > Number(fiado.saldo_restante)) {
        permitirExcedente = confirm('O valor informado é maior que o saldo restante. Deseja confirmar mesmo assim?');
        if (!permitirExcedente) return;
      }
      const btn = e.target.querySelector('button[type="submit"]');
      setBotaoCarregando(btn, true);

      const { data, error } = await db.rpc('registrar_pagamento_fiado', {
        p_fiado_id: fiadoId,
        p_valor_recebido: valor,
        p_forma_pagamento: fd.get('forma_pagamento'),
        p_data_pagamento: fd.get('data_pagamento'),
        p_observacao: fd.get('observacao') || null,
        p_permitir_excedente: permitirExcedente,
        p_origem_dispositivo: DEVICE_ID
      });
      setBotaoCarregando(btn, false);
      if (error) return toast(error.message, 'err');

      toast('Pagamento registrado!');
      fecharModal();
      if (clienteSelecionadoId) abrirDetalheCliente(clienteSelecionadoId);
      carregarFiados();
      carregarPagamentos();
      carregarDashboard();
      if (confirm('Deseja imprimir o recibo de 80mm?')) {
        imprimirReciboPagamento({ valor_recebido: valor, forma_pagamento: fd.get('forma_pagamento'), data_pagamento: fd.get('data_pagamento'), observacao: fd.get('observacao') }, fiado.clientes);
      }
    });
  });
}