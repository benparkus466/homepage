/* propositions.js — the Proposition Browser (css/propositions.css): the contents entry for the proposition in the
 * URL (#proposition-…) is marked as the current one; with no proposition in the URL, the first. */
(function () {
  'use strict';
  var links = document.querySelectorAll('.pb .contents a');
  if (!links.length) return;
  function update() {
    var target = location.hash || links[0].hash;
    Array.prototype.forEach.call(links, function (a) {
      if (a.hash === target) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
  }
  window.addEventListener('hashchange', update);
  update();
})();
