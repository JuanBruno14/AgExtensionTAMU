(function(){
  'use strict';
  var STORE = 'tamuHerdTools.v1';
  function $(id){ return document.getElementById(id); }
  function fmt(n, d){ if(n == null || !isFinite(n)) return '—'; return n.toLocaleString('en-US', {minimumFractionDigits:d || 0, maximumFractionDigits:d || 0}); }
  function money(n, d){ if(n == null || !isFinite(n)) return '—'; return (n < 0 ? '−$' : '$') + Math.abs(n).toLocaleString('en-US', {minimumFractionDigits:d || 0, maximumFractionDigits:d || 0}); }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function num(v){ var n = parseFloat(v); return isFinite(n) ? n : null; }

  /* ================================================================ ENGINE (pure functions) */

  /* Water: NRC (2000) table as published in MSU Extension P2490. Gallons per head per day at 40..90 °F. */
  var W_TEMPS = [40, 50, 60, 70, 80, 90];
  var W_TABLE = {
    growing:   {label:'growing calves, heifers and steers', rows:[[400,[4.0,4.3,5.0,5.8,6.7,9.5]],[600,[5.3,5.8,6.5,7.8,8.9,12.7]],[800,[6.1,6.8,7.9,9.2,10.6,15.0]]]},
    finishing: {label:'finishing cattle', rows:[[600,[6.0,6.5,7.4,8.7,10.0,14.3]],[800,[7.3,7.9,9.1,10.7,12.3,17.4]],[1000,[8.7,9.4,10.8,12.6,14.5,20.6]]]},
    pregnant:  {label:'dry pregnant cows', flatAbove:true, rows:[[900,[6.7,7.2,8.3,9.7,null,null]],[1100,[6.0,6.5,7.4,8.7,null,null]]]},
    lactating: {label:'cows nursing calves', flatAbove:true, rows:[[900,[11.4,12.6,14.5,16.9,17.9,16.2]]]},
    bulls:     {label:'mature bulls', rows:[[1400,[8.0,8.6,9.9,11.7,13.4,19.0]],[1600,[8.7,9.4,10.8,12.6,14.5,20.6]]]}
  };
  // Dry pregnant cows have no published values above 70 °F: extend with the mature-bull pattern (70→80, 70→90).
  var BULL_RATIO = [13.4/11.7, 19.0/11.7];
  function waterRow(cls, lb){
    var t = W_TABLE[cls] || W_TABLE.lactating, rows = t.rows, flags = {};
    var row, last = rows[rows.length - 1];
    // NASEM Table 9-1 gives one figure for the heaviest cows (they are fatter and drink no more), so do not scale it up with weight.
    if(t.flatAbove && lb >= last[0]){
      row = last[1].slice();
      if(lb - last[0] > 1) flags.flat = true;
    } else if(rows.length === 1 || lb <= rows[0][0]){
      var r0 = rows[0]; row = r0[1].map(function(v){ return v == null ? null : v*lb/r0[0]; });
      if(Math.abs(lb - r0[0]) > 1) flags.scaled = true;
    } else if(lb >= rows[rows.length - 1][0]){
      var rl = rows[rows.length - 1]; row = rl[1].map(function(v){ return v*lb/rl[0]; });
      if(Math.abs(lb - rl[0]) > 1) flags.scaled = true;
    } else {
      for(var i = 0; i < rows.length - 1; i++){
        var a = rows[i], b = rows[i + 1];
        if(lb >= a[0] && lb <= b[0]){ var f = (lb - a[0])/(b[0] - a[0]); row = a[1].map(function(v, k){ return v + (b[1][k] - v)*f; }); break; }
      }
    }
    if(cls === 'pregnant'){ row[4] = row[3]*BULL_RATIO[0]; row[5] = row[3]*BULL_RATIO[1]; flags.pregHot = true; }
    if(cls === 'lactating'){ row[5] = Math.max(row[5], row[4]); flags.lactHot = true; }   // planning: never less water as it gets hotter
    return {row:row, flags:flags};
  }
  function water(cls, lb, tempF){
    var wr = waterRow(cls, lb), row = wr.row, t = Math.max(40, Math.min(90, tempF));
    var i = Math.min(4, Math.floor((t - 40)/10)), f = (t - W_TEMPS[i])/10;
    var gal = row[i] + (row[i + 1] - row[i])*f;
    var flags = wr.flags; flags.below40 = tempF < 40; flags.above90 = tempF > 90;
    flags.usedHot = t > 70;
    return {gal:gal, row:row, flags:flags};
  }

  /* Water quality, NASEM (2016) Nutrient Requirements of Beef Cattle, Ch. 9: Table 9-2 (total soluble salts), Table 9-4
     (nitrate, mg/L as NO3), text on sulfate (<500 mg/L for calves, <1,000 for adult cattle; 2,000-2,500 causes diarrhea at first;
     tolerated up to 2,500 for <90 d), Table 9-3 (hardness). level: 0 ok, 1 caution, 2 problem, 3 do not use. null = not tested. */
  var METALS = [['al','Aluminum',0.5],['b','Boron',5.0],['cd','Cadmium',0.005],['cr','Chromium',0.1],['co','Cobalt',1.0],
    ['cu','Copper',1.0,'Count the copper in mineral and feed too.'],['pb','Lead',0.015,'Find the source (old pipes, batteries, paint) and use other water.'],['mn','Manganese',0.05],['hg','Mercury',0.01],['ni','Nickel',0.25],
    ['se','Selenium',0.05,'Selenium in water adds to what the mineral supplies; check the mineral tag before adding more.'],['v','Vanadium',0.1],['zn','Zinc',5.0]];
  function waterQuality(o){
    var out = [];
    function v(x){ return x === '' || x == null || !isFinite(+x) ? null : +x; }
    var tds = v(o.tds), no3 = v(o.no3), so4 = v(o.so4), hard = v(o.hard);
    if(tds != null) out.push({item:'Total dissolved solids', val:tds,
      level:tds < 3000 ? 0 : tds < 5000 ? 1 : tds < 7000 ? 2 : 3,
      text:tds < 1000 ? 'Safe; should pose no health problems.' : tds < 3000 ? 'Generally safe, but may cause mild, temporary diarrhea in cattle not used to it.'
         : tds < 5000 ? 'Cattle may refuse it at first or get temporary diarrhea; performance may suffer because they drink less.'
         : tds < 7000 ? 'Avoid for pregnant or nursing cows; usable with reasonable safety for cattle where top performance is not needed.'
         : 'Do not use: health problems and poor production will result.'});
    if(no3 != null) out.push({item:'Nitrate (NO₃)', val:no3,
      level:no3 <= 44 ? 0 : no3 <= 132 ? 1 : no3 <= 220 ? 2 : 3,
      text:no3 <= 44 ? 'Safe for cattle.' : no3 <= 132 ? 'Generally safe if the feed is low in nitrate. Test hay too: feed and water nitrate add up.'
         : no3 <= 220 ? 'Could be harmful if cattle drink it for a long time. Test the feed for nitrate as well.'
         : no3 <= 660 ? 'Cattle at risk; deaths possible.' : 'Unsafe, deaths possible: do not use as a water source.'});
    if(so4 != null) out.push({item:'Sulfate (SO₄)', val:so4,
      level:so4 < 500 ? 0 : so4 < 1000 ? 1 : so4 < 2000 ? 2 : 3,
      text:so4 < 500 ? 'Fine for calves and adult cattle.' : so4 < 1000 ? 'Fine for adult cattle; above the 500 ppm suggested for calves. Can lower copper status of cows.'
         : so4 < 2000 ? 'Above the 1,000 ppm suggested for adult cattle: ask the lab which salt it is (sodium sulfate is the strongest laxative) and watch copper.'
         : 'High: diarrhea at first, risk of polio (polioencephalomalacia) and lower feed and water intake. Cattle tolerate up to about 2,500 ppm only for short periods.'});
    // Table 9-5: upper-limit guidelines (mg/L) for potentially toxic elements
    var as = v(o.as), fl = v(o.f);
    // Arsenic: 0.05 mg/L upper limit, NASEM (2016) Table 9-5. Natural arsenic is common in some Texas well water, so this one matters.
    if(as != null) out.push({item:'Arsenic', val:as, dec:3, level:as <= 0.05 ? 0 : as <= 0.1 ? 1 : 2,
      text:as <= 0.05 ? 'At or under the 0.05 ppm upper limit for cattle.' : 'Over the 0.05 ppm upper limit for cattle. Arsenic builds up over time: find another water source or blend with cleaner water, and talk to your veterinarian.'});
    if(fl != null) out.push({item:'Fluoride', val:fl, dec:1, level:fl <= 2 ? 0 : fl <= 4 ? 1 : 2,
      text:fl <= 2 ? 'At or under the 2 ppm upper limit for cattle.' : 'Over the 2 ppm upper limit. Years of high fluoride mottle and wear young cattle’s teeth (fluorosis); count fluoride in mineral and feed phosphate too.'});
    var ph = v(o.ph), h2s = v(o.h2s), coli = v(o.coli);
    if(ph != null) out.push({item:'pH', val:ph, dec:1, level:ph >= 6.5 && ph <= 8.5 ? 0 : (ph >= 5.5 && ph <= 9) ? 1 : 2,
      text:ph >= 6.5 && ph <= 8.5 ? 'Within 6.5–8.5, the range EPA sets for drinking water (there is no cattle limit).' : 'Outside 6.5–8.5. There is no set limit for cattle, but very acid or alkaline water corrodes pipes and can cut how much cattle drink; retest and look for the cause.'});
    if(h2s != null) out.push({item:'Hydrogen sulfide', val:h2s, dec:2, level:h2s < 0.1 ? 0 : 2,
      text:h2s < 0.1 ? 'Under 0.1 ppm.' : 'At 0.1 ppm or more cattle drink less. It is the most toxic form of sulfur in water; aerating or storing the water lets much of it escape.'});
    if(coli != null) out.push({item:'Total coliforms', val:coli, level:coli < 1 ? 0 : coli <= 8 ? 1 : 2,
      text:coli < 1 ? 'Satisfactory.' : coli <= 8 ? 'Unsatisfactory (1–8). Ask for a fecal coliform test to find the source.' : 'Unsafe (9 or more). Ask for a fecal coliform test, keep cattle out of the water source and clean or shock the well or tank.'});
    METALS.forEach(function(mm){ var x = v(o[mm[0]]); if(x == null) return;
      out.push({item:mm[1], val:x, dec:3, level:x <= mm[2] ? 0 : x <= 2*mm[2] ? 1 : 2,
        text:x <= mm[2] ? 'At or under the ' + mm[2] + ' ppm upper limit for cattle.' : 'Over the ' + mm[2] + ' ppm upper limit for cattle' + (mm[3] ? '. ' + mm[3] : '.')}); });
    if(hard != null) out.push({item:'Hardness', val:hard, level:0,
      text:(hard <= 60 ? 'Soft' : hard <= 120 ? 'Moderately hard' : hard <= 180 ? 'Hard' : 'Very hard') + ' water. Hardness itself is not a health problem for cattle; it matters for scale in pipes and waterers.'});
    return out;
  }

  /* Pearson square on a dry-matter basis: fraction of feed A so that a*x + b*(1-x) = target */
  function pearson(a, b, target){
    if(a === b) return null;
    var lo = Math.min(a, b), hi = Math.max(a, b);
    if(target < lo || target > hi) return null;
    var partsA = Math.abs(b - target), partsB = Math.abs(a - target), tot = partsA + partsB;
    return {fa:partsA/tot, fb:partsB/tot, partsA:partsA, partsB:partsB};
  }

  /* Feeds for the ration: category (what it is for) and state (how it is stored or fed, which sets a usual dry matter). */
  var R_CATS = {forage:'Forage', energy:'Energy feed', protein:'Protein feed'};
  var R_STATES = {dry:['Dry (hay, grain, cubes)', 90], silage:['Silage or haylage', 40], wet:['Wet byproduct', 35], fresh:['Fresh green grass', 25]};
  var R_MAX_EXTRA = 4;
  /* With more than two feeds: the cheapest pair, one on each side of the target, that reaches it (the Pearson square on each pair). */
  function bestMix(feeds, key, target){
    var best = null;
    for(var i = 0; i < feeds.length; i++) for(var j = i + 1; j < feeds.length; j++){
      var p = pearson(feeds[i][key], feeds[j][key], target); if(!p) continue;
      var cost = p.fa*feeds[i].dmCost + p.fb*feeds[j].dmCost;
      if(!best || cost < best.cost - 1e-12) best = {i:i, j:j, fa:p.fa, fb:p.fb, cost:cost};
    }
    return best;
  }

  /* Weight gain */
  function gain(o){
    var adg = (o.now - o.start)/o.days;
    var left = Math.max(0, o.sale - o.now);
    return {adg:adg, gap:adg - o.target, daysReal:adg > 0 ? left/adg : null, daysTarget:o.target > 0 ? left/o.target : null,
            pay:o.sale*(1 - o.shrink/100), shrinkLb:o.sale*o.shrink/100};
  }

  /* SPA reproduction measures (exposed-female basis) */
  function spa(o){
    return {pregExp:o.exposed > 0 ? o.preg/o.exposed*100 : null, pregTest:o.tested > 0 ? o.preg/o.tested*100 : null,
            wean:o.exposed > 0 ? o.weaned/o.exposed*100 : null, lbExp:o.exposed > 0 ? o.weaned/o.exposed*o.wwt : null,
            repl:o.exposed > 0 ? o.heifers/o.exposed*100 : null};
  }

  /* ================================================================ STATE */
  /* Shared "Market Prices & Factors" store (home page): a price typed there wins, otherwise the built-in
     default, which the weekly USDA job keeps current (tools/update_prices.py). */
  function mpGet(key, fallback){
    try{ var d = JSON.parse(localStorage.getItem('tamuDecisionAidsMarketPrices') || 'null'); if(d && isFinite(d[key]) && +d[key] > 0) return +d[key]; }catch(e){}
    return fallback;
  }
  var DEF = {
    tool:'water',
    w_class:'lactating', w_lb:1200, w_head:100, w_temp:95, w_tank:3000, w_tds:'', w_no3:'', w_so4:'', w_hard:'', w_as:'', w_f:'', w_ph:'', w_h2s:'', w_coli:'', w_al:'', w_b:'', w_cd:'', w_cr:'', w_co:'', w_cu:'', w_pb:'', w_mn:'', w_hg:'', w_ni:'', w_se:'', w_v:'', w_zn:'', 
    r_nut:'cp', r_target:10, r_aName:'Grass hay', r_aCat:'forage', r_aState:'dry', r_aCp:7, r_aTdn:52, r_aDm:90, r_aPrice:mpGet('mp_hayPrice', 210),
    r_bName:'Range cubes (22% CP)', r_bCat:'protein', r_bState:'dry', r_bCp:22, r_bTdn:78, r_bDm:90, r_bPrice:392, r_dmi:26, r_bw:1200, r_head:100, r_days:90, r_more:[],
    g_start:450, g_now:540, g_days:60, g_target:1.75, g_sale:750, g_shrink:3, g_head:100, g_price:mpGet('mp_stocker700Price', 332.75),
    h_exposed:100, h_heifers:18, h_tested:98, h_preg:90, h_weaned:84, h_wwt:540
  };
  var S = Object.assign({}, DEF);
  try{ var saved = JSON.parse(localStorage.getItem(STORE) || 'null'); if(saved && typeof saved === 'object') Object.keys(DEF).forEach(function(k){ if(saved[k] != null) S[k] = saved[k]; }); }catch(e){}
  function save(){ try{ localStorage.setItem(STORE, JSON.stringify(S)); }catch(e){} }

  /* ================================================================ RENDER */
  function pill(el, kind, text){ el.className = 'verdict-pill ' + kind; el.querySelector('span:last-child').textContent = text; }

  function renderWater(){
    var r = water(S.w_class, S.w_lb, S.w_temp), herd = r.gal*S.w_head;
    $('w_perHead').textContent = fmt(r.gal, 1);
    $('w_herd').textContent = fmt(herd);
    var days = S.w_tank > 0 && herd > 0 ? S.w_tank/herd : null;
    $('w_days').textContent = days == null ? '—' : days < 1 ? fmt(days*24) + ' hours' : fmt(days, 1) + ' days';
    var notes = [];
    if(r.flags.above90) notes.push('The published table stops at 90°F, so this is the 90°F figure — on hotter days cattle drink even more.');
    if(r.flags.below40) notes.push('Below 40°F the table’s coldest value is used.');
    if(r.flags.flat) notes.push('The table gives one figure for cows this heavy (heavier cows are fatter and do not drink more), so the tool does not scale it up with weight.');
    if(S.w_class === 'pregnant' && S.w_lb > 900) notes.push('NASEM lists less water for heavier dry cows because they are fatter and eat less.');
    if(r.flags.scaled) notes.push('Your weight is outside the published weights, so the figure is scaled in proportion to weight.');
    if(r.flags.pregHot && r.flags.usedHot) notes.push('The table has no values above 70°F for dry pregnant cows; above 70°F this tool follows the pattern published for mature bulls.');
    if(r.flags.lactHot && S.w_temp > 80) notes.push('For nursing cows the published 90°F value is lower than the 80°F one; for planning, the tool keeps the 80°F value.');
    $('w_note').textContent = 'About ' + fmt(r.gal, 1) + ' gallons per head a day for ' + W_TABLE[S.w_class].label + ' weighing ' + fmt(S.w_lb) + ' lb at ' + fmt(S.w_temp) + '°F. ' + notes.join(' ');
    $('w_table').innerHTML = '<thead><tr><th>Temperature</th>' + W_TEMPS.map(function(t){ return '<th class="num">' + t + '°F</th>'; }).join('') + '</tr></thead><tbody><tr><td>Gal/head/day</td>' +
      r.row.map(function(v, i){ var on = Math.abs(Math.max(40, Math.min(90, S.w_temp)) - W_TEMPS[i]) < 5; return '<td class="num' + (on ? ' hl' : '') + '">' + fmt(v, 1) + '</td>'; }).join('') + '</tr></tbody>';
    var q = waterQuality({tds:S.w_tds, no3:S.w_no3, so4:S.w_so4, hard:S.w_hard, as:S.w_as, f:S.w_f, ph:S.w_ph, h2s:S.w_h2s, coli:S.w_coli, al:S.w_al, b:S.w_b, cd:S.w_cd, cr:S.w_cr, co:S.w_co, cu:S.w_cu, pb:S.w_pb, mn:S.w_mn, hg:S.w_hg, ni:S.w_ni, se:S.w_se, v:S.w_v, zn:S.w_zn}), LV = ['ok','caution','problem','do not use'];
    $('w_quality').innerHTML = q.length ? '<table class="plan" aria-label="Water test results"><thead><tr><th>Water test</th><th class="num">ppm</th><th>What it means</th></tr></thead><tbody>' +
      q.map(function(x){ return '<tr><td>' + esc(x.item) + ' <span class="wq wq' + x.level + '">' + LV[x.level] + '</span></td><td class="num">' + fmt(x.val, x.dec || 0) + '</td><td>' + esc(x.text) + '</td></tr>'; }).join('') + '</tbody></table>' : '';
  }

  function rFeeds(){
    var L = [{name:S.r_aName || 'Feed 1', cat:S.r_aCat, state:S.r_aState, cp:S.r_aCp, tdn:S.r_aTdn, dm:S.r_aDm, price:S.r_aPrice},
             {name:S.r_bName || 'Feed 2', cat:S.r_bCat, state:S.r_bState, cp:S.r_bCp, tdn:S.r_bTdn, dm:S.r_bDm, price:S.r_bPrice}];
    (S.r_more || []).forEach(function(f, n){ L.push({name:f.name || 'Feed ' + (n + 3), cat:f.cat, state:f.state, cp:f.cp, tdn:f.tdn, dm:f.dm, price:f.price}); });
    L.forEach(function(f){ f.dmCost = f.dm > 0 ? f.price/2000/(f.dm/100) : 0; });   // dollars per pound of dry matter (US ton = 2,000 lb)
    return L;
  }

  function renderRation(){
    var cp = S.r_nut === 'cp', key = cp ? 'cp' : 'tdn', tgt = S.r_target, nutLbl = cp ? 'crude protein' : 'TDN';
    var feeds = rFeeds(), res = bestMix(feeds, key, tgt);
    var pillEl = $('r_pill');
    $('r_add').disabled = (S.r_more || []).length >= R_MAX_EXTRA;
    $('r_addNote').textContent = $('r_add').disabled ? ' Up to ' + (R_MAX_EXTRA + 2) + ' feeds.' : '';
    if(!res){
      var vals = feeds.map(function(f){ return f[key]; }), lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
      pill(pillEl, 'critical', lo === hi ? 'The feeds have the same ' + nutLbl + ' — pick feeds that differ.' : 'The target (' + fmt(tgt, 1) + '%) must be between the lowest and highest ' + nutLbl + ' of your feeds (' + fmt(lo, 1) + '% and ' + fmt(hi, 1) + '%).');
      $('r_out').hidden = true; return;
    }
    $('r_out').hidden = false;
    var A = feeds[res.i], B = feeds[res.j];
    var share = feeds.map(function(f, k){ return k === res.i ? res.fa : k === res.j ? res.fb : 0; });
    var dm = share.map(function(x){ return S.r_dmi*x; });
    var af = feeds.map(function(f, k){ return f.dm > 0 ? dm[k]/(f.dm/100) : 0; });
    var costHead = 0; feeds.forEach(function(f, k){ costHead += af[k]/2000*f.price; });
    var other = cp ? res.fa*A.tdn + res.fb*B.tdn : res.fa*A.cp + res.fb*B.cp;
    pill(pillEl, 'good', fmt(res.fa*100) + '% ' + A.name + ' + ' + fmt(res.fb*100) + '% ' + B.name + ' (dry matter)');
    $('r_bar').innerHTML = '<span class="mb-a" style="width:' + (res.fa*100).toFixed(1) + '%">' + (res.fa > 0.3 ? esc(A.name) : '') + '</span><span class="mb-b" style="width:' + (res.fb*100).toFixed(1) + '%">' + (res.fb > 0.3 ? esc(B.name) : '') + '</span>';
    $('r_table').innerHTML = '<thead><tr><th>Per head per day</th><th class="num">Dry matter</th><th class="num">As fed</th><th class="num">Share</th></tr></thead><tbody>' +
      feeds.map(function(f, k){
        var used = k === res.i || k === res.j;
        return '<tr' + (used ? '' : ' class="off"') + '><td>' + esc(f.name) + ' <span class="hint">' + esc(R_CATS[f.cat] || '') + ' · ' + esc((R_STATES[f.state] || ['', 0])[0]) + '</span></td><td class="num">' + (used ? fmt(dm[k], 1) + ' lb' : '—') + '</td><td class="num">' + (used ? fmt(af[k], 1) + ' lb' : '—') + '</td><td class="num">' + (used ? fmt(share[k]*100) + '%' : 'not needed') + '</td></tr>';
      }).join('') + '</tbody>' +
      '<tfoot><tr><td>Total</td><td class="num">' + fmt(S.r_dmi, 1) + ' lb</td><td class="num">' + fmt(af[res.i] + af[res.j], 1) + ' lb</td><td class="num">100%</td></tr></tfoot>';
    $('r_costHead').textContent = money(costHead, 2);
    $('r_costAll').textContent = money(costHead*S.r_head*S.r_days);
    $('r_tons').textContent = fmt(af[res.i]*S.r_head*S.r_days/2000, 1) + ' US tons ' + A.name + ' · ' + fmt(af[res.j]*S.r_head*S.r_days/2000, 1) + ' US tons ' + B.name;
    // supplement = the feed richer in energy; check rate against body weight (McCollum, B-6067)
    var supIsB = B.tdn >= A.tdn, supAf = supIsB ? af[res.j] : af[res.i], supName = supIsB ? B.name : A.name;
    var pctBw = S.r_bw > 0 ? supAf/S.r_bw*100 : 0;
    var notes = ['The mix works out to ' + fmt(other, 1) + '% ' + (cp ? 'TDN' : 'crude protein') + ' on a dry-matter basis.'];
    if(feeds.length > 2) notes.push('You entered ' + feeds.length + ' feeds; the cheapest two that reach the target are used, and the others are left out.');
    var supCp = supIsB ? B.cp : A.cp;
    if(supCp >= 15 && pctBw > 0.3) notes.push(supName + ' is ' + fmt(pctBw, 2) + '% of body weight a day. It is a protein feed (' + fmt(supCp) + '% crude protein), so it mainly helps cattle eat and digest low-quality forage; cattle eating less forage is a concern with low-protein energy feeds such as corn.');
    else if(pctBw >= 0.7) notes.push(supName + ' is ' + fmt(pctBw, 2) + '% of body weight a day. At 0.7–1% of body weight an energy feed deliberately replaces forage; step cattle up to it over several days.');
    else if(pctBw > 0.3) notes.push(supName + ' is ' + fmt(pctBw, 2) + '% of body weight a day. Above about 0.3% of body weight, energy feeds start to replace some of the forage cattle would eat, so hay use may drop.');
    else notes.push(supName + ' is ' + fmt(pctBw, 2) + '% of body weight a day — at under 0.3% it barely changes how much forage cattle eat.');
    if(cp && Math.min(A.cp, B.cp) < 7) notes.push('Forage under about 7% crude protein limits how much cattle eat; bringing the ration up in protein usually raises forage intake.');
    $('r_note').textContent = notes.join(' ');
  }

  /* Extra feeds (the + button): built here because there can be up to four more. */
  function moreHtml(){
    return (S.r_more || []).map(function(f, n){
      var id = 'r_x' + n + '_', sel = function(opts, cur){ return Object.keys(opts).map(function(k){ var lab = Array.isArray(opts[k]) ? opts[k][0] : opts[k]; return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + esc(lab) + '</option>'; }).join(''); };
      var catOpts = {forage:'Forage (hay, pasture, silage)', energy:'Energy feed (grain, byproducts)', protein:'Protein feed (cubes, meal)'};
      var numF = function(fld, lab, min, max, step, suf, pre){ return '<div class="field"><label for="' + id + fld + '">' + lab + '</label><div class="input-wrap ' + (pre ? 'has-prefix ' : '') + 'has-suffix">' + (pre ? '<span class="prefix">$</span>' : '') + '<input type="number" id="' + id + fld + '" data-x="' + n + '.' + fld + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + f[fld] + '"><span class="suffix">' + suf + '</span></div></div>'; };
      return '<fieldset><div class="feed-head"><legend>Feed ' + (n + 3) + '</legend><button type="button" class="rm-feed" data-rm="' + n + '" aria-label="Remove feed ' + (n + 3) + '">Remove</button></div><div class="field-grid">' +
        '<div class="field"><label for="' + id + 'cat">Category</label><select id="' + id + 'cat" data-x="' + n + '.cat">' + sel(catOpts, f.cat) + '</select></div>' +
        '<div class="field"><label for="' + id + 'state">State</label><select id="' + id + 'state" data-x="' + n + '.state">' + sel(R_STATES, f.state) + '</select></div>' +
        '<div class="field" style="grid-column:1/-1;"><label for="' + id + 'name">Name</label><input type="text" id="' + id + 'name" data-x="' + n + '.name" maxlength="40" value="' + esc(f.name) + '"></div>' +
        numF('cp', 'Crude Protein', 0, 60, 0.5, '% DM') + numF('tdn', 'TDN', 20, 100, 1, '% DM') + numF('dm', 'Dry Matter', 10, 100, 1, '%') + numF('price', 'Price per ton (2,000 lb)', 0, 3000, 5, '/ton', true) +
        '</div></fieldset>';
    }).join('');
  }
  function drawMore(){ $('r_extra').innerHTML = moreHtml(); }
  function initMore(){
    if(!Array.isArray(S.r_more)) S.r_more = [];
    S.r_more = S.r_more.slice(0, R_MAX_EXTRA).filter(function(f){ return f && typeof f === 'object'; }).map(function(f){
      var nn = function(v, lo, hi, d){ v = +v; return isFinite(v) && v >= lo && v <= hi ? v : d; };
      return {name:String(f.name || '').slice(0, 40), cat:R_CATS[f.cat] ? f.cat : 'forage', state:R_STATES[f.state] ? f.state : 'dry', cp:nn(f.cp, 0, 60, 10), tdn:nn(f.tdn, 20, 100, 60), dm:nn(f.dm, 10, 100, 90), price:nn(f.price, 0, 3000, 200)};
    });
    drawMore();
    $('r_add').addEventListener('click', function(){
      if(S.r_more.length >= R_MAX_EXTRA) return;
      S.r_more.push({name:'Feed ' + (S.r_more.length + 3), cat:'energy', state:'dry', cp:10, tdn:70, dm:90, price:250});
      save(); drawMore(); renderAll();
      var last = $('r_x' + (S.r_more.length - 1) + '_name'); if(last) last.focus();
    });
    var box = $('r_extra');
    box.addEventListener('click', function(e){
      var rm = e.target.closest ? e.target.closest('[data-rm]') : null; if(!rm) return;
      S.r_more.splice(+rm.getAttribute('data-rm'), 1); save(); drawMore(); renderAll(); $('r_add').focus();
    });
    function onEdit(e){
      var el = e.target, x = el.getAttribute && el.getAttribute('data-x'); if(!x) return;
      var p = x.split('.'), f = S.r_more[+p[0]]; if(!f) return;
      if(el.tagName === 'SELECT'){
        f[p[1]] = el.value;
        if(p[1] === 'state'){ f.dm = R_STATES[f.state][1]; drawMoreKeepFocus(el.id); }
      } else if(el.type === 'number'){ var v = num(el.value); if(v == null || v < +el.min || v > +el.max) return; f[p[1]] = v; }
      else f[p[1]] = el.value;
      save(); renderAll();
    }
    function drawMoreKeepFocus(id){ drawMore(); var e2 = $(id); if(e2) e2.focus(); }
    box.addEventListener('input', onEdit); box.addEventListener('change', function(e){ if(e.target.tagName === 'SELECT') onEdit(e); });
  }

  function renderGain(){
    var r = gain({start:S.g_start, now:S.g_now, days:S.g_days, target:S.g_target, sale:S.g_sale, shrink:S.g_shrink});
    $('g_adg').textContent = fmt(r.adg, 2);
    $('g_gap').textContent = 'lb/day · ' + (r.gap >= 0 ? fmt(r.gap, 2) + ' above' : fmt(-r.gap, 2) + ' below') + ' the ' + fmt(S.g_target, 2) + ' target';
    $('g_daysReal').textContent = S.g_now >= S.g_sale ? 'There' : r.daysReal == null ? '—' : fmt(r.daysReal);
    $('g_daysTarget').textContent = S.g_now >= S.g_sale ? 'already at the goal' : 'at this pace · ' + (r.daysTarget == null ? '—' : fmt(r.daysTarget)) + ' at target';
    $('g_pay').textContent = fmt(r.pay) + ' lb';
    $('g_payAll').textContent = fmt(r.pay*S.g_head) + ' lb for ' + fmt(S.g_head) + ' head';
    var val = S.g_price > 0 ? r.pay/100*S.g_price*S.g_head : null;
    $('g_value').textContent = val == null ? '—' : money(val);
    $('g_shrinkCost').textContent = S.g_price > 0 ? 'shrink costs ' + money(r.shrinkLb/100*S.g_price*S.g_head) : 'enter a price';
    pill($('g_pill'), r.adg <= 0 ? 'critical' : r.gap >= 0 ? 'good' : 'critical', r.adg <= 0 ? 'Cattle are not gaining' : r.gap >= 0 ? 'On or above target' : 'Behind target by ' + fmt(-r.gap, 2) + ' lb/day');
    var n = [];
    if(r.adg > 0 && S.g_now < S.g_sale && r.gap < 0) n.push('At ' + fmt(r.adg, 2) + ' lb/day the calves need ' + fmt(r.daysReal - r.daysTarget) + ' more days than planned to reach ' + fmt(S.g_sale) + ' lb.');
    n.push('Weigh the same way both times (same time of day, same fill) or shrink differences will hide the real gain.');
    $('g_note').textContent = n.join(' ');
  }

  function renderHerd(){
    var o = {exposed:S.h_exposed, heifers:S.h_heifers, tested:S.h_tested, preg:S.h_preg, weaned:S.h_weaned, wwt:S.h_wwt};
    var r = spa(o);
    $('h_pregExp').textContent = r.pregExp == null ? '—' : fmt(r.pregExp) + '%';
    $('h_pregTest').textContent = r.pregTest == null ? 'of those tested: —' : fmt(r.pregTest) + '% of those tested';
    $('h_weanPct').textContent = r.wean == null ? '—' : fmt(r.wean) + '%';
    $('h_lbExp').textContent = r.lbExp == null ? '—' : fmt(r.lbExp);
    $('h_lbAll').textContent = fmt(S.h_weaned*S.h_wwt) + ' lb weaned in all';
    $('h_repl').textContent = r.repl == null ? '—' : fmt(r.repl) + '%';
    var n = [];
    if(S.h_tested > S.h_exposed || S.h_preg > S.h_tested) n.push('Check the numbers: pregnant can’t exceed tested, and tested can’t exceed exposed.');
    if(r.pregExp != null && r.wean != null && r.pregExp - r.wean > 0) n.push(fmt(r.pregExp - r.wean) + ' calves per 100 exposed females were lost between pregnancy check and weaning (abortions, calving and calf deaths).');
    $('h_note').textContent = n.join(' ');
  }

  var RENDER = {water:renderWater, ration:renderRation, gain:renderGain, herd:renderHerd};
  function renderAll(){ Object.keys(RENDER).forEach(function(k){ try{ RENDER[k](); }catch(e){ if(window.console) console.error(e); } }); }

  /* ================================================================ WIRING */
  function showTool(t, push){
    if(!RENDER[t]) t = 'water';
    S.tool = t; save();
    document.querySelectorAll('.tool-tabs .seg-btn').forEach(function(b){ var on = b.getAttribute('data-tool') === t; b.classList.toggle('active', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    document.querySelectorAll('.tool-panel').forEach(function(p){ p.hidden = p.id !== 'tool-' + t; });
    if(push && history.replaceState) history.replaceState(null, '', '#' + t);
  }
  function initTheme(){
    var KEY = 'tamuDecisionAidsTheme', toggle = $('themeToggle');
    var stored = null; try{ stored = localStorage.getItem(KEY); }catch(e){}
    if(stored === 'light' || stored === 'dark') document.documentElement.setAttribute('data-theme', stored);
    function current(){ var a = document.documentElement.getAttribute('data-theme'); if(a === 'light' || a === 'dark') return a; return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light'; }
    function update(){ var dark = current() === 'dark'; toggle.textContent = dark ? '☀️' : '🌙'; var l = dark ? 'Switch to light mode' : 'Switch to dark mode'; toggle.setAttribute('aria-label', l); toggle.setAttribute('title', l); }
    update();
    toggle.addEventListener('click', function(){ var next = current() === 'dark' ? 'light' : 'dark'; document.documentElement.setAttribute('data-theme', next); try{ localStorage.setItem(KEY, next); }catch(e){} update(); });
  }
  function init(){
    initTheme();
    document.querySelectorAll('[data-k]').forEach(function(el){
      var k = el.getAttribute('data-k');
      el.value = S[k];
      var isNum = el.type === 'number';
      el.addEventListener(el.tagName === 'SELECT' || el.type === 'date' ? 'change' : 'input', function(){
        var optional = /^w_(tds|no3|so4|hard|as|f|ph|h2s|coli|al|b|cd|cr|co|cu|pb|mn|hg|ni|se|v|zn)$/.test(k);   // water-test fields may be left blank
        if(isNum && optional && el.value.trim() === '') S[k] = '';
        else if(isNum){ var v = num(el.value); if(v == null || v < +el.min || v > +el.max) return; S[k] = v; }
        else S[k] = el.value;
        var ms = /^r_([ab])State$/.exec(k); if(ms){ S['r_' + ms[1] + 'Dm'] = R_STATES[S[k]][1]; $('r_' + ms[1] + 'Dm').value = S['r_' + ms[1] + 'Dm']; }
        if(k === 'r_nut'){ S.r_target = S.r_nut === 'cp' ? 10 : 55; $('r_target').value = S.r_target; }
        save(); renderAll();
      });
      if(isNum) el.addEventListener('blur', function(){ el.value = S[k]; });
    });
    initMore();
    document.querySelectorAll('.tool-tabs .seg-btn').forEach(function(b){ b.addEventListener('click', function(){ showTool(b.getAttribute('data-tool'), true); }); });
    var h = (location.hash || '').replace('#', '');
    showTool(RENDER[h] ? h : S.tool, false);
    window.addEventListener('hashchange', function(){ var t = (location.hash || '').replace('#', ''); if(RENDER[t]) showTool(t, false); });
    renderAll();
  }
  window.HerdTools = {water:water, waterQuality:waterQuality, pearson:pearson, bestMix:bestMix, gain:gain, spa:spa, state:function(){ return S; }};
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
