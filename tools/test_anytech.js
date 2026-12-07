// Any New Technology: the page math must match Evaluate_New_Technology.xlsx ("Example" sheet).
const {atCalc,atBlank,atExample}=require('../new-technologies/anytech.js');
let fails=0;
function check(name,got,want,tol){tol=tol==null?1e-9:tol;const ok=(want===null)?got===null:Math.abs(got-want)<=tol;console.log((ok?'PASS ':'FAIL ')+name+(ok?'':' got '+got+' want '+want));if(!ok)fails++}
const r=atCalc(atExample());
check('cost per year',r.cost,1140);
check('cost reductions',r.costRed,3406);
check('added income',r.added,1500);
check('benefit',r.benefit,4906);
check('net return',r.net,3766);
check('payback (years)',r.payback,2800/(4906-580));
check('ROI',r.roi,(4906-1140)/1140);
check('answer YES',r.answer==='YES'?1:0,1);
const b=atCalc(atBlank());
check('blank: no answer',b.answer===''?1:0,1);
check('blank: no ROI',b.roi,null);
check('blank: no warnings',b.warnings.length,0);
const w=atBlank();w.price=1000;w.labor[0]={d:'',now:5,fut:2,x:0,p:0,u:''};w.losses[0]={d:'',now:0,fut:3,x:0,p:100,u:''};
const wr=atCalc(w);
check('warn useful life',wr.warnings.some(x=>/useful life/.test(x))?1:0,1);
check('warn cost of hour',wr.warnings.some(x=>/cost of one hour/.test(x))?1:0,1);
check('warn negative row',wr.warnings.some(x=>/negative/.test(x))?1:0,1);
check('no life: full price in one year',wr.cost,1000);
const s=atBlank();s.sold[0]={d:'Weaned',now:10000,fut:10400,x:0,p:4,u:'lb'};
check('more sold uses future - current',atCalc(s).added,1600);
console.log(fails?fails+' failure(s)':'All checks passed');process.exit(fails?1:0);
