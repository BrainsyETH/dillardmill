'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const guide = $('guide'), viewer = $('viewer');
  $('menu').addEventListener('click', () => {
    guide.showModal();
    guide.scrollTop = 0;
  });
  for (const dialog of [guide,viewer]) {
    dialog.querySelector('[data-dismiss]').onclick = () => dialog.close();
    dialog.addEventListener('click', e => {
      if (e.target === dialog && e.clientX > dialog.getBoundingClientRect().right) dialog.close();
      if (e.target.closest('a')) dialog.close();
    });
  }
  // Reference images start in watercolor on both the map and individual pages.
  for (const figure of document.querySelectorAll('.comparison')) {
    const toggle = figure.querySelector('[data-reveal]');
    const picture = figure.querySelector('.actual');
    const controls = figure.querySelectorAll('[data-mode]');
    const set = async photo => {
      const value = String(photo);
      toggle.setAttribute('aria-pressed', value);
      toggle.setAttribute('aria-label', 'Show ' + (photo ? 'watercolor' : 'photograph') + ' of ' + toggle.dataset.label);
      controls.forEach(b => b.setAttribute('aria-pressed',String((b.dataset.mode === 'photo') === photo)));
      if (photo) {
        picture.loading = 'eager';
        try { await picture.decode(); } catch { return set(false); }
      }
      if (toggle.getAttribute('aria-pressed') === value) figure.classList.toggle('show-photo',photo);
    };
    toggle.onclick = () => set(toggle.getAttribute('aria-pressed') !== 'true');
    controls.forEach(b => b.onclick = () => set(b.dataset.mode === 'photo'));
  }
  const topics = document.querySelectorAll('[data-pick]');
  topics.forEach(b => b.onclick = () => {
    topics.forEach(x => x.setAttribute('aria-pressed',String(x === b)));
    document.querySelectorAll('[data-topic]').forEach(a => {
      a.hidden = b.dataset.pick !== '0' && b.dataset.pick !== a.dataset.topic;
    });
  });
  // Keep a guest's dates, group and pets while they look around the stays.
  const todayHere = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const asked = new URLSearchParams(location.search), search = new URLSearchParams();
  for (const [name,form] of [['checkIn',/^\d{4}-\d\d-\d\d$/],['checkOut',/^\d{4}-\d\d-\d\d$/],['guests',/^[1-9]\d?$/],['pets',/^\d$/]]) {
    if (form.test(asked.get(name) || '')) search.set(name,asked.get(name));
  }
  if (!(search.get('checkIn') >= todayHere && search.get('checkOut') > search.get('checkIn'))) {
    search.delete('checkIn');
    search.delete('checkOut');
  }
  if (String(search)) for (const a of document.querySelectorAll('a[href^="/"]')) {
    const url = new URL(a.href);
    if (url.search || !/^\/(cozycottage|airstream|sebastian|book-the-farm|availability|inquire|lodging(\/[a-z-]+)?)$/.test(url.pathname)) continue;
    url.search = search;
    a.setAttribute('href',url.pathname + url.search + url.hash);
  }
  // Dates start today at the property. A check-in needs a later check-out.
  for (const form of document.querySelectorAll('.datebar:not(.eventbar)')) {
    const {checkIn, checkOut, guests} = form.elements;
    const nights = Number(form.dataset.nights), estimates = JSON.parse(form.dataset.estimates || 'null');
    const estimate = document.querySelector('.farmprice span');
    const today = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    const after = iso => new Date(Date.parse(iso) + nights * 864e5).toISOString().slice(0,10);
    for (const input of [checkIn,checkOut,guests]) {
      const value = search.get(input.name);
      if (value && !(input === guests && Number(value) > Number(guests.max))) input.value = value;
    }
    if (search.get('pets')) {
      const pets = document.createElement('input');
      pets.type = 'hidden'; pets.name = 'pets'; pets.value = search.get('pets');
      form.append(pets);
    }
    const sync = () => {
      checkIn.min = today;
      checkOut.min = after(checkIn.value || today);
      checkOut.required = !!checkIn.value;
      checkIn.required = !!checkOut.value;
      if (checkIn.value && checkOut.value && checkOut.value < checkOut.min) checkOut.value = '';
      if (!estimates) return;
      const longer = checkIn.value && checkOut.value > after(checkIn.value);
      estimate.textContent = (estimates[guests.value - 1] || estimates[0]) + '.' + (longer ? ' We’ll quote a longer stay.' : '');
    };
    form.addEventListener('input',sync);
    window.addEventListener('pageshow',sync);
    sync();
    // Leave empty dates out of the address.
    form.addEventListener('formdata',e => {
      for (const name of ['checkIn','checkOut']) if (!e.formData.get(name)) e.formData.delete(name);
    });
  }
  for (const form of document.querySelectorAll('.eventbar')) {
    const {eventDate, guests, dayGuests} = form.elements;
    const {max, dayGuest, included, base, firstTier, totals} = JSON.parse(form.dataset.event);
    const estimate = document.querySelector('.farmprice span');
    const sync = () => {
      eventDate.min = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
      const night = Number(guests.value), day = Number(dayGuests.value);
      dayGuests.max = max - (totals[night - 1] ? night : 1);
      // Without a valid group, show no total rather than a wrong one.
      const ok = totals[night - 1] && Number.isInteger(day) && day >= 0 && night + day <= max;
      const upToFirst = totals[Math.min(night,firstTier) - 1];
      const lines = ok && {base, tier1: upToFirst - base, tier2: totals[night - 1] - upToFirst, day: day * dayGuest, total: totals[night - 1] + day * dayGuest};
      document.querySelectorAll('[data-line]').forEach(n => n.textContent = lines ? '$' + lines[n.dataset.line].toLocaleString('en-US') : '–');
      const party = night > included ? night : 'up to ' + included;
      estimate.textContent = !ok ? 'Up to ' + totals.length + ' overnight and ' + max + ' in all.' :
        '$' + (totals[night - 1] + day * dayGuest).toLocaleString('en-US') + ' for 2 nights, ' +
        (day ? party + ' overnight and ' + day + (day === 1 ? ' day guest for one day.' : ' day guests for one day.') : party + ' guests.');
    };
    form.addEventListener('input',sync);
    window.addEventListener('pageshow',sync);
    sync();
    form.addEventListener('formdata',e => { if (!e.formData.get('eventDate')) e.formData.delete('eventDate'); });
  }
  let collection = [], position = 0, touch = null;
  function frame(index) {
    position = (index + collection.length) % collection.length;
    const image = collection[position];
    $('folio-image').src = image.href;
    $('folio-image').alt = image.dataset.caption;
    $('folio-caption').textContent = image.dataset.caption;
    $('folio-index').textContent = collection.length > 1 ? (position + 1) + ' / ' + collection.length : '';
    viewer.querySelectorAll('[data-next],[data-prev]').forEach(b => b.hidden = collection.length === 1);
  }
  const albums = Array.from(document.querySelectorAll('[data-album]'));
  albums.forEach(a => a.onclick = e => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    e.preventDefault();
    collection = albums.filter(n => n.dataset.album === a.dataset.album && !n.hidden && n.getClientRects().length);
    frame(collection.indexOf(a));
    viewer.showModal();
  });
  viewer.querySelector('[data-next]').onclick = () => frame(position+1);
  viewer.querySelector('[data-prev]').onclick = () => frame(position-1);
  viewer.addEventListener('keydown',e => {
    if (e.key === 'ArrowLeft') frame(position-1);
    if (e.key === 'ArrowRight') frame(position+1);
  });
  viewer.addEventListener('touchstart',e => touch = e.touches.length === 1 ? e.touches[0].clientX : null,{passive:true});
  viewer.addEventListener('touchend',e => {
    if (touch === null) return;
    const dx = e.changedTouches[0].clientX - touch;
    if (Math.abs(dx) > 50) frame(position + (dx < 0 ? 1 : -1));
    touch = null;
  },{passive:true});
  if ($('query')) {
    const input = $('query'), results = $('results');
    input.value = new URLSearchParams(location.search).get('q') || '';
    const plain = str => str.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    fetch('/watercolor/pages.json').then(r=>r.json()).then(pages => {
      function display() {
        const term = plain(input.value.trim());
        const matches = pages.filter(([,t,v]) => term.split(/\s+/).every(w => plain(t+' '+v).includes(w)));
        matches.sort((a,b) => Number(plain(b[1]).includes(term))-Number(plain(a[1]).includes(term)));
        $('results-count').textContent = matches.length ? matches.length + (matches.length === 1 ? ' page' : ' pages') : 'No matches. Try a place or activity.';
        results.replaceChildren(...matches.map(([url,title]) => {
          const a = document.createElement('a');
          a.textContent = title;
          a.href = url;
          return a;
        }));
      }
      display();
      input.addEventListener('input', display);
    }).catch(()=>$('results-count').textContent = 'Search is unavailable. Please use the menu.');
  }
})();
