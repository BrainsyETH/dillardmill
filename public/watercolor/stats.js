'use strict';
// Cookie-free visit counts (Vercel Web Analytics). Dates, group sizes and
// booking codes are removed from addresses before anything is sent.
(() => {
  window.va = window.va || function (...params) { (window.vaq = window.vaq || []).push(params); };
  window.va('beforeSend', event => {
    const url = new URL(event.url);
    const kept = new URLSearchParams([...url.searchParams].filter(([name]) => /^utm_(source|medium|campaign)$/.test(name)));
    url.search = kept;
    url.hash = '';
    url.pathname = url.pathname.replace(/^\/booking\/confirmation\/.*/, '/booking/confirmation');
    return {...event, url: url.href};
  });
  const count = name => window.va('event', {name, data: {page: location.pathname.replace(/^(\/booking\/confirmation)\/.*/, '$1')}});
  document.addEventListener('click', e => {
    const href = e.target.closest?.('a[href]')?.href || '';
    if (/^https:\/\/www\.airbnb\.com\//.test(href)) count('Airbnb');
    else if (/^https:\/\/www\.hipcamp\.com\//.test(href)) count('Hipcamp');
    else if (href.startsWith('tel:')) count('Phone');
    else if (href.startsWith('mailto:')) count('Email');
  });
  document.addEventListener('submit', e => {
    if (e.target.matches('.datebar')) count(e.target.matches('.eventbar') ? 'Wedding dates' : e.target.id === 'stay-request' ? 'Farm dates' : 'Stay search');
  });
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;
  const script = document.createElement('script');
  script.src = '/_vercel/insights/script.js';
  script.defer = true;
  document.head.append(script);
})();
