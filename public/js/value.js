// The bidding sheet on /hq/value/: choose a work, type a number next to a right, press Bid. The number goes to worker/bids.js and
// is on the page at once. ?of=WORK-ID in the address chooses the work; the ask and the bid on a work's own page link here with it.
(() => {
  const sheet = document.querySelector('.bid');
  if (!sheet) return;
  const pick = sheet.querySelector('#bid-work'), said = sheet.querySelector('.bid__said'), rows = [...sheet.querySelectorAll('.bid__row')];
  const names = {service: 'Service', ip: 'Intellectual property', goodwill: 'Goodwill', ownership: 'Ownership'}, RIGHTS = Object.keys(names);
  const money = cents => 'USD ' + (cents / 100).toLocaleString('en-US', {minimumFractionDigits: cents % 100 ? 2 : 0});
  let best = {};

  function show() {
    const asks = JSON.parse(pick.selectedOptions[0].dataset.ask ?? '{}'), bids = best[pick.value] ?? {};
    for (const row of rows) {
      const right = row.dataset.right;
      row.querySelector('[data-side="ask"]').textContent = asks[right] ?? 'No ask yet';
      row.querySelector('[data-side="bid"]').textContent = bids[right] ? money(bids[right]) : 'No bids yet';
    }
  }
  function take(book) {
    best = book.best;
    show();
    for (const cell of document.querySelectorAll('[data-bids]')) {
      const bids = best[cell.dataset.bids] ?? {}, known = RIGHTS.filter(right => bids[right]);
      cell.textContent = known.map(right => money(bids[right]) + ' ' + names[right]).join(', ') || 'No bids yet';
    }
    const total = document.querySelector('[data-bids-total]');
    if (total) total.textContent = book.total.toLocaleString('en-US');
  }
  function choose(work, move) {
    if (![...pick.options].some(o => o.value === work)) return;
    pick.value = work;
    show();
    if (move) sheet.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  }

  pick.addEventListener('change', () => { history.replaceState(null, '', '?of=' + pick.value); show(); });
  document.querySelector('.value-book').addEventListener('click', e => {
    const link = e.target.closest('a[data-bids]');
    if (!link || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    history.replaceState(null, '', '?of=' + link.dataset.bids);
    choose(link.dataset.bids, true);
  });
  for (const row of rows) row.addEventListener('submit', async e => {
    e.preventDefault();
    const field = row.elements.price, button = row.querySelector('button'), typed = field.value.replace(/[\s,$]|USD/gi, ''), price = Number(typed);
    if (!typed || !(price > 0)) { said.textContent = 'Type a number, such as 40 or 1,200.'; field.focus(); return; }
    button.disabled = true;
    said.textContent = 'Sending your bid.';
    try {
      const work = pick.value, title = pick.selectedOptions[0].textContent, right = row.dataset.right;
      const answer = await fetch('/api/bids', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({work, right, price})});
      const book = await answer.json();
      if (!answer.ok) throw new Error(book.error);
      take(book);
      field.value = '';
      const cents = Math.round(price * 100), lead = book.best[work]?.[right] === cents;
      said.innerHTML = `Bid ${book.n} is on the book: <b></b>. ${lead ? 'It is the highest so far.' : 'A higher bid is already there.'} To take it further, <a href="../contact/">write to Parkus</a> and name bid ${book.n}.`;
      said.querySelector('b').textContent = `${money(cents)} for ${title}, ${names[right].toLowerCase()}`;
    } catch (error) {
      said.textContent = error instanceof TypeError || error instanceof SyntaxError ? 'The bid did not arrive. Check the connection and try again.' : error.message;
    }
    button.disabled = false;
  });

  choose(new URLSearchParams(location.search).get('of') ?? 'SITE');
  fetch('/api/bids').then(r => r.ok ? r.json() : Promise.reject(r.status)).then(take)
    .catch(() => { said.textContent = 'The bids cannot be read for the moment. Try again later.'; });
})();
// The worksheet on the price page: three usual ways to value something, worked out from what the reader types.
// Nothing is sent or kept.
(() => {
  const form = document.querySelector('.value-sheet form');
  if (!form) return;
  const range = form.querySelector('.value-sheet__range'), empty = range.textContent;
  const read = name => (form.elements[name].value === '' ? null : Math.max(0, form.elements[name].valueAsNumber));
  const show = n => Math.round(n).toLocaleString('en');
  const ways = {
    cost() {
      const [hours, rate, spent] = ['hours', 'rate', 'spent'].map(read);
      const work = hours === null || rate === null ? null : hours * rate;
      return work === null && spent === null ? null : (work ?? 0) + (spent ?? 0);
    },
    market() {
      const known = ['low', 'high'].map(read).filter(n => n !== null);
      return known.length ? known.reduce((a, b) => a + b) / known.length : null;
    },
    income() {
      const [income, years, discount] = ['income', 'years', 'discount'].map(read);
      if (income === null || years === null) return null;
      const r = (discount ?? 0) / 100;
      return r ? income * (1 - (1 + r) ** -years) / r : income * years;
    },
  };
  function work() {
    const values = [];
    for (const field of form.querySelectorAll('[data-way]')) {
      const value = ways[field.dataset.way]();
      field.querySelector('output').textContent = value === null ? '—' : show(value);
      if (value !== null) values.push(value);
    }
    const low = Math.min(...values), high = Math.max(...values);
    range.textContent = !values.length ? empty
      : values.length === 1 ? 'One way of looking at it gives ' + show(low) + '. Fill in another column to compare.'
      : 'A fair price lies somewhere between ' + show(low) + ' and ' + show(high) + '.';
  }
  form.addEventListener('input', work);
  form.addEventListener('submit', e => e.preventDefault());
  work();
})();
