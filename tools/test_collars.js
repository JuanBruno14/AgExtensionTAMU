// Virtual Fence Collars vs. the Beef_Cattle_Collars_Texas workbook (one-year view).
//   node tools/test_collars.js
// With the savings left empty, as in the workbook, the model must give the workbook's own results.
const path = require('path');
const { calc, DEFAULTS } = require(path.join(__dirname, '..', 'new-technologies', 'collars.js'));
let fails = 0;
function check(name, got, want, tol) {
  const ok = typeof want === 'number' ? Math.abs(got - want) <= (tol || 0.005) : got === want;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : ' — got ' + got + ', want ' + want));
  if (!ok) fails++;
}

// Beef_Cattle_Collars_Texas.xlsx as finished with Pancho (Dec 2026), Halter with towers at $400/cwt:
// The workbook carries 5% spare collars (315); the page does not (Pancho, Dec 2026), so every figure that depends
// on the collar count is the workbook's with 300 collars: cost 26,574.29, net 35,885.71.
// Unchanged from the workbook: C9 = 264, C17 = 4 towers, G26 = 3,600, C47 = 31,680, C55 = 12,000.
const WB = Object.assign({}, DEFAULTS, { price: 400 }); // the workbook's $400/cwt; the page default now follows the USDA steer price
let r = calc(WB);
check('calves sold (C9)', r.calves, 264);
check('collars needed (C15)', r.collars, 300);
check('towers (C17)', r.towers, 4);
check('subscription (H16)', r.cost.fees, 23700);
check('towers per year over 7 years (H17)', r.cost.towers, 4 * 4500 / 7, 1e-6);
check('replacement collars (H19)', r.cost.repl, 2 * 10 / 7, 1e-6);
check('upkeep (H20)', r.cost.upkeep, 300);
check('average cost per year (C21)', r.cost.total, 26574.285714285714, 1e-6);
check('cash in year 1 (C22)', r.cash1, 18000 + 23700);
check('cash each later year (C23)', r.cash2, 23700);
check('labor saved (G26)', r.sav.labor, 3600);
check('trips saved (G28 = C27 x C28 x F28)', r.sav.trips, 104 * 25 * 0.7);
check('fence upkeep saved (G31)', r.sav.maint, 4000);
check('operating savings (C34)', r.sav.labor + r.sav.trips + r.sav.maint, 9420);
check('fence not built (H37)', r.sav.build, 9360);
check('extra weaning income (C47)', r.wean, 31680);
check('extra cows (C53)', r.extraCows, 40, 1e-9);
check('better grazing (C55)', r.pasture, 12000, 1e-6);
check('net per year (C58)', r.net, 35885.71428571429, 1e-6);
check('per cow (C59)', r.perCow, 119.61904761904763, 1e-6);
check('answer (C60)', r.pays, true);
check('extra weaning weight to break even (C62)', r.beWeight, 0);
check('highest fee that breaks even (C63)', r.beFee, 79 + 35885.71428571429 / 300, 1e-6);

// Cost only (no savings and no extra income): what each extra pound or each dollar of fee has to make up.
const empty = Object.assign({}, WB, { hours: 0, trips: 0, buildMiles: 0, maintMiles: 0, gain: 0, utilNew: WB.utilNow });
r = calc(empty);
check('cost only: net per year', r.net, -26574.285714285714, 1e-6);
check('cost only: answer', r.pays, false);
check('cost only: weight to break even', r.beWeight, 26574.285714285714 / (264 * 400 / 100), 1e-6);
check('cost only: highest fee', r.beFee, 79 - 26574.285714285714 / 300, 1e-6);
r = calc(Object.assign({}, empty, { gain: 26574.285714285714 / (264 * 400 / 100) }));
check('extra weaning weight at break-even brings the net to zero', r.net, 0, 1e-6);

// Death loss: same calculation as the universal workbook. Equal today and with collars = no effect.
check('no change in death loss adds nothing', calc(WB).mort, 0);
var M = Object.assign({}, WB, {cowLossNew:1.5, calfLossNew:3, cowValue:1800});
check('cows saved', calc(M).cowsSaved, 1.5, 1e-9);
check('calves saved', calc(M).calvesSaved, 3, 1e-9);
check('death loss value = 1.5 x 1,800 + 3 x 500 lb x $4.00', calc(M).mort, 2700 + 6000, 1e-9);
check('net includes death loss', calc(M).net, 35885.71428571429 + 8700, 1e-6);
// ROI = total yearly benefits / total yearly cost.
check('ROI', calc(WB).roi, 62460 / 26574.285714285714, 1e-9);

// Towers follow the acres (about 1 per 1,500) unless typed; typing 0 means no towers.
r = calc(Object.assign({}, empty, { acres: 3000 }));
check('towers for 3,000 acres', r.towers, 2);
r = calc(Object.assign({}, empty, { towers: 0 }));
check('no towers when the producer types 0', r.cost.towers, 0);

// Inputs that cannot divide by zero.
r = calc(Object.assign({}, WB, { cows: 0, bulls: 0, acres: 0, price: 0, collarLife: 0, towerLife: 0, fenceLife: 0 }));
check('zero herd does not break the numbers', Number.isFinite(r.net) && Number.isFinite(r.perCow) && Number.isFinite(r.beWeight), true);

console.log(fails ? '\n' + fails + ' failure(s)' : '\nAll checks passed');
process.exit(fails ? 1 : 0);
