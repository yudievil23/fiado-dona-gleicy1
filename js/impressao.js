function imprimirArea(html) {
  const area = document.getElementById('print-area');
  area.innerHTML = html;
  window.print();
}

function imprimirComprovanteFiado(fiado, itens, cliente) {
  const linhasItens = (itens || []).map(i =>
    `<div class="cupom-linha"><span>${i.quantidade}x ${i.descricao}</span><span>${formatarMoeda(i.subtotal)}</span></div>`
  ).join('');
  imprimirArea(`
    <div class="cupom-titulo">RESTAURANTE DONA GLEICY<br/>COMPROVANTE DE FIADO</div>
    <div>Cliente: ${cliente?.nome_completo || '-'}</div>
    <div>Consumo: ${formatarDataBR(fiado.data_consumo)} | Venc.: ${formatarDataBR(fiado.data_vencimento)}</div>
    <div class="cupom-sep"></div>
    ${linhasItens}
    <div class="cupom-sep"></div>
    <div class="cupom-linha"><strong>TOTAL</strong><strong>${formatarMoeda(fiado.valor_total)}</strong></div>
    <div class="cupom-linha"><span>Saldo</span><span>${formatarMoeda(fiado.saldo_restante)}</span></div>
  `);
}

function imprimirReciboPagamento(pag, cliente) {
  imprimirArea(`
    <div class="cupom-titulo">RESTAURANTE DONA GLEICY<br/>RECIBO DE PAGAMENTO</div>
    <div>Cliente: ${cliente?.nome_completo || '-'}</div>
    <div>Data: ${formatarDataBR(pag.data_pagamento)} | Forma: ${pag.forma_pagamento}</div>
    <div class="cupom-sep"></div>
    <div class="cupom-linha"><strong>VALOR RECEBIDO</strong><strong>${formatarMoeda(pag.valor_recebido)}</strong></div>
    ${pag.observacao ? `<div>Obs.: ${pag.observacao}</div>` : ''}
  `);
}

function imprimirExtratoCliente(cliente, fiados, pagamentos) {
  const totalDevido = fiados.filter(f => f.status_financeiro !== 'cancelado').reduce((s, f) => s + Number(f.saldo_restante || 0), 0);
  const totalPago = pagamentos.reduce((s, p) => s + Number(p.valor_recebido || 0), 0);
  const linhasFiados = fiados.map(f =>
    `<div class="cupom-linha"><span>${formatarDataBR(f.data_consumo)} (${f.status_financeiro})</span><span>${formatarMoeda(f.saldo_restante)}</span></div>`
  ).join('');
  imprimirArea(`
    <div class="cupom-titulo">RESTAURANTE DONA GLEICY<br/>EXTRATO DO CLIENTE</div>
    <div>Cliente: ${cliente.nome_completo}</div>
    <div class="cupom-sep"></div>
    ${linhasFiados}
    <div class="cupom-sep"></div>
    <div class="cupom-linha"><span>Total Pago</span><span>${formatarMoeda(totalPago)}</span></div>
    <div class="cupom-linha"><strong>SALDO DEVEDOR</strong><strong>${formatarMoeda(totalDevido)}</strong></div>
  `);
}