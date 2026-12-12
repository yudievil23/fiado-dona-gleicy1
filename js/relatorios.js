async function carregarRelatorios() {
  const ini = document.getElementById('rel-inicio')?.value;
  const fim = document.getElementById('rel-fim')?.value;

  let q = db.from('fiados').select('*, clientes(nome_completo)');
  if (ini) q = q.gte('data_consumo', ini);
  if (fim) q = q.lte('data_consumo', fim);
  const { data: fiados } = await q;

  const totalLancado = (fiados || []).filter(f => f.status_financeiro !== 'cancelado').reduce((s, f) => s + Number(f.valor_total || 0), 0);
  const totalPago = (fiados || []).reduce((s, f) => s + Number(f.valor_pago || 0), 0);
  const saldoTotal = (fiados || []).filter(f => f.status_financeiro !== 'cancelado').reduce((s, f) => s + Number(f.saldo_restante || 0), 0);

  document.getElementById('conteudo-relatorios').innerHTML = `
    <div class="kpi-grid">
      <article class="kpi-card"><span>Total Lançado</span><strong>${formatarMoeda(totalLancado)}</strong></article>
      <article class="kpi-card ok"><span>Total Recebido</span><strong>${formatarMoeda(totalPago)}</strong></article>
      <article class="kpi-card warn"><span>Saldo Devedor</span><strong>${formatarMoeda(saldoTotal)}</strong></article>
    </div>
    <table><thead><tr><th>Cliente</th><th>Consumo</th><th>Vencimento</th><th>Status</th><th>Saldo</th></tr></thead><tbody>
      ${(fiados || []).map(f => `<tr>
        <td>${f.clientes?.nome_completo || '-'}</td>
        <td>${formatarDataBR(f.data_consumo)}</td>
        <td>${formatarDataBR(f.data_vencimento)}</td>
        <td><span class="badge badge-${f.status_financeiro}">${f.status_financeiro}</span></td>
        <td>${formatarMoeda(f.saldo_restante)}</td>
      </tr>`).join('') || '<tr><td colspan="5">Sem dados no período.</td></tr>'}
    </tbody></table>`;
}
