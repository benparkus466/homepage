// Talk to us (hq/contact/). The message goes to worker/letters.js. The words shown here stand on the form itself, in the language of the page.
(() => {
  const talk = document.querySelector('.talk'), form = talk?.querySelector('form');
  if (!form) return;
  const note = form.querySelector('.talk__note'), send = form.querySelector('button'), check = form.querySelector('.talk__check'), root = document.documentElement;
  let widget = null;
  // Cloudflare's check that a person is writing. The server names its key; without one there is no check to show.
  fetch('/api/letters').then(r => r.json()).then(({key}) => {
    if (!key) return;
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.onload = () => { widget = turnstile.render(check, {sitekey: key, size: 'flexible', language: root.lang, theme: root.dataset.theme === 'dark' ? 'dark' : 'light'}); };
    document.head.append(script);
  }).catch(() => {});
  form.noValidate = true;
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const {elements: f, dataset: say} = form, wrong = [...f].find(el => el.willValidate && (!el.checkValidity() || el.required && !el.value.trim()));
    talk.classList.add('was-sent');
    if (wrong) { note.textContent = wrong === f.email && wrong.value ? say.mail : say.form; wrong.focus(); return; }
    note.textContent = say.sending;
    send.disabled = true;
    try {
      const body = Object.fromEntries(['first', 'last', 'email', 'organization', 'website', 'about', 'fax'].map(k => [k, f[k].value.trim()]));
      body.check = widget === null ? '' : turnstile.getResponse(widget) ?? '';
      const answer = await fetch('/api/letters', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}), said = await answer.json();
      if (!answer.ok) throw said;
      note.textContent = `${say.sent} ${body.email}.`;
      form.reset();
      talk.classList.remove('was-sent');
    } catch (error) { note.textContent = say[error?.error] ?? say.down; }
    send.disabled = false;
    if (widget !== null) turnstile.reset(widget);   // each check counts once
  });
})();
