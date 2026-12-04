/* New Technologies: Virtual Fence Collars (one-year view).
   The model follows the Beef_Cattle_Collars_Texas spreadsheet: cost per year uses the "average cost per year"
   line (collars, fees, towers spread over their useful life, replacement collars and maintenance), savings are labor, trips and
   fence, and the result is savings plus the extra income (heavier calves, better grazing, fewer deaths) minus cost.
   Nothing here looks ahead more than one year. */
/* Calf price: the shared "Market Prices & Factors" store (steer calf, $/cwt) when the visitor typed one there,
   otherwise the built-in default, which the weekly USDA job keeps current (tools/update_prices.py). */
function mpGet(key,fallback){try{var d=JSON.parse(localStorage.getItem("tamuDecisionAidsMarketPrices")||"null");if(d&&isFinite(d[key])&&+d[key]>0)return+d[key]}catch(e){}return fallback}
var DEFAULTS={cows:300,bulls:0,acres:5000,weaned:88,price:mpGet("mp_steerPrice",401.22),labor:15,
  collarPrice:0,fee:79,towerPrice:4500,towers:null,collarLife:7,towerLife:7,
  replN:2,replPrice:10,upkeep:1,
  hours:240,trips:104,tripMiles:25,mileCost:0.7,buildMiles:15,fenceCost:15600,fenceLife:25,maintMiles:8,maintCost:500,
  gain:30,utilNow:75,utilNew:85,margin:300,
  calfWt:500,cowLossNow:2,cowLossNew:2,cowValue:mpGet("mp_bredCowPrice",3334.76),calfLossNow:4,calfLossNew:4};
var ACRES_PER_TOWER=1500;

function calc(v){
  var collars=Math.ceil(v.cows+v.bulls-1e-9);   // one per cow and bull; spares are the replacement collars below
  var calves=Math.round(v.cows*v.weaned/100);
  var towersAuto=Math.ceil(v.acres/ACRES_PER_TOWER-1e-9);
  var towers=v.towers==null?towersAuto:v.towers;
  var cost={};
  cost.collars=v.collarLife>0?collars*v.collarPrice/v.collarLife:0;
  cost.fees=collars*v.fee;
  cost.towers=v.towerLife>0?towers*v.towerPrice/v.towerLife:0;
  cost.repl=v.collarLife>0?v.replN*v.replPrice/v.collarLife:0;
  cost.upkeep=collars*v.upkeep;
  cost.total=cost.collars+cost.fees+cost.towers+cost.repl+cost.upkeep;
  var cash1=collars*v.collarPrice+towers*v.towerPrice+collars*v.fee;
  var sav={};
  sav.labor=v.hours*v.labor;
  sav.trips=v.trips*v.tripMiles*v.mileCost;
  sav.maint=v.maintMiles*v.maintCost;
  sav.build=v.fenceLife>0?v.buildMiles*v.fenceCost/v.fenceLife:0;
  sav.total=sav.labor+sav.trips+sav.maint+sav.build;
  var unit=calves*v.price/100;                 // $ for each extra pound on every calf
  var wean=v.gain*unit;
  var extraCows=v.utilNow>0?v.cows*(v.utilNew/v.utilNow-1):0;   // same forage, used better, carries more cows
  var pasture=extraCows*v.margin;
  // Death loss: cows and calves that no longer die. A cow is worth the bred-cow price; a calf is worth its weight times the calf price.
  var cowsSaved=v.cows*(v.cowLossNow-v.cowLossNew)/100, calvesSaved=v.cows*(v.calfLossNow-v.calfLossNew)/100;
  var mort=cowsSaved*v.cowValue+calvesSaved*v.calfWt*v.price/100;
  var benefit=sav.total+wean+pasture+mort;
  var net=benefit-cost.total;
  var pays=net>=0;
  return {collars:collars,calves:calves,towers:towers,towersAuto:towersAuto,cost:cost,cash1:cash1,cash2:collars*v.fee,sav:sav,wean:wean,extraCows:extraCows,pasture:pasture,cowsSaved:cowsSaved,calvesSaved:calvesSaved,mort:mort,
    benefit:benefit,net:net,roi:cost.total>0?benefit/cost.total:0,perCow:v.cows>0?net/v.cows:0,pays:pays,
    beFee:collars>0?v.fee+net/collars:0,
    beWeight:pays?0:(unit>0?v.gain-net/unit:0)};
}
if(typeof module!=="undefined")module.exports={calc:calc,DEFAULTS:DEFAULTS};

// Shared by both pages: the numbers live in this browser and travel from "Your numbers" to "Your results".
var STORE="back40Collars4";
function loadState(){
  var v=JSON.parse(JSON.stringify(DEFAULTS));
  try{var sv=JSON.parse(localStorage.getItem(STORE)||"null");if(sv&&typeof sv==="object"){
    Object.keys(DEFAULTS).forEach(function(k){var x=sv[k];
      if(k==="towers"){if(x===null||(typeof x==="number"&&isFinite(x)&&x>=0))v.towers=x==null?null:x}
      else if(typeof x==="number"&&isFinite(x)&&x>=0)v[k]=x})}}catch(e){}
  return v;
}
function saveState(v){try{localStorage.setItem(STORE,JSON.stringify(v))}catch(e){}}
function clearState(){try{localStorage.removeItem(STORE)}catch(e){}}
function fmt(x,d){d=d==null?0:d;var s=Math.abs(x).toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d});return(x<-0.0000001&&parseFloat(s.replace(/,/g,""))!==0?"\u2212":"")+"$"+s}
function sgn(x,d){return(x>0.005?"+":"")+fmt(x,d)}
function cl(x){return x>0.005?"pos":(x<-0.005?"neg":"")}
function lb(x){return x.toLocaleString("en-US",{maximumFractionDigits:1})}
function $(i){return document.getElementById(i)}

(function(){if(typeof document==="undefined")return;
var KEY='tamuDecisionAidsTheme',t=document.getElementById('themeToggle');if(!t)return;var s=null;try{s=localStorage.getItem(KEY)}catch(e){}
if(s==='light'||s==='dark')document.documentElement.setAttribute('data-theme',s);
function cur(){var a=document.documentElement.getAttribute('data-theme');if(a==='light'||a==='dark')return a;return(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light'}
function paint(){var d=cur()==='dark';t.textContent=d?'☀️':'🌙';t.setAttribute('aria-label',d?'Switch to light mode':'Switch to dark mode');t.title=t.getAttribute('aria-label')}
t.addEventListener('click',function(){var n=cur()==='dark'?'light':'dark';document.documentElement.setAttribute('data-theme',n);try{localStorage.setItem(KEY,n)}catch(e){}paint()});paint()})();
