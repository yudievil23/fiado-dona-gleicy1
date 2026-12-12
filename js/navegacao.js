const TITULOS_VIEW = {
  dashboard: 'Painel Principal',
  clientes: 'Clientes',
  fiados: 'Controle de Fiados',
  pagamentos: 'Pagamentos',
  supermercado: 'Compras de Supermercado do Dia',
  'historico-compras': 'Histórico de Compras',
  relatorios: 'Relatórios Financeiros',
  configuracoes: 'Configurações'
};

function navegarPara(viewName) {
  document.querySelectorAll('.view').forEach(v => { v.hidden = true; v.classList.remove('active'); });
  const alvo = document.getElementById(`view-${viewName}`);
  if (alvo) { alvo.hidden = false; alvo.classList.add('active'); }

  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === viewName));
  document.querySelectorAll('.bottom-item').forEach(b => b.classList.toggle('active', b.dataset.view === viewName));
  document.getElementById('view-title').textContent = TITULOS_VIEW[viewName] || 'Sistema';

  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('backdrop').hidden = true;

  if (viewName === 'dashboard') carregarDashboard();
  if (viewName === 'clientes') carregarClientes();
  if (viewName === 'fiados') carregarFiados();
  if (viewName === 'pagamentos') carregarPagamentos();
  if (viewName === 'supermercado') carregarSupermercado();
  if (viewName === 'historico-compras') carregarHistoricoCompras();
  if (viewName === 'relatorios') carregarRelatorios();
  if (viewName === 'configuracoes') carregarConfiguracoes();
}