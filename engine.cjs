'use strict';
// Сборка данных для автономного просмотра. Индексы существуют только внутри одного снимка.
const labels={document:'Документ',family:'Сведения семьи',hypothesis:'Гипотеза',conflict:'Противоречие',unknown:'Нет сведений',corroborated:'Несколько свидетельств'};
function check(ok,msg){if(!ok)throw Error(msg)}
function compile(db){
 const {settings:cfg,people,sources,families,places,events,research,stories}=db;
 const ids=new Set();
 for(const [table,rows] of Object.entries(db))if(table!=='settings'){
   check(Array.isArray(rows),table+' должен быть массивом');
   for(const r of rows){
     check(/^[a-zA-Z0-9_-]+$/.test(r.id||'')&&!ids.has(r.id),'Пустой или повторный ID '+r.id);ids.add(r.id)
   }
 }
 function lookup(arr,name){
   const index=new Map(arr.map((r,i)=>[r.id,i]));
   return id=>{check(index.has(id),name+' не найдено: '+id);return index.get(id)}
 }
 const pid=lookup(people,'Лицо'),aid=lookup(sources,'Источник');
 function status(s){check(Object.hasOwn(labels,s),'Неизвестный статус '+s);return s}
 const D=people.map(p=>{
   check(p.given||p.surname,'Заполните имя или фамилию '+p.id);
   const short=[p.given,p.surname].filter(Boolean).join(' '),full=[p.surname,p.given,p.patronymic].filter(Boolean).join(' ');
   const color=cfg.colors[p.branch||p.surname]||'#e9dfce';
   check(/^#[0-9a-f]{6}$/i.test(color),'Цвет '+p.id);
   return {...p,short,name:full,color,year:p.years||String(p.born||'').match(/^(?:\d{1,2}\.\d{1,2}\.)?(\d{4})\b/)?.[1]||'',bio:p.bio||'',note:p.note||'',portrait:p.portrait?aid(p.portrait):null,refs:[],notes:[],level:null}
 });
 const A=sources.map(a=>({...a,originalTitle:a.title,title:a.heading||a.title,desc:a.description||'',ids:(a.people||[]).map(pid)}));
 function link(i,k){if(!D[i].refs.includes(k))D[i].refs.push(k);if(!A[k].ids.includes(i))A[k].ids.push(i)}
 A.forEach((a,k)=>a.ids.forEach(i=>link(i,k)));
 D.forEach((p,i)=>{if(p.portrait!=null)link(i,p.portrait)});
 for(const n of research){
   const i=pid(n.person),refs=(n.sources||[]).map(aid);
   D[i].notes.push({...n,label:labels[status(n.status)],refs});refs.forEach(k=>link(i,k))
 }
 const graph=D.map(()=>[]),seen=new Set(),units=new Set();
 function edge(i,j,d){graph[i].push([j,d]);graph[j].push([i,-d])}
 const groups=families.map(f=>{
   check(f.parents.length===1||f.parents.length===2,'Нужно 1 или 2 родителя '+f.id);
   let [a,b=null]=f.parents.map(pid),key=[...f.parents].sort().join('/');
   check(a!==b&&!units.has(key),'Повтор семьи '+f.id);units.add(key);
   if(b!=null)edge(a,b,0);
   for(const k of (f.sources||[]).map(aid))for(const p of [a,b])if(p!=null)link(p,k);
   const C=f.children.map(c=>{
     let i=pid(c.person);check(!seen.has(i),'Два набора родителей у '+c.person);seen.add(i);
     edge(a,i,-1);if(b!=null)edge(b,i,-1);
     D[i].status=status(c.status);D[i].reason=c.comment||'';
     D[i].evidence=(c.sources||[]).map(aid);D[i].evidence.forEach(k=>link(i,k));return i
   });
   return [a,b,C,f.marriage||'']
 });
 // Отсчёт от всего первого поколения. Нулевой уровень — его дети.
 const queue=cfg.generationOne.map(pid);check(queue.length,'Нет первого поколения');
 for(const i of queue)D[i].level=1;
 function walk(q){for(let pos=0;pos<q.length;pos++){let i=q[pos];for(let [j,d] of graph[i]){
   let l=D[i].level+d;
   if(D[j].level==null){D[j].level=l;q.push(j)}
   else check(D[j].level===l,'Цикл или несовместимые поколения: '+D[i].id+' / '+D[j].id)
 }}}
 walk(queue);
 for(let i=0;i<D.length;i++)if(D[i].level==null&&graph[i].length){
   D[i].level=1;let tmp=[i];walk(tmp);tmp.forEach(j=>D[j].level=null);
   throw Error('Семья '+D[i].id+' не соединена с поколением I. Добавьте связь или оставьте только анкеты в people.')
 }
 const E=events.map(v=>{check(Number.isInteger(v.year),'Неверный год '+v.id);return [v.year,v.heading||v.title,v.reader||v.description||'',v.source?aid(v.source):null,v.people.map(pid)]}).sort((a,b)=>a[0]-b[0]);
 const L=places.map(p=>[p.name,p.region||'',p.reader||p.description||'',p.people.map(pid),(p.sources||[]).map(aid),p.coords||null,p.id]);
 const placeIndex=lookup(places,'Место');
 D.forEach((p,i)=>{
   for(const id of (p.placeIds||[])){const list=L[placeIndex(id)][3];if(!list.includes(i))list.push(i)}
   for(const [kind,yr,note] of [['Рождение',p.year.match(/^(\d{4})(?:$|–)/)?.[1],p.born],['Смерть',p.year.match(/–(\d{4})$/)?.[1],p.died]]){
     if(yr&&!E.some(e=>e[0]===+yr&&e[4].includes(i)))E.push([+yr,kind+' · '+p.short,note||yr,null,[i]])
   }
 });
 for(let [a,b,,m] of groups){
   const yr=m.match(/(\d{4})$/)?.[1];
   if(b!=null&&yr&&!E.some(e=>e[0]===+yr&&e[4].includes(a)&&e[4].includes(b)))E.push([+yr,'Брак · '+D[a].short+' и '+D[b].short,m,null,[a,b]])
 }
 E.sort((a,b)=>a[0]-b[0]);
 const S=stories.map(s=>({...s,person:pid(s.person),title:s.heading||s.title,text:s.reader||s.text,after:s.end||s.after,sources:(s.photos||s.sources).map(aid),more:(s.links||s.more||[]).map(aid)}));
 check(['classic','square','round','type'].includes(cfg.style),'Стиль карточки');
 for(let k of ['gapX','gapY'])check(Number.isFinite(cfg[k])&&cfg[k]>=24&&cfg[k]<=250,'Отступ '+k);
 return {D,A,groups,events:E,places:L,stories:S,cfg,labels}
}
module.exports={compile};
