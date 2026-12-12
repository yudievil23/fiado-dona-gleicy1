async function carregarHistoricoCompras() {
  const input = document.getElementById('data-historico-compras');
  if (!input.value) input.value = hojeManausISO();

  const { data } = await db.from('compras_supermercado').select('*').eq('data_referencia', input.value).order('criado_em', { ascending: false });
  const totalGasto = (data || []).filter(i => i.comprado).reduce((s, i) => s + Number(i.valor_pago || 0), 0);

  document.getElementById('conteudo-historico-compras').innerHTML = `
    <p><strong>Data:</strong> ${formatarDataBR(input.value)} • <strong>Total gasto:</strong> ${formatarMoeda(totalGasto)}</p>
    <table><thead><tr><th>Produto</th><th>Mercado</th><th>Status</th><th>Valor Pago</th></tr></thead><tbody>
      ${(data || []).map(i => `<tr>
        <td>${i.nome_produto}</td>
        <td>${i.supermercado_nome || '-'}</td>
        <td>${i.comprado ? 'Comprado' : 'Pendente'}</td>
        <td>${i.comprado ? formatarMoeda(i.valor_pago) : '-'}</td>
      </tr>`).join('') || '<tr><td colspan="4">Sem registros nesse dia.</td></tr>'}
    </tbody></table>`;
}