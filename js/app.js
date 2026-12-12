async function carregarDashboard() {
  const hoje = hojeManausISO();
  const [{ count: clientesAtivos }, { data: fiados }, { data: compras }] = await Promise.all([
    db.from('clientes').select('*', { count: 'exact', head: true }).eq('ativo', true),
    db.from('fiados').select('saldo_restante, valor_pago, status_financeiro'),
    db.from('compras_supermercado').select('comprado').eq('data_referencia', hoje)
  ]);

  const ativos = (fiados || []).filter(f => f.status_financeiro !== 'cancelado');
  const pendente = ativos.reduce((s, f) => s + Number(f.saldo_restante || 0), 0);
  const recebido = (fiados || []).reduce((s, f) => s + Number(f.valor_pago || 0), 0);
  const abertos = ativos.filter(f => Number(f.saldo_restante) > 0).length;

  document.getElementById('kpi-clientes').textContent = `${clientesAtivos || 0} ativos`;
  document.getElementById('kpi-recebido').textContent = formatarMoeda(recebido);
  document.getElementById('kpi-abertos').textContent = `${abertos} fiados`;
  document.getElementById('kpi-compras-pendentes').textContent = `${(compras || []).filter(c => !c.comprado).length} itens`;
  document.getElementById('kpi-compras-feitas').textContent = `${(compras || []).filter(c => c.comprado).length} itens`;

  const heroPend = document.getElementById('kpi-pendente-hero');
  if (heroPend) heroPend.textContent = formatarMoeda(pendente);
}

async function carregarConfiguracoes() {
  const { data } = await db.from('supermercados').select('*').order('nome');
  document.getElementById('lista-supermercados').innerHTML = (data || []).map(m => `<li>${m.nome}</li>`).join('');
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('data-manaus-label').textContent =
    new Intl.DateTimeFormat('pt-BR', { timeZone: TZ_MANAUS, dateStyle: 'full' }).format(new Date());

  document.querySelectorAll('.nav-item').forEach(b => b.onclick = () => navegarPara(b.dataset.view));
  document.querySelectorAll('.bottom-item').forEach(b => b.onclick = () => navegarPara(b.dataset.view));
  document.querySelectorAll('[data-goto]').forEach(b => b.onclick = () => navegarPara(b.dataset.goto));

  document.getElementById('btn-menu-mobile').onclick = () => {
    document.getElementById('sidebar').classList.toggle('open');
    document.getElementById('backdrop').hidden = !document.getElementById('sidebar').classList.contains('open');
  };
  document.getElementById('backdrop').onclick = () => navegarPara(document.querySelector('.nav-item.active')?.dataset.view || 'dashboard');

  const buscaGlobal = document.getElementById('busca-global');
  if (buscaGlobal) {
    buscaGlobal.addEventListener('input', (e) => {
      const valor = e.target.value;
      const buscaCliente = document.getElementById('busca-cliente');
      if (buscaCliente) buscaCliente.value = valor;
      if (!document.getElementById('view-clientes').classList.contains('active')) {
        navegarPara('clientes');
      } else {
        carregarClientes();
      }
    });
  }

  document.getElementById('btn-atualizar').onclick = () => navegarPara(document.querySelector('.nav-item.active')?.dataset.view || 'dashboard');
  document.getElementById('btn-novo-cliente').onclick = () => abrirFormCliente();
  document.getElementById('busca-cliente').oninput = carregarClientes;
  document.getElementById('filtro-inativos').onchange = carregarClientes;
  document.getElementById('filtro-status-fiado').onchange = carregarFiados;
  document.getElementById('btn-novo-fiado-geral').onclick = () => abrirFormFiado();
  document.getElementById('btn-add-produto').onclick = () => abrirFormProduto();
  document.getElementById('btn-buscar-historico-compras').onclick = carregarHistoricoCompras;
  document.getElementById('btn-gerar-relatorio').onclick = carregarRelatorios;
  document.getElementById('btn-imprimir-extrato-geral').onclick = () => window.print();

  document.getElementById('btn-salvar-supermercado').onclick = async () => {
    const nome = document.getElementById('novo-supermercado-nome').value.trim();
    if (!nome) return;
    await db.from('supermercados').upsert({ nome }, { onConflict: 'nome' });
    document.getElementById('novo-supermercado-nome').value = '';
    carregarConfiguracoes();
    toast('Supermercado salvo!');
  };

  document.getElementById('modal-fechar').onclick = fecharModal;
  document.getElementById('modal-overlay').onclick = (e) => { if (e.target.id === 'modal-overlay') fecharModal(); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharModal(); });

  iniciarRealtimeSupermercado();
  navegarPara('dashboard');
});