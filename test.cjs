'use strict';
const assert=require('node:assert/strict'),{compile}=require('./engine.cjs'),layout=require('./layout.js'),{load}=require('./build.cjs');
const db=load(),base=compile(db);
function checkLayout({D,groups}){
 for(const [W,H] of [[190,108],[164,164],[181,181],[202,108]]){
  const max=Math.max(...D.map(p=>p.level??1));
  for(const count of new Set([1,max])){
   const {rows,width,height}=layout(D,groups,count,W,H,40,92);
   assert(Number.isFinite(width)&&height>0);
   assert.equal(rows.flat().length,D.filter(p=>p.level!=null&&p.level<=count).length);
   for(const r of rows){
    const xs=r.map(a=>a[1]).sort((a,b)=>a-b);
    xs.forEach((x,i)=>{assert(x>=W/2&&x+W/2<=width);if(i)assert(x-xs[i-1]>=W+39.99)})
   }
   const pos=Object.fromEntries(rows.flat()),up=D.map(()=>[]);
   groups.forEach(([a,b,C])=>C.forEach(c=>{if(a!=null)up[c].push(a);if(b!=null)up[c].push(b)}));
   const avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
   for(const [a,b] of groups){
    if(b==null||pos[a]==null||pos[b]==null)continue;
    const [L,R]=pos[a]<pos[b]?[a,b]:[b,a],pL=up[L].filter(u=>pos[u]!=null).map(u=>pos[u]),pR=up[R].filter(u=>pos[u]!=null).map(u=>pos[u]);
    if(pL.length&&pR.length)assert(avg(pL)<=avg(pR)+0.01,'Crossing couple: '+D[L].short+' + '+D[R].short);
   }
  }
 }
}
checkLayout(base);
const data=structuredClone(db),[one,two]=data.settings.generationOne;
function add(id){data.people.push({id,given:'Тест',surname:'Проверка',born:'02.03.2022',placeIds:[data.places[0].id]});return {person:id,status:'family'}}
const testFamily={id:'test_family',parents:[two],children:[add('test_child')]};data.families.push(testFamily);
for(let i=0;i<8;i++)testFamily.children.push(add('test_'+i));
const changed=compile(data);checkLayout(changed);
assert.equal(changed.D.at(-1).level,0);assert.equal(changed.D.find(p=>p.id===one).level,1);
assert(changed.events.some(e=>e[0]===2022&&e[4].includes(changed.D.length-1)));
assert(changed.places[0][3].includes(changed.D.length-1));
testFamily.children[0].status='document';testFamily.children[0].sources=[data.sources[0].id];
data.research.push({id:'test_note',person:'test_child',status:'family',comment:'test',topic:'Пример'});
data.people.reverse();data.sources.reverse();const next=compile(data);checkLayout(next);
const c=next.D.find(p=>p.id==='test_child');assert.equal(c.status,'document');assert.equal(c.notes[0].comment,'test');assert.equal(next.A[c.refs[0]].id,db.sources[0].id);
for(let mutation of [d=>d.people.push(d.people[0]),d=>d.families[0].parents[0]='missing',d=>d.families[0].children[0].status='bad',d=>d.families.push({id:'bad',parents:[one],children:[{person:one,status:'family'}]}),d=>d.research[0].sources=['missing']]){
 const x=structuredClone(db);mutation(x);assert.throws(()=>compile(x))
}
console.log('OK · 4 формы, уровни, 9 новых детей, перестановка данных, события, места, источники, статусы и проверки ошибок');
