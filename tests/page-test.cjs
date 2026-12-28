const fs=require('fs');
// Runs the page's own code against awkward data, with a stub in place of the browser.
// Usage: node tests/page-test.cjs   (from the project folder). Every line should start with "ok".
const path=require('path');
const tpl=fs.readFileSync(path.join(__dirname,'..','skills','find','shortlist-template.html'),'utf8');
const src=tpl.slice(tpl.lastIndexOf('<script>',tpl.indexOf('/*DATA-START*/'))+8,tpl.lastIndexOf('</script>'));
const code=src.slice(src.indexOf('/*DATA-END*/'));
function run(name, PROFILE, LISTINGS){
  const els={}; const mk=(id)=>els[id]||(els[id]={id,dataset:{},classList:{add(){},remove(){}},style:{},innerHTML:'',textContent:'',hidden:false,setAttribute(){},removeAttribute(){},addEventListener(){},focus(){}});
  const document={documentElement:{dataset:{},lang:'',dir:''},title:'',activeElement:null,querySelector:(s)=>mk(s),querySelectorAll:()=>[],getElementById:()=>null};
  const env={document,localStorage:{getItem:(k)=>k==='apt-shortlist-marks'?(global.__marks||'null'):k==='apt-shortlist-view'?(global.__view||null):null,setItem(){}},matchMedia:()=>({matches:false}),addEventListener(){},window:{},navigator:{},CSS:{escape:(s)=>s},setTimeout};
  try{
    new Function(...Object.keys(env),'PROFILE','LISTINGS',code)(...Object.values(env),PROFILE,LISTINGS);
    const out=[els['#title'].textContent,els['#lead'].textContent,els['#rules'].innerHTML,els['#list'].innerHTML,els['#sum'].innerHTML,els['#foot'].innerHTML].join('\n');
    const bad=['NaN','undefined','null min','[object','<script','onerror=alert'].filter(b=>out.replace(/onerror="this.remove\(\)"/g,'').includes(b));
    if(bad.length) process.exitCode=1;
    console.log((bad.length?'FAIL ':'ok   ')+name+' | '+els['#title'].textContent+(bad.length?' | bad: '+bad.join(','):''));
    return out;
  }catch(e){console.log('CRASH '+name+': '+e.message); process.exitCode=1; return ''}
}
const L=(o)=>({id:'a',name:'A St',url:'https://e.com',source:'S',rent:1000,beds:1,baths:1,heat:true,electricity:true,hotWater:true,walk:[5],fits:'yes',trust:'ok',checks:[],...o});
const P={city:'X',currency:'EUR',locale:'de-DE',areaUnit:'m²',budget:1300,moveIn:'1. Mai',beds:1,baths:1,places:[{name:'Uni',maxWalk:15}],rates:{heatPerArea:1,peakFactor:2,elecBase:30,elecPerBed:8,waterBase:15,waterPerBed:5,areaBase:20,areaPerBed:20}};
run('empty profile, no listings',{},[]);
run('no rates',{...P,rates:undefined},[L({heat:false})]);
run('no trust / bad trust',P,[L({trust:undefined}),L({id:'b',trust:'warn',checks:[{level:'"><script>',text:'x'}]})]);
run('missing city/budget/moveIn',{places:[]},[L({})]);
run('maxWalk null + ride',{...P,places:[{name:'Uni',maxWalk:null,orOneRide:true},{name:'B'}]},[L({walk:[null,40],transit:'bus 5'})]);
let o=run('studio',P,[L({beds:0,heat:false,electricity:false,hotWater:false})]); console.log('   studio cost:',(o.match(/≈ [^<]*/)||[])[0]);
o=run('rent null',P,[L({rent:null}),L({id:'b',rent:900})]); console.log('   first card:',(o.match(/<h2[^>]*>[^<]*/g)||[]).join(' / '), '| verdicts', (o.match(/class="verdict (\w+)"/g)||[]).join(' '));
o=run('budget known over',{...P,budget:1300},[L({rent:1290,heat:false,electricity:true,hotWater:null})]); console.log('   ', (o.match(/class="(ok|ask|no)"><span class="m"[^>]*>.<\/span><span>[^<]*<svg[^]*?<\/svg>Budget[^]*?<\/li>/)||[''])[0].replace(/<svg[^]*?<\/svg>/g,'').replace(/<[^>]+>/g,' '));
o=run('avoid with good numbers',P,[L({trust:'avoid'})]); console.log('   verdict:',(o.match(/class="verdict (\w+)"/)||[])[1]);
run('numeric id, string numbers',P,[L({id:123,rent:'1000',beds:'<b>',postedDays:'<img src=x onerror=alert(1)>'})]);
run('all gone',P,[L({gone:true}),L({id:'b',gone:true})]);
run('rejected excluded',P,[L({rejected:'too far'})]);
o=run('must + avoidTypes',{...P,must:['Pets allowed'],avoidTypes:['Basement']},[L({type:'Basement'}),L({id:'b',tags:['Pets allowed']})]); console.log('   verdicts',(o.match(/class="verdict (\w+)"/g)||[]).join(' '));
o=run('arabic rtl + phone',{...P,lang:'ar',dir:'rtl',text:{budget:'الميزانية'}},[L({name:'شارع الملك فهد',phone:'٠٥٠ ١٢٣ ٤٥٦٧'})]); console.log('   tel:',(o.match(/href="tel:[^"]*"/)||[])[0]);
run('3 places bike/transit/drive',{...P,places:[{name:'A',maxWalk:10,mode:'bike'},{name:'B',maxWalk:30,mode:'transit'},{name:'C',mode:'drive'}]},[L({walk:[5,25,12]})]);
run('summer peak, big currency',{...P,currency:'VND',locale:'vi-VN',budget:20000000,rates:{heatPerArea:0,peak:'summer',peakFactor:2,elecBase:1500000,elecPerBed:300000,waterBase:200000,waterPerBed:50000}},[L({rent:15000000,electricity:false})]);
run('rent only budget',{...P,budgetCoversUtilities:false},[L({rent:1250,heat:false})]);
run('status from skill',P,[L({status:'contacted'})]);

o=run('stated figure',P,[L({heat:true,electricity:false,hotWater:true,stated:{electricity:55},photosSeen:2,photoCount:14,look:'Renovated.'}),L({id:'b',photosSeen:0}),L({id:'c',stated:'junk',electricity:false})]); console.log('   costs:',(o.match(/≈ [^<]*/g)||[]).join(' / '),'|',(o.match(/From the photos[^<]*/g)||[]).join(' / '),'| note',/known bill figures/.test(o),'| none',/Photos not looked at yet/.test(o),'| buttons',/saveMarks/.test(src));

o=run('soft limit',{...P,places:[{name:'Uni',maxWalk:10,softTo:15}]},[L({walk:[12]}),L({id:'b',walk:[16]}),L({id:'c',walk:[9]}),L({id:'d',walk:[12],fits:'ask'})]); console.log('   verdicts',(o.match(/class="verdict (\w+)"><span[^>]*>.<\/span> <span dir="auto">[^<]*/g)||[]).map(s=>s.replace(/<[^>]+>/g,' ').replace(/class="verdict /,'').replace(/\s+/g,' ')).join(' / '));

o=run('self checks',{...P,selfChecks:[{label:'Owner roll',url:'https://e.com/roll',how:'Enter the number.'},{label:'bad',url:'javascript:alert(1)'},'junk']},[L({}),L({id:'b',walk:[40]}),L({id:'c',trust:'avoid'})]); console.log('   blocks',(o.match(/<p class="self">/g)||[]).length,'| links',(o.match(/href="https:\/\/e.com\/roll"/g)||[]).length,'| js link',/javascript:/.test(o));

o=run('date only',P,[L({fits:'ask'}),L({id:'b',fits:'ask'}),L({id:'c',fits:'ask',rent:null}),L({id:'d',walk:[40]})]); console.log('   head:',o.split('\n')[0],'| lead:',o.split('\n')[1]);

global.__marks=JSON.stringify({'date:a':'yes'});
o=run('date confirmed',P,[L({fits:'ask'}),L({id:'b',fits:'ask'})]); console.log('   head:',o.split('\n')[0],'| confirmed line',/Confirmed by the landlord/.test(o),'| buttons',(o.match(/data-date="1"/g)||[]).length,'| pressed',(o.match(/data-date="1" aria-pressed="true"/g)||[]).length);
global.__marks=null;

o=run('average',P,[L({rent:1000}),L({id:'b',rent:1500}),L({id:'c',rent:2000}),L({id:'d',rent:null}),L({id:'e',rent:300,trust:'avoid'})]); console.log('   lead:',o.split('\n')[1].slice(-60),'| below',(o.match(/below the average/g)||[]).length,'above',(o.match(/above the average/g)||[]).length,'same',(o.match(/About the average/g)||[]).length);
o=run('average too few',P,[L({}),L({id:'b'})]); console.log('   shown with 2:',/-bedroom here|Average monthly cost/.test(o));

o=run('average by beds',P,[L({rent:1000,beds:2}),L({id:'b',rent:1500,beds:2}),L({id:'c',rent:2000,beds:2}),L({id:'d',rent:3000,beds:3}),L({id:'e',rent:3200,beds:3})]); console.log('   lead:',o.split('\n')[1].slice(-75),'| card notes',(o.match(/-bedroom here/g)||[]).length);
global.__marks=JSON.stringify({c:'no'});o=run('average minus not-interested',P,[L({rent:1000,beds:2}),L({id:'b',rent:1500,beds:2}),L({id:'c',rent:2000,beds:2}),L({id:'d',rent:1200,beds:2})]); console.log('   lead:',o.split('\n')[1].slice(-60));global.__marks=null;

// A saved view (tab, filters, sort) comes back after a reload; broken or old values are ignored.
global.__view=JSON.stringify({tab:'new',on:['nope'],v:'zzz',sort:'real',view:'list',open:'gone-id',y:500});o=run('saved view',P,[L({isNew:true}),L({id:'b'})]); console.log('   saved view used:',o.length>0);
global.__view='{not json';o=run('broken saved view',P,[L({})]); console.log('   broken view ignored:',o.length>0);global.__view=null;

// Reviewer findings, December 2026: each must run without a crash and give the right answer.
const V=(o)=>(o.match(/class="verdict (\w+)"/g)||[]).map(s=>s.slice(15,-1)).join(' ');
const check=(name,ok)=>console.log(ok?'ok':'FAIL',name);
run('null entries in lists',{...P,extraBills:[null],selfChecks:[null]},[L({checks:[null,{level:'ok',text:'fine'}],fees:[null]})]);
o=run('rates as text',{...P,rates:{heatPerArea:'1',peakFactor:null,elecBase:'30',elecPerBed:'8',waterBase:'15',waterPerBed:'5',areaBase:'40',areaPerBed:'20'}},[L({heat:false,electricity:false,hotWater:false,area:50})]);
check('rates as text give a normal cost',/≈ 1\.\d{3}/.test(o) && !/\d{3}\.\d{3}\.\d{3}/.test(o));
o=run('built-in names as id, status, laundry',{...P,laundry:'unit'},[L({id:'constructor',status:'constructor',laundry:'toString'}),L({id:'b'})]);
check('built-in names do not hide a listing or print code',!/function Object|native code/.test(o) && (o.match(/<h2/g)||[]).length===2);
o=run('listings without ids',P,[L({id:undefined}),L({id:undefined,name:'B St'})]);
check('listings without ids both show',(o.match(/<h2/g)||[]).length===2);
o=run('bad check',P,[L({checks:[{level:'bad',text:'The ad text gives a higher rent'}]})]);
check('a bad check stops a fit',V(o)==='ask' && /the warning on this ad/.test(o));
o=run('winter over budget',{...P,budget:1030},[L({rent:1000,heat:false,area:20})]);
check('winter over budget asks',V(o)==='ask');
o=run('laundry building',{...P,laundry:'building'},[L({laundry:'building'}),L({id:'b',laundry:'none'}),L({id:'c'})]);
check('laundry: building fits, none misses, silent asks',V(o).split(' ').sort().join(' ')==='ask fit miss');
o=run('promo price as rent',P,[L({rentIsPromo:true})]);
check('a promo rent asks for the regular rent',V(o)==='ask' && /ask the regular rent/.test(o));
o=run('passed and future dates',P,[L({available:'Ad says September 1, 2020'}),L({id:'b',available:'2099-05-01'}),L({id:'c',available:'1 March 2021'})]);
check('passed dates are marked, future ones are not',/September 1, 2020 \(passed\)/.test(o) && /1 March 2021 \(passed\)/.test(o) && !/2099-05-01 \(passed\)/.test(o));
o=run('heating inside stated electricity',{...P,budget:1070},[L({rent:1000,heat:false,electricity:false,hotWater:true,area:20,stated:{heat:0,electricity:60}})]);
check('stated electricity with heating rises in winter',V(o)==='ask');
o=run('all included but over budget',{...P,budget:1300},[L({rent:1600})]);
check('an all-included place over budget is not green',/class="cost over"/.test(o) && !/class="cost ok"/.test(o));
global.__marks=JSON.stringify({a:'no'});
o=run('headline leaves out not-for-us',P,[L({}),L({id:'b',walk:[40]})]);
global.__marks=undefined;
check('the headline does not count a place marked not for us',!/^1 of/.test(o.split('\n')[0]));
o=run('bathrooms not stated, minimum 1',{...P,baths:1},[L({baths:null})]);
check('a minimum of 1 bathroom raises no question',V(o)==='fit');
o=run('bathrooms not stated, minimum 2',{...P,baths:2},[L({baths:null})]);
check('a minimum of 2 bathrooms asks when the ad is silent',V(o)==='ask');
o=run('duplicate ids',P,[L({id:'dup'}),L({id:'dup',name:'B St'})]);
check('repeated ids are split',/data-id="dup-2"/.test(o));
o=run('ids from links',P,[L({id:undefined,url:'https://e.com/1'}),L({id:undefined,url:'https://e.com/2',name:'B St'})]);
const ids1=(o.match(/data-id="(listing-[^"]+)"/g)||[]);
o=run('ids from links, one removed',P,[L({id:undefined,url:'https://e.com/2',name:'B St'})]);
check('an id from the link stays the same when another listing goes',ids1.some(s=>o.includes(s)));
o=run('cooling bill rises in summer',{...P,budget:1200,rates:{...P.rates,heatPerArea:0,peak:'summer',peakFactor:2},extraBills:[{key:'cooling',label:'District cooling',amount:100,peak:true}]},[L({rent:1050,bills:{cooling:false}})]);
check('a peak extra bill rises in the peak season',V(o)==='ask');
