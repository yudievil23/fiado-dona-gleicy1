const TZ_MANAUS = 'America/Manaus';

function hojeManausISO() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ_MANAUS, year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map(p => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function formatarMoeda(valor) {
  return Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatarDataBR(isoDate) {
  if (!isoDate) return '-';
  const [y, m, d] = String(isoDate).slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

function diferencaDiasManaus(dataISO) {
  if (!dataISO) return 0;
  const hoje = new Date(`${hojeManausISO()}T00:00:00-04:00`);
  const alvo = new Date(`${String(dataISO).slice(0, 10)}T00:00:00-04:00`);
  return Math.round((alvo - hoje) / 86400000);
}

function situacaoVencimento(dataVenc, statusFinanceiro) {
  if (statusFinanceiro === 'pago' || statusFinanceiro === 'cancelado') return { label: 'Encerrado', dias: 0 };
  const diff = diferencaDiasManaus(dataVenc);
  if (diff < 0) return { label: `Atrasado (${Math.abs(diff)}d)`, dias: diff };
  if (diff === 0) return { label: 'Vence hoje', dias: 0 };
  return { label: `Dentro do prazo (${diff}d)`, dias: diff };
}

function toast(msg, tipo = '') {
  const el = document.createElement('div');
  el.className = `toast ${tipo}`;
  el.textContent = msg;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

function abrirModal(titulo, html, onMount) {
  document.getElementById('modal-titulo').textContent = titulo;
  const corpo = document.getElementById('modal-corpo');
  corpo.innerHTML = html;
  document.getElementById('modal-overlay').hidden = false;
  if (onMount) onMount(corpo);
}

function fecharModal() {
  document.getElementById('modal-overlay').hidden = true;
  document.getElementById('modal-corpo').innerHTML = '';
}

async function registrarHistorico(entidade, entidadeId, acao, detalhes = {}) {
  await db.from('historico').insert({
    entidade, entidade_id: entidadeId, acao,
    origem_dispositivo: DEVICE_ID, detalhes
  });
}

function setBotaoCarregando(btn, carregando, textoCarregando = 'Salvando...') {
  if (!btn) return;
  if (carregando) {
    btn.dataset.textoOriginal = btn.textContent;
    btn.textContent = textoCarregando;
    btn.disabled = true;
  } else {
    btn.textContent = btn.dataset.textoOriginal || btn.textContent;
    btn.disabled = false;
  }
}