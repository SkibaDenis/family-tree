// Партнёры образуют блок. Сначала располагаем семьи по детям, затем сближаем родителей и потомков.
function layout(D,groups,limit,W,H,gx,gy){
 const levels=new Map(),unit=new Map(),up=D.map(()=>[]),down=D.map(()=>[]),mates=D.map(()=>[]);
 groups.forEach(([a,b,C])=>{
   if(b!=null){mates[a].push(b);mates[b].push(a)}
   for(const i of C)for(let j of [a,b])if(j!=null){up[i].push(j);down[j].push(i)}
 });
 const order=new Map();let rank=0;
 for(const [a,b,C] of groups)for(let c of C)order.set(c,rank++);
 const sorted=D.map((p,i)=>i).filter(i=>D[i].level!=null&&D[i].level<=limit).sort((a,b)=>(order.get(a)??1e8)-(order.get(b)??1e8)||D[a].id.localeCompare(D[b].id));
 for(const i of sorted){
   if(unit.has(i))continue;
   const l=D[i].level,B={members:[i],x:0};unit.set(i,B);
   for(let k of B.members)for(let j of mates[k])if(!unit.has(j)){unit.set(j,B);B.members.push(j)}
   // При нескольких союзах ставим общего партнёра между остальными.
   const hub=B.members.find(k=>mates[k].length>1);
   if(hub!=null){B.members.splice(B.members.indexOf(hub),1);B.members.splice(1,0,hub)}
   else if(B.members.length===2&&groups.some(([a,b])=>a===B.members[1]&&b===i))B.members.reverse();
   B.w=B.members.length*(W+gx)-gx;
   if(!levels.has(l))levels.set(l,[]);levels.get(l).push(B)
 }
 const asc=[...levels.keys()].sort((a,b)=>a-b),desc=asc.slice().reverse(),pos={};
 const avg=x=>x.reduce((a,b)=>a+b,0)/x.length;
 function pack(l,links,sort){
   let blocks=levels.get(l);
   for(let b of blocks){
     let xs=b.members.flatMap(i=>links[i].filter(j=>pos[j]!=null).map(j=>pos[j]));
     b.target=xs.length?avg(xs):b.x;b.has=xs.length>0
   }
   if(sort){
     // Сохраняем место бездетных братьев и сестёр в общей группе.
     for(let b of blocks)if(!b.has){
       let kin=b.members.flatMap(i=>up[i].flatMap(j=>down[j])).map(i=>unit.get(i)).filter(t=>t&&t.has);
       if(kin.length)b.target=avg(kin.map(t=>t.target))
     }
     blocks.sort((a,b)=>a.target-b.target)
   }
   // Ближайшие к желаемым центры без наложений (изотоническая регрессия).
   let x=0,pools=[];
   for(let b of blocks){
     b.offset=x+b.w/2;x+=b.w+gx*1.55;
     pools.push({v:b.target-b.offset,list:[b]});
     while(pools.length>1&&pools.at(-2).v>pools.at(-1).v){
       let r=pools.pop(),p=pools.at(-1);
       p.v=(p.v*p.list.length+r.v*r.list.length)/(p.list.length+r.list.length);p.list.push(...r.list)
     }
   }
   for(let p of pools)for(let b of p.list){
     if(links===up&&b.members.length===2){
       let [u,v]=b.members,pu=up[u].filter(j=>pos[j]!=null).map(j=>pos[j]),pv=up[v].filter(j=>pos[j]!=null).map(j=>pos[j]);
       if(pu.length&&pv.length&&avg(pu)>avg(pv))b.members=[v,u];
     }
     b.x=b.offset+p.v;b.members.forEach((i,j)=>pos[i]=b.x+(j-(b.members.length-1)/2)*(W+gx))
   }
 }
 for(let l of asc)pack(l,down,true);
 for(let l of desc)pack(l,up,true);
 for(let n=0;n<10;n++){for(let l of asc)pack(l,down,false);for(let l of desc)pack(l,up,false)}
 const shift=115+W/2-Math.min(...Object.values(pos)),rows=desc.map(l=>levels.get(l).flatMap(b=>b.members.map(i=>[i,pos[i]+shift])));
 return {rows,levels:desc,width:Math.max(...Object.values(pos))+shift+W/2+24,height:rows.length*(H+gy)-gy+28}
}
if(typeof module!=='undefined')module.exports=layout;

