/* New Technologies: Virtual Fence Collars. One page, two tabs, like Retail Beef Sales:
   tab 1 holds the numbers, tab 2 the results. The summary bar keeps showing the live result while editing. */
(function(){
var v=loadState();
// key: [label, unit, assumption?, hint]
var F={
 cows:["Cows","head"],bulls:["Bulls","head"],acres:["Acres","acres"],weaned:["Calves weaned","% of cows"],
 price:["Calf price","$/cwt",0,"Starts at the USDA Texas feeder steer calf price (Data Sources); edit it for your own calves."],
 labor:["Cost of labor","$/hour",1,"Texas ranch hand, $15.67/hour (US Dept. of Labor, 2026). Payroll costs are not added."],
 collarPrice:["Price","$/collar"],collarLife:["Useful life","years",1],
 towers:["Number","towers",1,"Auto: about 1 per 1,500 acres. Type a number to change it."],towerPrice:["Price","$/tower"],towerLife:["Useful life","years",1],
 fee:["Yearly fee","$/collar per year"],
 upkeep:["Maintenance","$/collar per year",1],
 replN:["Collars replaced","collars/year",1],replPrice:["Cost per replacement collar","$/collar",1],
 hours:["Labor hours","hours/year",1,"About 5 hours a week. University of Arizona Extension used only 80."],
 trips:["Truck or ATV trips (field trips)","trips/year",1],tripMiles:["Miles per trip","miles/trip",1],mileCost:["Cost per mile","$/mile",1,"Truck or ATV, fuel and wear."],
 buildMiles:["Miles of cross-fence you will NOT build","miles",1,"Count only fence you would really build."],
 fenceCost:["Cost to build fence","$/mile",1,"5-strand barbed wire in Texas, about $2.95 a foot."],
 fenceLife:["Useful life","years",1],
 maintMiles:["Miles of fence you stop maintaining","miles",1],
 maintCost:["Yearly fence maintenance","$/mile per year",1,"What you spend each year to keep a mile of fence up."],
 gain:["Extra weaning weight per calf","lb/calf",1],
 utilNow:["Pasture utilization","%",1,"The part of the grass the herd actually eats today."],
 utilNew:["Future pasture utilization","%",1,"The part it would eat with collars. Leave it equal to today's if you do not expect a change."],
 margin:["Net margin per extra cow","$/cow per year",1,"What one more cow earns you after her own costs."]
};
// Each section is a list of lines; each line is one item with its own fields (cost and useful life side by side).
var G={"g-ranch":[[null,["cows","bulls","acres","weaned","price","labor"]]],
 "g-tech":[["Collars",["collarPrice","collarLife"]],["Towers",["towers","towerPrice","towerLife"]],["Yearly fee",["fee"]],["Collar maintenance",["upkeep"]],["Replacement collars (optional)",["replN","replPrice"]]],
 "g-sav":[["Labor",["hours"]],["Truck or ATV trips",["trips","tripMiles","mileCost"]]],
 "g-fence":[["Fence you will not build",["buildMiles","fenceCost","fenceLife"]],["Fence you stop maintaining",["maintMiles","maintCost"]]],
 "g-extra":[["Extra weaning weight",["gain"]],["Better grazing",["utilNow","utilNew","margin"]]]};
function build(){
  Object.keys(G).forEach(function(g){var h="";G[g].forEach(function(it){
    var fs="";it[1].forEach(function(k){var f=F[k];
      fs+='<div class="f"><label for="i-'+k+'">'+f[0]+(f[2]?'<span class="a">Assumption</span>':'')+'</label><div class="row"><input id="i-'+k+'" data-k="'+k+'" inputmode="decimal" autocomplete="off"><span class="u">'+f[1]+'</span></div>'+(f[3]?'<div class="hint">'+f[3]+'</div>':'')+'</div>'});
    h+=it[0]?'<div class="item"><h3>'+it[0]+'</h3><div class="fgrid">'+fs+'</div></div>':'<div class="fgrid">'+fs+'</div>'});
    $(g).innerHTML=h});
}
function sync(){
  var r=calc(v);
  Object.keys(F).forEach(function(k){var e=$("i-"+k);if(!e||document.activeElement===e)return;
    e.value=k==="towers"?(v.towers==null?r.towersAuto:v.towers):v[k]});
}
function num(s){var n=parseFloat(String(s).replace(/,/g,""));return isFinite(n)&&n>=0?n:0}
document.addEventListener("input",function(e){var t=e.target;
  if(t.dataset.k){var k=t.dataset.k;if(k==="towers"&&String(t.value).trim()==="")v.towers=null;else v[k]=num(t.value);saveState(v);sync();render()}});
$("reset").onclick=function(){v=JSON.parse(JSON.stringify(DEFAULTS));clearState();sync();render()};

function render(){
var r=calc(v),c=r.cost,s=r.sav;
var N=function(x){return x.toLocaleString("en-US")};
$("summary").innerHTML=N(v.cows)+" cows"+(v.bulls?", "+N(v.bulls)+" bulls":"")+" &middot; "+N(v.acres)+" acres &middot; calves at "+fmt(v.price)+"/cwt";
function pct(x){return(x<-0.0005?"\u2212":"")+Math.abs(Math.round(x*100)).toLocaleString("en-US")+"%"}
$("sbTxt").textContent="Net per year \u00b7 "+sgn(r.net);$("sbSub").textContent=sgn(r.perCow,2)+" per cow \u00b7 ROI "+pct(r.roi);

function stat(l,val,sub,cls){return'<div class="stat"><div class="l">'+l+'</div><div class="v '+(cls||"")+'">'+val+'</div><div class="s">'+sub+'</div></div>'}
$("opts").innerHTML=
 '<div class="opt"><header><div><h3>What it costs</h3><p>Per year</p></div><span class="tag">Cost</span></header>'+
  stat("Yearly cost",fmt(c.total),"Collars, fees, towers, replacements and maintenance")+
  stat("Cash out in year 1",fmt(r.cash1),"Collars, towers and the first yearly fee")+
  '<div class="mini"><span>Collars <b>'+N(r.collars)+'</b></span><span>Towers <b>'+r.towers+'</b></span><span>Later years <b>'+fmt(r.cash2)+'</b></span></div></div>'+
 '<div class="opt"><header><div><h3>Yearly benefits</h3><p>Per year</p></div><span class="tag">Benefits</span></header>'+
  stat("Labor, trips and fence savings",fmt(s.total),"Your own work and miles you stop driving or fixing","pos")+
  stat("Extra income",fmt(r.wean+r.pasture),"Heavier calves and better grazing",r.wean+r.pasture>0?"pos":"")+
  '<div class="mini"><span>Calves sold <b>'+N(r.calves)+'</b></span><span>Net per year <b class="'+cl(r.net)+'">'+sgn(r.net)+'</b></span></div></div>';

var mx=Math.max(r.benefit,c.total)||1;
function bar(l,val,cls){return'<div class="bl"><span>'+l+'</span><div><i class="'+cls+'" style="width:'+(val/mx*100).toFixed(1)+'%"></i></div><span>'+fmt(val)+'</span></div>'}
$("bars").innerHTML='<div class="bar"><b>One year</b>'+bar("Benefits",r.benefit,"rev")+bar("Cost",c.total,"cost")+'</div>';

function row(l,a,b,k){return"<tr"+(k?' class="'+k+'"':"")+"><td>"+l+"</td><td>"+a+"</td><td>"+b+"</td></tr>"}
function pc(x){return v.cows>0?fmt(x/v.cows,2):"\u2013"}
var t="<thead><tr><th>Item</th><th>Per year</th><th>Per cow</th></tr></thead><tbody>";
t+=row("Collars ("+v.collarLife+"-year useful life)",fmt(c.collars),pc(c.collars));
t+=row("Yearly fees",fmt(c.fees),pc(c.fees));
t+=row("Towers ("+v.towerLife+"-year useful life)",fmt(c.towers),pc(c.towers));
t+=row("Replacement collars",fmt(c.repl),pc(c.repl));
t+=row("Collar maintenance",fmt(c.upkeep),pc(c.upkeep));
t+=row("Total cost",fmt(c.total),pc(c.total),"base");
t+=row("Labor saved",fmt(s.labor),pc(s.labor));
t+=row("Trips saved",fmt(s.trips),pc(s.trips));
t+=row("Fence you stop maintaining",fmt(s.maint),pc(s.maint));
t+=row("Fence you do not build ("+v.fenceLife+"-year useful life)",fmt(s.build),pc(s.build));
t+=row("Extra weaning income",fmt(r.wean),pc(r.wean));
t+=row("Better grazing ("+N(Math.round(r.extraCows*10)/10)+" more cows)",fmt(r.pasture),pc(r.pasture));
t+=row("Total yearly benefits",fmt(r.benefit),pc(r.benefit),"base");
t+=row("Net per year",'<span class="'+cl(r.net)+'">'+sgn(r.net)+'</span>','<span class="'+cl(r.net)+'">'+sgn(r.perCow,2)+'</span>',"tot");
t+=row("Return on investment (ROI)",'<span class="'+cl(r.net)+'">'+pct(r.roi)+'</span>',"\u2013","tot");
$("lines").innerHTML=t+"</tbody>";


}
try{if("IntersectionObserver"in window){var vOut=false,fIn=false;function bar2(){$("sumbar").classList.toggle("on",vOut&&!fIn)}
  new IntersectionObserver(function(e){vOut=!e[0].isIntersecting;bar2()}).observe($("opts"));
  new IntersectionObserver(function(e){fIn=e[0].isIntersecting;bar2()}).observe(document.querySelector("footer"))}}catch(e){}

(function(){var t1=$("tab1"),t2=$("tab2"),p1=$("p1"),p2=$("p2");
function show(n,focus){var one=n===1;t1.setAttribute("aria-selected",one);t2.setAttribute("aria-selected",!one);t1.tabIndex=one?0:-1;t2.tabIndex=one?-1:0;p1.hidden=!one;p2.hidden=one;try{window.dispatchEvent(new Event("resize"))}catch(e){}if(focus)(one?t1:t2).focus();var bar=document.querySelector(".vf .tabs");try{var r=bar.getBoundingClientRect();if(r.top<0||r.top>window.innerHeight*0.5)bar.scrollIntoView({block:"start"})}catch(e){}}
t1.addEventListener("click",function(){show(1)});t2.addEventListener("click",function(){show(2)});
[t1,t2].forEach(function(b){b.addEventListener("keydown",function(e){if(e.key==="ArrowRight"||e.key==="ArrowLeft"||e.key==="Home"||e.key==="End"){e.preventDefault();show((e.key==="ArrowLeft"||e.key==="Home")?1:2,true)}})});
$("toRes").addEventListener("click",function(){show(2)});$("toNums").addEventListener("click",function(){show(1)});
$("toNums2").addEventListener("click",function(){show(1)});
})();
build();sync();render();
})();
