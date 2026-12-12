let audioCtx = null;

function tocarAlertaDiscreto() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 660;
    gain.gain.value = 0.04;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.14);
  } catch (_) { /* bloqueio de áudio pelo navegador */ }
}

function iniciarRealtimeSupermercado() {
  const statusEl = document.getElementById('realtime-status');
  const canal = db.channel('compras-realtime')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'compras_supermercado' }, (payload) => {
      const registro = payload.new || payload.old;
      const mesmaData = !registro?.data_referencia || registro.data_referencia === hojeManausISO();

      if (payload.eventType === 'INSERT' && registro?.origem_dispositivo !== DEVICE_ID && mesmaData) {
        const hora = new Date().toLocaleTimeString('pt-BR', { timeZone: TZ_MANAUS, hour: '2-digit', minute: '2-digit' });
        toast(`Compras do Dia: novo produto "${registro.nome_produto}" (${hora})`, 'ok');
        tocarAlertaDiscreto();
      }

      if (document.getElementById('view-supermercado').classList.contains('active')) {
        carregarSupermercado();
      }
      carregarDashboard();
    })
    .subscribe((status) => {
      if (statusEl) statusEl.textContent = status === 'SUBSCRIBED' ? 'Realtime ativo' : status;
    });

  return canal;
}