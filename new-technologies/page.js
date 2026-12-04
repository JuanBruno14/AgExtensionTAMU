/* New Technologies: Virtual Fence Collars. One page, two tabs, like Retail Beef Sales:
   tab 1 holds the numbers, tab 2 the results. The summary bar keeps showing the live result while editing. */
(function(){
var v=loadState();
// key: [label, unit, assumption?, hint]
var F={
 cows:["Cows","head"],bulls:["Bulls","head"],acres:["Acres","acres"],weaned:["Calves weaned","% of cows"],
 price:["Calf price","$/cwt",0,"Starts at the USDA Texas feeder steer calf price (Data Sources); edit it for your own calves."],
 labor:["Cost of labor","$/hour",1,"Texas ranch hand, $15.67/hour (US Dept. of Labor, 2026). Payroll costs are not added."],
 collarPrice:["Collar price","$/collar"],collarLife:["Collar useful life","years",1],
 towers:["Towers","towers",1],towerPrice:["Tower price","$/tower"],towerLife:["Tower useful life","years",1],
 fee:["Yearly fee","$/collar/yr"],
 upkeep:["Collar maintenance","$/collar/yr",1],
 replN:["Replacement collars","collars/yr",1],replPrice:["Replacement collar price","$/collar",1],
 hours:["Labor hours","hours/yr",1],
 trips:["Truck or ATV trips","trips/yr",1],tripMiles:["Miles per trip","miles",1],mileCost:["Cost per mile","$/mile",1],
 buildMiles:["Miles of cross-fence you will not build","miles",1],
 fenceCost:["Cost to build fence","$/mile",1],
 fenceLife:["Fence useful life","years",1],
 calfWt:["Calf weight","lb"],
 cowLossNow:["Cow death loss today","% of cows/yr",1],cowLossNew:["Cow death loss with collars","% of cows/yr",1],
 cowValue:["Value of a cow","$/head",1],
 calfLossNow:["Calf death loss today","% of calves/yr",1],calfLossNew:["Calf death loss with collars","% of calves/yr",1],
 maintMiles:["Miles of fence you stop maintaining","miles",1],
 maintCost:["Yearly fence maintenance","$/mile/yr",1],
 gain:["Extra weaning weight per calf","lb/calf",1],
 utilNow:["Pasture utilization","%",1],
 utilNew:["Future pasture utilization","%",1],
 margin:["Net margin per extra cow","$/cow/yr",1]
};
// Same layout as the workbook: one line per item, with Quantity, Price and Useful life in fixed columns.
// A cell is an input key, "@collars" / "@collarLife" (shown, not typed) or null (empty).
var G={
 "g-ranch":{cols:["Value"],rows:[["Cows",["cows"]],["Bulls",["bulls"]],["Acres",["acres"]],["Calves weaned",["weaned"]],["Calf weight",["calfWt"]],["Calf price",["price"],F.price[3]]]},
 "g-tech":{cols:["Quantity","Price","Useful life"],rows:[
  ["Collars",["@collars","collarPrice","collarLife"],"One for each cow and bull."],
  ["Towers",["towers","towerPrice","towerLife"],"Quantity starts at about 1 tower per 1,500 acres. Type a number to change it."],
  ["Yearly fee",["@collars","fee",null]],
  ["Collar maintenance",["@collars","upkeep",null]],
  ["Replacement collars (optional)",["replN","replPrice","@collarLife"]]]},
 "g-sav":{cols:["Quantity","Price"],rows:[
  ["Labor hours",["hours","labor"],"About 5 hours a week. Price is the Texas ranch hand, $15.67/hour (US Dept. of Labor, 2026); payroll costs are not added."],
  ["Truck or ATV trips (field trips)",["trips",null]],
  ["Miles per trip, cost per mile",["tripMiles","mileCost"],"Truck or ATV, fuel and wear."]]},
 "g-fence":{cols:["Quantity","Price","Useful life"],rows:[
  ["Fence you will not build",["buildMiles","fenceCost","fenceLife"],"Count only fence you would really build. About $2.95 a foot for 5-strand barbed wire in Texas."],
  ["Fence you stop maintaining",["maintMiles","maintCost",null],"Price is what you spend each year to keep a mile of fence up."]]},
 "g-mort":{cols:["Today","With collars","Value"],rows:[
  ["Cow death loss",["cowLossNow","cowLossNew","cowValue"],"Leave both equal if you do not expect a change. Value of a cow starts at the bred-cow price on Data Sources."],
  ["Calf death loss",["calfLossNow","calfLossNew",null],"Calves lost from birth to weaning, as a share of your cows. A calf is valued at its weight times the calf price."]]},
 "g-extra":{cols:["Value"],rows:[
  ["Extra weaning weight",["gain"]],
  ["Pasture utilization",["utilNow"],"The part of the grass the herd actually eats today."],
  ["Future pasture utilization",["utilNew"],"The part it would eat with collars. Leave it equal to today's if you do not expect a change."],
  ["Net margin per extra cow",["margin"],"What one more cow earns you after her own costs."]]}};
function build(){
  Object.keys(G).forEach(function(g){var S=G[g],n=S.cols.length,W=n>1?3:1;
    var h='<div class="vt" style="--n:'+W+'" role="group" aria-label="'+$(g).getAttribute("data-t")+'"><div class="vh" aria-hidden="true"><span>Item</span>'+S.cols.map(function(c){return'<span>'+c+'</span>'}).join("")+new Array(W-n+1).join("<span></span>")+'</div>';
    S.rows.forEach(function(rw){
      var asm=rw[1].some(function(k){return k&&k.charAt(0)!=="@"&&F[k][2]});
      h+='<div class="vr"><div class="vl"><span class="nm">'+rw[0]+(asm?'<span class="a">Assumption</span>':'')+'</span>'+(rw[2]?'<span class="hint">'+rw[2]+'</span>':'')+'</div>';
      rw[1].forEach(function(k,i){
        if(!k){h+='<div class="vc" data-col="'+S.cols[i]+'"></div>';return}
        if(k.charAt(0)==="@"){h+='<div class="vc" data-col="'+S.cols[i]+'"><span class="auto" data-a="'+k.slice(1)+'"></span></div>';return}
        var f=F[k];
        h+='<div class="vc" data-col="'+S.cols[i]+'"><div class="row"><input id="i-'+k+'" data-k="'+k+'" aria-label="'+rw[0]+' &ndash; '+(n>1?S.cols[i]:f[0])+'" inputmode="decimal" autocomplete="off"><span class="u">'+f[1]+'</span></div></div>'});
      h+=new Array(W-rw[1].length+1).join('<div class="vc"></div>')+'</div>'});
    $(g).innerHTML=h+'</div>'});
}
function sync(){
  var r=calc(v);
  Object.keys(F).forEach(function(k){var e=$("i-"+k);if(!e||document.activeElement===e)return;
    e.value=k==="towers"?(v.towers==null?r.towersAuto:v.towers):v[k]});
  var au=document.querySelectorAll(".auto");for(var i=0;i<au.length;i++)au[i].textContent=au[i].dataset.a==="collars"?r.collars.toLocaleString("en-US")+" collars":v.collarLife+" years";
}
function num(s){var n=parseFloat(String(s).replace(/,/g,""));return isFinite(n)&&n>=0?n:0}
document.addEventListener("input",function(e){var t=e.target;
  if(t.dataset.k){var k=t.dataset.k;if(k==="towers"&&String(t.value).trim()==="")v.towers=null;else v[k]=num(t.value);saveState(v);sync();render()}});
$("reset").onclick=function(){v=JSON.parse(JSON.stringify(DEFAULTS));clearState();sync();render()};

function render(){
var r=calc(v),c=r.cost,s=r.sav;
var N=function(x){return x.toLocaleString("en-US")};
$("summary").innerHTML=N(v.cows)+" cows"+(v.bulls?", "+N(v.bulls)+" bulls":"")+" &middot; "+N(v.acres)+" acres &middot; calves at "+fmt(v.price)+"/cwt";
$("sbTxt").textContent="Net per year \u00b7 "+sgn(r.net);$("sbSub").textContent=sgn(r.perCow,2)+" per cow";

function stat(l,val,sub,cls){return'<div class="stat"><div class="l">'+l+'</div><div class="v '+(cls||"")+'">'+val+'</div><div class="s">'+sub+'</div></div>'}
$("opts").innerHTML=
 '<div class="opt"><header><div><h3>What it costs</h3><p>Per year</p></div><span class="tag">Cost</span></header>'+
  stat("Yearly cost",fmt(c.total),"Collars, fees, towers, replacements and maintenance")+
  stat("Cash out in year 1",fmt(r.cash1),"Collars, towers and the first yearly fee")+
  '<div class="mini"><span>Collars <b>'+N(r.collars)+'</b></span><span>Towers <b>'+r.towers+'</b></span><span>Later years <b>'+fmt(r.cash2)+'</b></span></div></div>'+
 '<div class="opt"><header><div><h3>Yearly benefits</h3><p>Per year</p></div><span class="tag">Benefits</span></header>'+
  stat("Labor, trips and fence savings",fmt(s.total),"Your own work and miles you stop driving or fixing","pos")+
  stat("Extra income",fmt(r.wean+r.pasture+r.mort),"Heavier calves, better grazing and fewer deaths",r.wean+r.pasture+r.mort>0?"pos":"")+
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
t+=row("Fewer deaths ("+N(Math.round(r.cowsSaved*10)/10)+" cows, "+N(Math.round(r.calvesSaved*10)/10)+" calves saved)",fmt(r.mort),pc(r.mort));
t+=row("Better grazing ("+N(Math.round(r.extraCows*10)/10)+" more cows)",fmt(r.pasture),pc(r.pasture));
t+=row("Total yearly benefits",fmt(r.benefit),pc(r.benefit),"base");
t+=row("Net per year",'<span class="'+cl(r.net)+'">'+sgn(r.net)+'</span>','<span class="'+cl(r.net)+'">'+sgn(r.perCow,2)+'</span>',"tot");
t+=row("Return on investment (ROI)",'<span class="'+cl(r.net)+'">'+(r.roi>0?r.roi.toFixed(2):"\u2013")+'</span>',"","tot");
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
