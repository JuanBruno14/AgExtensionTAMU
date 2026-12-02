// Replacement Heifer against B1a Natural Service Replacement Heifer Budget (finished with Pancho, Dec 2026),
// run with the workbook's own 2018 inputs.
const fs = require('fs'), path = require('path');
const lines = fs.readFileSync(path.join(__dirname, '..', 'replacement-heifer', 'index.html'), 'utf8').split('\n');
const from = n => lines.findIndex(l => l.includes(n));
const a = from('function daysBetween'), b = from('function addDays');
const c = from('function calcBullSheet'), d = from('var RH_DEFAULTS');
const { calc } = new Function(lines.slice(a, b + 1).join('\n') + lines.slice(c, d).join('\n') + ';return {calc}')();
let fails = 0;
function check(name, got, want, tol) {
  const ok = Math.abs(got - want) <= (tol || 0.0005);
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : ' — got ' + got + ', want ' + want));
  if (!ok) fails++;
}
const D = s => new Date(s + 'T00:00:00');
const r = calc({ head: 100, startDate: D('2018-10-15'), weanWeight: 500, purchasePrice: 170, precullDate: D('2019-02-25'), precullPct: 2,
  precullWeight: 650, precullPrice: 165, breedDate: D('2019-05-07'), seasonDays: 60, daysToDelivery: 45, pregPct: 88, bredPrice: 1500,
  openDate: D('2019-08-10'), openWeight: 900, openPrice: 140, preconDays: 45, preconRate: 1.1, winterDays: 90, winterRate: 1,
  springDays: 176, springRate: 0.6, otherGrazeDays: 0, otherGrazeRate: 0, processHealth: 20, pregTest: 5, prebreedHealth: 12, otherDirect: 0,
  indirectPerDay: 0.5, interestRate: 5, freight: 0, heifersPerBull: 25, bullsRequired: 4, bullFeed: 700, bullOther: 0, bullVet: 75,
  bullCost: 4000, bullLife: 4, bullDeathLoss: 2, bullSalvageWt: 1800, bullSalvagePrice: 80 });
check('days per head marketed (J26)', r.C29, 310.514, 0.001);
check('bull breeding cost per exposed heifer (G21)', r.bull.G21, 59.8);
check('indirect cost per head (D51)', r.D50, 152.152, 0.001);
check('financing per head (D53)', r.D52, 57.962, 0.001);
check('total unit cost (D55)', r.D54, 1402.014, 0.001);
check('net cost of a bred heifer (D58)', r.D57, 1429.021, 0.001);
check('net margin per bred heifer (D65)', r.D64, 70.979, 0.001);
check('net margin per head, all heifers (D67)', r.D66, 61.212, 0.001);
check('return on investment (F69)', r.O53, 0.0887, 0.0001);
console.log(fails ? '\n' + fails + ' failure(s)' : '\nAll checks passed');
process.exit(fails ? 1 : 0);
