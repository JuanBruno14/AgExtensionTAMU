// Virtual Fence Collars vs. the Beef_Cattle_Collars_Texas workbook (one-year view).
//   node tools/test_collars.js
// With the savings left empty, as in the workbook, the model must give the workbook's own results.
const path = require('path');
const { calc, DEFAULTS, VENDORS, vendorById } = require(path.join(__dirname, '..', 'new-technologies', 'collars.js'));
let fails = 0;
function check(name, got, want, tol) {
  const ok = typeof want === 'number' ? Math.abs(got - want) <= (tol || 0.005) : got === want;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : ' — got ' + got + ', want ' + want));
  if (!ok) fails++;
}

// Beef_Cattle_Collars_Texas.xlsx as finished with Pancho (Dec 2026), Halter with towers at $400/cwt:
// C9 = 264, C21 = 27,774.29, C22 = 42,885, C58 = 34,685.71, C59 = 115.62, C63 = 189.11.
const WB = Object.assign({}, DEFAULTS, { price: 400 }); // the workbook's $400/cwt; the page default now follows the USDA steer price
let r = calc(WB);
check('calves sold (C9)', r.calves, 264);
check('collars needed (C15)', r.collars, 315);
check('towers (C17)', r.towers, 4);
check('subscription (H16)', r.cost.fees, 24885);
check('towers per year over 7 years (H17)', r.cost.towers, 4 * 4500 / 7, 1e-6);
check('replacement collars (H19)', r.cost.repl, 2 * 10 / 7, 1e-6);
check('upkeep (H20)', r.cost.upkeep, 315);
check('average cost per year (C21)', r.cost.total, 27774.285714285714, 1e-6);
check('cash in year 1 (C22)', r.cash1, 42885);
check('labor saved (G26)', r.sav.labor, 3600);
check('trips saved (G28)', r.sav.trips, 1820);
check('fence upkeep saved (G31)', r.sav.maint, 4000);
check('operating savings (C34)', r.sav.labor + r.sav.trips + r.sav.maint, 9420);
check('fence not built (H37)', r.sav.build, 9360);
check('extra weaning income (C47)', r.wean, 31680);
check('extra cows (C53)', r.extraCows, 40, 1e-9);
check('better grazing (C55)', r.pasture, 12000, 1e-6);
check('net per year (C58)', r.net, 34685.71428571429, 1e-6);
check('per cow (C59)', r.perCow, 115.61904761904763, 1e-6);
check('answer (C60)', r.pays, true);
check('extra weaning weight to break even (C62)', r.beWeight, 0);
check('highest fee that breaks even (C63)', r.beFee, 189.1133786848073, 1e-6);

// Cost only (no savings and no extra income): what each extra pound or each dollar of fee has to make up.
const empty = Object.assign({}, WB, { hours: 0, trips: 0, buildMiles: 0, maintMiles: 0, gain: 0, utilNew: WB.utilNow });
r = calc(empty);
check('cost only: net per year', r.net, -27774.285714285714, 1e-6);
check('cost only: answer', r.pays, false);
check('cost only: weight to break even', r.beWeight, 27774.285714285714 / (264 * 400 / 100), 1e-6);
check('cost only: highest fee', r.beFee, 79 - 27774.285714285714 / 315, 1e-6);
r = calc(Object.assign({}, empty, { gain: 27774.285714285714 / (264 * 400 / 100) }));
check('extra weaning weight at break-even brings the net to zero', r.net, 0, 1e-6);

// Other vendors: collar bought up front and spread over 7 years; towers only when the vendor needs them.
const nof = vendorById('nofence');
r = calc(Object.assign({}, empty, { vendor: 'nofence', collarPrice: nof.collarPrice, fee: nof.fee, towerPrice: 0, towers: null }));
check('Nofence: no towers', r.towers, 0);
check('Nofence: yearly cost', r.cost.total, 315 * 319 / 7 + 315 * 40 + 2 * 10 / 7 + 315, 1e-6);
check('Nofence: cash in year 1 (fee included in collar price)', r.cash1, 315 * 319);
const sat = vendorById('halter-sat');
r = calc(Object.assign({}, empty, { vendor: 'halter-sat', fee: sat.fee, towerPrice: 0, towers: null }));
check('Halter satellite: yearly cost', r.cost.total, 315 * 96 + 2 * 10 / 7 + 315, 1e-6);
check('Halter satellite: cash in year 1', r.cash1, 315 * 96);

// Inputs that cannot divide by zero.
r = calc(Object.assign({}, WB, { cows: 0, bulls: 0, acres: 0, price: 0, collarLife: 0, towerLife: 0, fenceLife: 0 }));
check('zero herd does not break the numbers', Number.isFinite(r.net) && Number.isFinite(r.perCow) && Number.isFinite(r.beWeight), true);
check('every vendor is listed once', new Set(VENDORS.map(v => v.id)).size, VENDORS.length);

console.log(fails ? '\n' + fails + ' failure(s)' : '\nAll checks passed');
process.exit(fails ? 1 : 0);
