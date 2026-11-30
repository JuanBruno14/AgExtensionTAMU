// Data sources page: freshness chips, summary numbers, search and source filters.
(function () {
  'use strict';
  var FRESH_DAYS = 14;
  var MONTHS = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
  function parseDate(t) {
    var m = /([A-Z][a-z]{2}) (\d{1,2}), (\d{4})/.exec(t || '');
    return m && m[1] in MONTHS ? new Date(+m[3], MONTHS[m[1]], +m[2]) : null;
  }
  var now = new Date();
  var newest = null;
  Array.prototype.forEach.call(document.querySelectorAll('.tag.fresh'), function (tag) {
    var d = parseDate(tag.textContent);
    if (!d) return;
    if (!newest || d > newest) newest = d;
    var days = Math.floor((now - d) / 86400000);
    if (days > FRESH_DAYS) {
      tag.className = tag.className.replace('fresh', 'aging');
      tag.title = 'Newest report in this average is more than ' + FRESH_DAYS + ' days old';
    }
    var dot = document.createElement('span');
    dot.className = 'dot';
    dot.setAttribute('aria-hidden', 'true');
    tag.insertBefore(dot, tag.firstChild);
    tag.appendChild(document.createTextNode(days > FRESH_DAYS ? ' · aging' : ' · fresh'));
  });
  var refresh = document.getElementById('statRefresh');
  if (refresh && newest) {
    refresh.textContent = newest.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  var gaps = document.getElementById('statGaps');
  if (gaps) gaps.textContent = String(document.querySelectorAll('#gaps .disclosure').length);

  var input = document.getElementById('q');
  var chips = document.querySelectorAll('.chip');
  var cards = document.querySelectorAll('.card[data-group]');
  var none = document.getElementById('noMatch');
  var group = 'all';
  function apply() {
    var q = (input.value || '').toLowerCase().trim();
    var shown = 0;
    Array.prototype.forEach.call(cards, function (card) {
      var inGroup = group === 'all' || card.getAttribute('data-group') === group;
      var rows = card.querySelectorAll('tbody tr');
      var any = !rows.length;
      Array.prototype.forEach.call(rows, function (tr) {
        var hit = !q || tr.textContent.toLowerCase().indexOf(q) !== -1;
        tr.classList.toggle('is-hidden', !hit);
        if (hit) any = true;
      });
      if (!rows.length && q) any = card.textContent.toLowerCase().indexOf(q) !== -1;
      var show = inGroup && any;
      card.classList.toggle('is-hidden', !show);
      if (show) shown++;
    });
    if (none) none.hidden = shown > 0;
  }
  Array.prototype.forEach.call(chips, function (chip) {
    chip.addEventListener('click', function () {
      group = chip.getAttribute('data-filter');
      Array.prototype.forEach.call(chips, function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
      apply();
    });
  });
  if (input) input.addEventListener('input', apply);
})();
