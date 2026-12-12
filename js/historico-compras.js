async function carregarHistoricoCompras() {
  const input = document.getElementById('data-historico-compras');
  if (!input.value) input.value = hojeManausISO();

  const { data } = await db.from('compras_supermercado').select('*').eq('data_referencia', input.value).order('criado_em', { ascending: false });
  const totalGasto = (data || []).filter(i => i.comprado).reduce((s, i) => s + valorCompradoItem(i), 0);
  const totalGeral = (data || []).reduce((s, i) => s + (i.comprado ? valorCompradoItem(i) : totalItemCompra(i)), 0);

  document.getElementById('conteudo-historico-compras').innerHTML = `
    <p><strong>Data:</strong> ${formatarDataBR(input.value)} • <strong>Total gasto:</strong> ${formatarMoeda(totalGasto)}</p>
    <table><thead><tr><th>Produto</th><th>Qtd</th><th>Valor Unit.</th><th>Total Item</th><th>Mercado</th><th>Status</th><th>Valor Pago</th></tr></thead><tbody>
      ${(data || []).map(i => `<tr>
        <td>${i.nome_produto}</td>
        <td>${formatarQuantidade(i.quantidade || 1)}</td>
        <td>${i.valor_unitario != null ? formatarMoeda(i.valor_unitario) : '-'}</td>
        <td>${totalItemCompra(i) > 0 ? formatarMoeda(totalItemCompra(i)) : '-'}</td>
        <td>${i.supermercado_nome || '-'}</td>
        <td>${i.comprado ? 'Comprado' : 'Pendente'}</td>
        <td>${i.comprado ? formatarMoeda(i.valor_pago) : '-'}</td>
      </tr>`).join('') || '<tr><td colspan="7">Sem registros nesse dia.</td></tr>'}
    </tbody><tfoot><tr><td colspan="6"><strong>Total geral do dia</strong></td><td><strong>${formatarMoeda(totalGeral)}</strong></td></tr></tfoot></table>`;
}