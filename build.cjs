'use strict';
const fs=require('node:fs'),path=require('node:path'),{compile}=require('./engine.cjs');
const read=p=>fs.readFileSync(path.join(__dirname,p),'utf8').replace(/^\uFEFF/,'');
function load(){
 let db={};for(const key of ['settings','people','families','sources','events','places','research','stories']){
   try{db[key]=JSON.parse(read('data/'+key+'.json'))}catch(e){throw Error(key+'.json — '+e.message)}
 }return db
}
function renderHtml(data){
 const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
 const payload=JSON.stringify(data,(k,v)=>typeof v==='string'&&k!=='src'?esc(v):v);
 const html=read('view.html').replace('/*LAYOUT*/',()=>read('layout.js')).replace('DATA_HERE',()=>payload);
 new Function(html.split('<script>')[1].split('</script>')[0]);
 return html;
}
function writeAtomic(filePath,content){
 fs.writeFileSync(filePath+'.tmp',content);
 fs.renameSync(filePath+'.tmp',filePath);
}
function build(){
 const db=load(),webData=compile(db);
 // 1. Быстрая веб-версия для GitHub Pages и локального открытия рядом с media/ (index.html ~70 КБ)
 for(let a of webData.A){
  if(!/^media\/[\w.а-яёА-ЯЁ -]+\.(jpg|jpeg|png|webp)$/i.test(a.file))throw Error('Путь к изображению '+a.file);
  if(!fs.existsSync(path.join(__dirname,a.file)))throw Error('Не найден файл '+a.file);
  a.src=a.file.split('/').map(encodeURIComponent).join('/');
 }
 writeAtomic(path.join(__dirname,'index.html'),renderHtml(webData));

 // 2. Автономная однофайловая версия с base64 (Drevo-Next.html — для офлайн-пересылки одним файлом)
 const standaloneData=compile(db);
 for(let a of standaloneData.A){
  const body=fs.readFileSync(path.join(__dirname,a.file));
  a.src='data:image/'+a.file.split('.').pop().toLowerCase().replace(/^jpg$/,'jpeg')+';base64,'+body.toString('base64');
 }
 writeAtomic(path.join(__dirname,'Drevo-Next.html'),renderHtml(standaloneData));

 console.log('Собрано: index.html (веб/GitHub) и Drevo-Next.html (автономный) · карточек',webData.D.length,'· в древе',webData.D.filter(p=>p.level!=null).length,'· материалов',webData.A.length);
}
module.exports={load,build};
if(require.main===module){build();if(process.argv.includes('--watch')){
 let timer;for(let dir of ['data','media'])fs.watch(path.join(__dirname,dir),()=>{clearTimeout(timer);timer=setTimeout(()=>{try{build()}catch(e){console.error('Старый снимок сохранён.',e.message)}},450)})
}}
