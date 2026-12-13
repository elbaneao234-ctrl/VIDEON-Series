/* VIDEON 2.0 · Página «Conectar con Spotter» */
(() => {
  const $ = (id) => document.getElementById(id);

  const show = (account) => {
    $('sp-off').hidden = Boolean(account);
    $('sp-on').hidden = !account;
    if (account) $('sp-who').textContent = `@${account.username}`;
  };

  const say = (text) => { $('sp-msg').textContent = text; };

  const resultText = (result) => {
    if (result.needsVideon) return 'Inicia sesión en VIDEON para enviar tus episodios.';
    if (!result.pending) return 'Todo al día: no hay episodios nuevos que enviar.';
    return `${result.pending} episodios enviados. Abre Spotter para verlos marcados.`;
  };

  document.addEventListener('DOMContentLoaded', async () => {
    try { show(await window.VIDEON_SPOTTER.getAccount()); } catch (e) { show(null); }

    $('sp-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = $('sp-connect');
      button.disabled = true;
      button.textContent = 'Conectando…';
      say('');
      try {
        const account = await window.VIDEON_SPOTTER.connect($('sp-user').value, $('sp-pass').value);
        $('sp-pass').value = '';
        show(account);
        say('¡Conectado! Enviando tus episodios…');
        say(resultText(await window.VIDEON_SPOTTER.sync({ force: true })));
      } catch (error) {
        say(error.message);
      } finally {
        button.disabled = false;
        button.textContent = 'Conectar';
      }
    });

    $('sp-sync').addEventListener('click', async () => {
      say('Enviando…');
      try { say(resultText(await window.VIDEON_SPOTTER.sync({ force: true }))); } catch (error) { say(error.message); }
    });

    $('sp-out').addEventListener('click', async () => {
      await window.VIDEON_SPOTTER.disconnect();
      show(null);
      say('Has desconectado Spotter.');
    });
  });
})();
