/* New Technologies page: the switch between the two tools, and the "Any New Technology" form.
   The math lives in anytech.js; fmt, sgn, cl and $ come from collars.js. */
(function(){
if(typeof document==="undefined")return;
var STORE_AT="back40AnyTech1";

/* ---- switch between Virtual Fence Collars and Any New Technology ---- */
var sw={collars:$("sw-collars"),any:$("sw-any")};
var TITLES={collars:"Virtual Fence Collars | Back40",any:"Any New Technology: Partial Budget | Back40"};
function showTool(t,focus){
  ["collars","any"].forEach(function(k){var on=k===t;sw[k].setAttribute("aria-selected",on);sw[k].tabIndex=on?0:-1;
    var els=document.querySelectorAll("[data-only='"+k+"']");for(var i=0;i<els.length;i++)els[i].hidden=!on});
  document.title=TITLES[t];
  if(focus)sw[t].focus();
  try{window.dispatchEvent(new Event("resize"))}catch(e){}
}
function fromHash(){return /^#any/.test(location.hash)?"any":"collars"}
sw.collars.addEventListener("click",function(){history.replaceState(null,"","#collars");showTool("collars")});
sw.any.addEventListener("click",function(){history.replaceState(null,"","#any-technology");showTool("any")});
[sw.collars,sw.any].forEach(function(b){b.addEventListener("keydown",function(e){
  if(["ArrowRight","ArrowLeft","Home","End"].indexOf(e.key)<0)return;e.preventDefault();
  var t=(e.key==="ArrowLeft"||e.key==="Home")?"collars":"any";history.replaceState(null,"","#"+(t==="any"?"any-technology":"collars"));showTool(t,true)})});
window.addEventListener("hashchange",function(){showTool(fromHash())});
showTool(fromHash());

/* ---- Any New Technology ---- */
function load(){var s=atBlank();try{var v=JSON.parse(localStorage.getItem(STORE_AT)||"null");if(v&&typeof v==="object"){
  ["name","what","src"].forEach(function(k){if(typeof v[k]==="string")s[k]=v[k].slice(0,600)});
  ["price","install","life","fee","maint","other"].forEach(function(k){if(isFinite(v[k])&&v[k]>=0)s[k]=+v[k]});
  Object.keys(AT_ROWS).forEach(function(b){if(Array.isArray(v[b]))s[b].forEach(function(r,i){var x=v[b][i];if(!x)return;
    ["now","fut","x","p"].forEach(function(f){if(isFinite(x[f])&&x[f]>=0)r[f]=+x[f]});
    ["d","u"].forEach(function(f){if(typeof x[f]==="string")r[f]=x[f].slice(0,120)})})})}}catch(e){}return s}
function save(){try{localStorage.setItem(STORE_AT,JSON.stringify(s))}catch(e){}}
var s=load();
function esc(t){return String(t).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}

/* Step 1 */
$("at-s1").innerHTML=
 '<div class="f"><label for="at-name">New Technology Name</label><input id="at-name" class="at-txt" data-s="name" autocomplete="off" placeholder="A drone, a water sensor, a camera, software..."></div>'+
 '<div class="f"><label for="at-what">Description</label><textarea id="at-what" class="at-txt" data-s="what" rows="2" placeholder="What it does for you, in your own words"></textarea></div>'+
 '<div class="f"><label for="at-src">Budget Source</label><input id="at-src" class="at-txt" data-s="src" autocomplete="off" placeholder="A written quote, the vendor, your own records"></div>';

/* Step 2 */
var S2=[["What you pay once"],["price","Price (total amount)","$"],["install","Installation, setup and training","$"],["life","Useful Life","years"],
 ["What you pay every year"],["fee","Subscription, data plan or yearly fee","$/yr"],["maint","Maintenance: batteries, repairs, service visits","$/yr"],["other","Other yearly costs (energy, insurance, extra labor)","$/yr"]];
var h='<div class="vt" style="--n:1">';
S2.forEach(function(r){
  if(r.length===1){h+='<div class="vr"><div class="vl at-sub"><span class="nm">'+r[0]+'</span></div><div class="vc"></div></div>';return}
  h+='<div class="vr"><div class="vl"><span class="nm">'+r[1]+'</span></div><div class="vc"><div class="row"><input id="at-'+r[0]+'" data-s="'+r[0]+'" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="'+r[1]+'"><span class="u">'+r[2]+'</span></div></div></div>'});
$("at-s2").innerHTML=h+'</div><div class="at-line"><span>What it costs you each year</span><b id="at-cost"></b></div>';

/* Step 3: column layout of each block, like the workbook */
var B=[
 {grp:"A.  Cost reductions"},
 {k:"labor",t:"Labor",c:[["now","Current Labor Hours (per week)"],["fut","Future Labor Hours (per week)"],null,["p","Cost of one hour ($)"]],o:"Saved per year"},
 {k:"miles",t:"Miles",c:[["now","Current Trips (per week)"],["fut","Future Trips (per week)"],["x","Miles per trip saved"],["p","Cost per mile ($)"]],o:"Saved per year"},
 {k:"inputs",t:"Inputs and other costs",c:[["now","Current amount per year"],["fut","Future amount per year"],["u","Unit (gal, ton, $...)"],["p","Price per unit ($)"]],o:"Saved per year"},
 {tot:"costRed",l:"Total cost reductions"},
 {grp:"B.  Added Income"},
 {k:"sold",t:"Increase Production",c:[["now","Current sales"],["fut","Future sales"],["u","Unit (lb, bu, head...)"],["p","Price per unit ($)"]],o:"Gained per year"},
 {k:"losses",t:"Cost Reductions",c:[["now","Current losses per year"],["fut","Future losses per year"],["u","Unit (head, bales...)"],["p","Value of each one ($)"]],o:"Gained per year"},
 {tot:"added",l:"Total added income"},
 {tot:"benefit",l:"What it saves or earns you each year",big:1}];
h="";
B.forEach(function(b){
  if(b.grp){h+='<h3 class="at-grp">'+b.grp+'</h3>';return}
  if(b.tot){h+='<div class="at-line'+(b.big?" big":"")+'"><span>'+b.l+'</span><b id="at-'+b.tot+'"></b></div>';return}
  h+='<div class="at-sub2">'+b.t+'</div><div class="at-t" role="group" aria-label="'+b.t+'"><div class="at-h" aria-hidden="true"><span>Description</span>'+
     b.c.map(function(c){return'<span>'+(c?c[1]:"")+'</span>'}).join("")+'<span>'+b.o+'</span></div>';
  for(var i=0;i<AT_ROWS[b.k];i++){
    h+='<div class="at-r"><div class="at-c at-d" data-col="Description"><input class="at-txt" data-b="'+b.k+'" data-i="'+i+'" data-f="d" autocomplete="off" aria-label="'+b.t+' row '+(i+1)+': description"></div>';
    b.c.forEach(function(c){
      if(!c){h+='<div class="at-c at-e"></div>';return}
      var txt=c[0]==="u";
      h+='<div class="at-c" data-col="'+c[1]+'"><input '+(txt?'class="at-txt" ':'inputmode="decimal" placeholder="0" ')+'data-b="'+b.k+'" data-i="'+i+'" data-f="'+c[0]+'" autocomplete="off" aria-label="'+b.t+' row '+(i+1)+': '+c[1]+'"></div>'});
    h+='<div class="at-c at-o" data-col="'+b.o+'"><span id="at-o-'+b.k+i+'"></span></div></div>'}
  h+='</div>'});
$("at-s3").innerHTML=h;

function num(t){var n=parseFloat(String(t).replace(/[,$]/g,""));return isFinite(n)&&n>=0?n:0}
function show(v){return v?String(v):""}
function sync(){
  var els=document.querySelectorAll("#at-form [data-s],#at-form [data-b]");
  for(var i=0;i<els.length;i++){var e=els[i];if(document.activeElement===e)continue;
    if(e.dataset.s){var k=e.dataset.s;e.value=e.classList.contains("at-txt")?s[k]:show(s[k])}
    else{var r=s[e.dataset.b][+e.dataset.i],f=e.dataset.f;e.value=(f==="d"||f==="u")?r[f]:show(r[f])}}
}
function stat(l,v,cls,sub){return'<div class="stat"><div class="l">'+l+'</div><div class="v '+(cls||"")+'">'+v+'</div>'+(sub?'<div class="s">'+sub+'</div>':"")+'</div>'}
function render(){
  var r=atCalc(s);
  $("at-cost").textContent=fmt(r.cost);
  Object.keys(r.rows).forEach(function(k){r.rows[k].forEach(function(x,i){var e=$("at-o-"+k+i);e.textContent=x?sgn(x):"–";e.className=cl(x)})});
  ["costRed","added","benefit"].forEach(function(k){$("at-"+k).textContent=fmt(r[k])});
  /* rows left empty are left out of the printout */
  Object.keys(AT_ROWS).forEach(function(k){s[k].forEach(function(x,i){var row=$("at-o-"+k+i).closest(".at-r");
    row.classList.toggle("at-empty",!x.d&&!x.u&&!atN(x.now)&&!atN(x.fut)&&!atN(x.x)&&!atN(x.p))});
    var t=$("at-o-"+k+"0").closest(".at-t"),none=!t.querySelector(".at-r:not(.at-empty)");
    t.classList.toggle("at-blk-empty",none);t.previousElementSibling.classList.toggle("at-blk-empty",none)});
  var yrs=r.payback==null?"–":(r.payback<1?Math.max(1,Math.round(r.payback*12))+" months":r.payback.toFixed(1)+" years");
  $("at-out").innerHTML=
    '<div class="at-stats">'+
    stat("Added profit per year",fmt(r.benefit),r.benefit>0?"pos":"","Cost reductions "+fmt(r.costRed)+" + added income "+fmt(r.added))+
    stat("Added cost per year",fmt(r.cost),"","One-time cost spread over its useful life, plus yearly costs")+
    stat("Net Return per year",sgn(r.net),cl(r.net))+
    stat("Is it worth it?",r.answer||"–",r.answer==="YES"?"pos":(r.answer?"neg":""))+
    stat("Payback Period",yrs,"","One-time cost ÷ what is left each year after yearly costs")+
    stat("ROI (net return ÷ cost)",r.roi==null?"–":Math.round(r.roi*100)+"%",r.roi==null?"":cl(r.roi))+
    '</div>'+
    (r.empty?'<p class="note">Fill in steps 2 and 3 to see your answer.</p>':'')+
    (r.warnings.length?'<ul class="at-warn">'+r.warnings.map(function(w){return"<li>"+esc(w)+"</li>"}).join("")+'</ul>':'');
}
document.addEventListener("input",function(e){var t=e.target;if(!t.closest||!t.closest("#at-form"))return;
  var txt=t.classList.contains("at-txt");
  if(t.dataset.s){s[t.dataset.s]=txt?t.value.slice(0,600):num(t.value)}
  else if(t.dataset.b){var f=t.dataset.f;s[t.dataset.b][+t.dataset.i][f]=txt?t.value.slice(0,120):num(t.value)}
  else return;
  save();render()});
$("at-example").addEventListener("click",function(){s=atExample();save();sync();render()});
$("at-clear").addEventListener("click",function(){s=atBlank();try{localStorage.removeItem(STORE_AT)}catch(e){}sync();render()});
$("at-form").addEventListener("submit",function(e){e.preventDefault()});
$("at-print").addEventListener("click",function(){
  var d=new Date();$("at-pdate").textContent="Printed "+d.toLocaleDateString("en-US",{year:"numeric",month:"long",day:"numeric"})+" from back40agtools.com/new-technologies";
  var old=document.title;document.title="Back40 Partial Budget"+(s.name?" - "+s.name.replace(/[\\/:*?"<>|]/g,"").slice(0,60):"");
  window.addEventListener("afterprint",function f(){document.title=old;window.removeEventListener("afterprint",f)});
  setTimeout(function(){window.print()},50)});
sync();render();
})();
