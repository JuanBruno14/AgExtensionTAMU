/* New Technologies: Any New Technology (partial budget, one year).
   Same math as Evaluate_New_Technology.xlsx (sheet "My technology"):
   cost per year  = (price + installation) / useful life + yearly fee + maintenance + other yearly costs
   cost reductions = labor (hours/week x 52 x $/hour) + miles (trips/week x 52 x miles x $/mile) + inputs (amount x price)
   added income    = more sold (future - current) x price + fewer losses (current - future) x value
   net = benefit - cost;  payback = one-time cost / (benefit - yearly costs);  ROI = (benefit - cost) / cost. */
var AT_ROWS={labor:2,miles:2,inputs:3,sold:2,losses:2};
function atBlank(){
  var s={name:"",what:"",src:"",price:0,install:0,life:0,fee:0,maint:0,other:0};
  Object.keys(AT_ROWS).forEach(function(k){s[k]=[];for(var i=0;i<AT_ROWS[k];i++)s[k].push({d:"",now:0,fut:0,x:0,p:0,u:""})});
  return s;
}
/* The "Example" sheet of the workbook: water sensors on 4 remote tanks (made-up numbers). */
function atExample(){
  var s=atBlank();
  s.name="Water tank sensors";s.what="Sends a text to my phone when one of the 4 remote tanks gets low, so I do not drive out every day to check them.";s.src="Example numbers, made up to show how the tool works";
  s.price=2400;s.install=400;s.life=5;s.fee=480;s.maint=100;
  s.labor[0]={d:"Checking water tanks",now:4,fut:1.5,x:0,p:15,u:""};
  s.miles[0]={d:"Drive to the remote tanks",now:3,fut:1,x:20,p:0.7,u:""};
  s.losses[0]={d:"Cattle lost when a tank runs dry",now:1,fut:0,x:0,p:1500,u:"head"};
  return s;
}
function atN(x){x=+x;return isFinite(x)?x:0}
function atCalc(s){
  var once=atN(s.price)+atN(s.install),life=atN(s.life),yearly=atN(s.fee)+atN(s.maint)+atN(s.other);
  var cost=(life>0?once/life:once)+yearly;
  var r={once:once,yearly:yearly,cost:cost,rows:{}};
  r.rows.labor=s.labor.map(function(x){return(atN(x.now)-atN(x.fut))*52*atN(x.p)});
  r.rows.miles=s.miles.map(function(x){return(atN(x.now)-atN(x.fut))*52*atN(x.x)*atN(x.p)});
  r.rows.inputs=s.inputs.map(function(x){return(atN(x.now)-atN(x.fut))*atN(x.p)});
  r.rows.sold=s.sold.map(function(x){return(atN(x.fut)-atN(x.now))*atN(x.p)});
  r.rows.losses=s.losses.map(function(x){return(atN(x.now)-atN(x.fut))*atN(x.p)});
  function sum(a){return a.reduce(function(t,x){return t+x},0)}
  r.costRed=sum(r.rows.labor)+sum(r.rows.miles)+sum(r.rows.inputs);
  r.added=sum(r.rows.sold)+sum(r.rows.losses);
  r.benefit=r.costRed+r.added;
  r.net=r.benefit-cost;
  r.empty=r.benefit===0&&cost===0;
  r.answer=r.empty?"":(r.net>=0?"YES":"NOT YET");
  var left=r.benefit-yearly;
  r.payback=(once===0||left<=0)?null:once/left;
  r.roi=cost===0?null:(r.benefit-cost)/cost;
  /* the same checks as the red line under the workbook's answer */
  var w=[];
  function miss(k,cols){return s[k].some(function(x){return atN(x.now)!==atN(x.fut)&&cols.some(function(c){return atN(x[c])===0})})}
  if(once>0&&life===0)w.push("Step 2: type the useful life.");
  if(miss("labor",["p"]))w.push("Labor: type the cost of one hour.");
  if(miss("miles",["x","p"]))w.push("Miles: type the miles per trip and the cost per mile.");
  if(miss("inputs",["p"]))w.push("Inputs: type the price per unit.");
  if(miss("sold",["p"]))w.push("Increase production: type the price per unit.");
  if(miss("losses",["p"]))w.push("Losses: type the value of each one.");
  var all=[].concat(r.rows.labor,r.rows.miles,r.rows.inputs,r.rows.sold,r.rows.losses);
  if(all.some(function(x){return x<0}))w.push("A row is negative: check that it is right.");
  r.warnings=w;
  return r;
}
if(typeof module!=="undefined")module.exports={atCalc:atCalc,atBlank:atBlank,atExample:atExample,AT_ROWS:AT_ROWS};
