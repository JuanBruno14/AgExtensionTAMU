// Retail Beef Sales against Direct_Beef_Sell_Live_vs_Direct.xlsx (finished with Pancho, Dec 2026).
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'retail-beef-sales', 'retail.js'), 'utf8');
const { calc, DEFAULTS, CUTS } = new Function(src.slice(0, src.indexOf('if(typeof module')) + ';return {calc,DEFAULTS,CUTS}')();
let fails = 0;
function check(name, got, want, tol) {
  const ok = Math.abs(got - want) <= (tol || 0.005);
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : ' — got ' + got + ', want ' + want));
  if (!ok) fails++;
}
const cuts = CUTS.map(c => ({ name: c[0], share: c[1], price: c[2] }));
const r = calc(DEFAULTS, cuts, []);
check('hot carcass (Budget B15)', r.hot, 906.25);
check('marketable beef (B16)', r.mk, 616.25);
check('value per head (Inputs B9)', r.value, 3059.5);
check('quarter: revenue (B17)', r.q.rev, 4078.125);
check('quarter: operating costs (B24)', r.q.op, 170.3125);
check('quarter: interest on all costs, labor included (B28)', r.q.interest, 18.84, 0.005);
check('quarter: net profit (B30)', r.q.net, 829.47, 0.005);
check('quarter: incremental ROI (B31)', r.q.roi, 0.2553, 0.0005);
check('quarter: break-even price (B32)', r.q.be, 3.58, 0.005);
check('quarter: price for the target ROI (B33)', r.q.target, 3.94, 0.005);
check('quarter: value per pound for the customer (B35)', r.q.custValue, 8.97, 0.005);
check('cut: average price (Inputs B28)', r.c.avg, 8.69, 0.005);
check('cut: revenue (B40)', r.c.rev, 5355.36, 0.005);
check('cut: operating costs (B56)', r.c.op, 2233.74, 0.005);
check('cut: interest, freezer excluded (B60)', r.c.interest, 92.02, 0.005);
check('cut: net profit (B62)', r.c.net, -29.90, 0.005);
check('cut: break-even average price (B64)', r.c.be, 8.74, 0.005);
check('cut: average price for the target ROI (B65)', r.c.target, 9.61, 0.005);
check('tenderloin: price that alone covers the target (G68)', r.c.rows[0].only, 76.12, 0.005);
check('best option is by the quarter', r.best === 'quarter' ? 1 : 0, 1);
console.log(fails ? '\n' + fails + ' failure(s)' : '\nAll checks passed');
process.exit(fails ? 1 : 0);
