'use strict';
const $=s=>document.querySelector(s);
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const modules=[
 ['race','Race performance','What wins within budget?','race'],
 ['prices','Market prices','What does each class cost?','dealer'],
 ['resale','Resale value','What holds its value?','garage'],
 ['makers','Manufacturers','Who builds what?','meet'],
 ['updates','Release history','How have prices changed?','updates']
];
const money=x=>x==null?'—':'GTA$ '+Math.round(x).toLocaleString('en-US');
const lap=x=>x==null?'—':Math.floor(x/60)+':'+(x%60).toFixed(3).padStart(6,'0');
const num=(r,k)=>r[k]==null||String(r[k]).trim()===''?null:Number.isFinite(+r[k])?+r[k]:null;
const median=a=>{const b=[...a].sort((x,y)=>x-y),m=b.length>>1;return b.length?(b[m]+b[(b.length-1)>>1])/2:null};
const unique=(rows,k)=>[...new Set(rows.map(x=>x[k]).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
const opt=(v,l,s)=>'<option value="'+E(v)+'" '+(String(v)===String(s)?'selected':'')+'>'+E(l)+'</option>';
const selector=(id,label,items,val)=>'<label>'+label+'<select id="'+id+'">'+items.map(x=>Array.isArray(x)?opt(...x,val):opt(x,x,val)).join('')+'</select></label>';
let data=[],mode='',state={},sketch,chartDraw,observer,groups=[],listed=[],queryRows=[],currentRow=null;
function reset(){state={class:'',maker:'',budget:'',metric:'lap',group:'',page:0,sort:'name'};}
function destroyChart(){if(observer)observer.disconnect();if(sketch)sketch.remove();sketch=observer=null;}
function route(){
 destroyChart();const [key,param='']=location.hash.slice(1).split('?');mode=modules.some(x=>x[0]===key)||key==='catalog'?key:'home';reset();$('#term').value=mode==='catalog'?new URLSearchParams(param).get('q')||'':'';$('#show').classList.toggle('on',mode!=='catalog');$('#all').classList.toggle('on',mode==='catalog');
 const main=$('#main');main.replaceChildren();if(mode==='home'){
 main.innerHTML='<div class="head"><h1>Explore the garage</h1><span class="count">'+data.length+' vehicles</span></div><section class="mosaic" aria-label="Explore vehicle questions">'+modules.map(([id,tag,title,img],i)=>'<a href="#'+id+'" class="tile '+(!i?'primary':'')+'"><img alt="" src="assets/'+img+'.jpg"><span class="tag">'+tag+'</span><strong>'+title+'</strong></a>').join('')+'</section>';return;}
 const m=modules.find(x=>x[0]===mode);main.innerHTML='<a class="crumb" href="#home">Showroom</a>'+(m?'<section class="banner"><img src="assets/'+m[3]+'.jpg" alt=""><span class="tag">'+m[1]+'</span><h1>'+m[2]+'</h1></section>':'<h1>All vehicles</h1>')+'<div class="filters" id="filters"></div><div id="results"></div>';
 controls();update();
 if(mode==='catalog'){
 const links=document.createElement('details');links.className='partial';
 links.innerHTML='<summary>Additional vehicle links ('+additionalLinks.length+')</summary><p>These source entries have partial data. Available upgrade costs are shown in GTA dollars.</p><div class="tablewrap"><table><thead><tr><th>Source entry</th><th>Upgrade cost</th></tr></thead><tbody>'+additionalLinks.map(([url,cost])=>'<tr><td><a href="'+E(url)+'" target="_blank" rel="noopener">'+E(url.split('/').pop().replaceAll('-',' '))+'</a></td><td>'+money(cost)+'</td></tr>').join('')+'</tbody></table></div>';main.append(links)}
 window.scrollTo(0,0);
}
function controls(){
 let h=selector('class','Vehicle class',[['','All classes'],...unique(data,'Vehicle class')],state.class);
 if(['catalog','prices','makers'].includes(mode))h+=selector('maker','Manufacturer',[['','All manufacturers'],...unique(data,'Manufacturer')],state.maker);
 if(mode==='race')h+='<label>Maximum purchase price (GTA$)<input type="number" min="0" step="1000" id="budget" placeholder="Any budget" value="'+state.budget+'"></label>'+selector('metric','Rank by',[['lap','Lap time'],['speed','Tested top speed']],state.metric);
 if(mode==='resale')h+=selector('metric','Rank by',[['ratio','Share of cost recovered'],['loss','Smallest cash loss']],state.metric==='loss'?'loss':'ratio');
 if(mode==='catalog'||mode==='prices')h+=selector('sort','Sort vehicles',[['name','Name A–Z'],['low','Lowest price'],['high','Highest price']],state.sort);
 $('#filters').innerHTML=h;$('#filters').oninput=e=>{state[e.target.id]=e.target.value;state.group='';state.page=0;update()};
}
function metric(r){if(mode==='race')return num(r,state.metric==='lap'?'Lap time (sec)':'Top speed (real, mph)');
 const p=num(r,'Price'),u=num(r,'Upgrade cost'),s=num(r,'Resale price (fully upgraded)');if([p,u,s].includes(null)||p+u<=0||r['Resale eligibility']==='Cannot be sold')return null;return state.metric==='loss'?p+u-s:s/(p+u)*100;}
function formatMetric(v){return mode==='race'?(state.metric==='lap'?lap(v):v.toFixed(2)+' mph'):(state.metric==='loss'?money(v):v.toFixed(1)+'%')}
function keyFor(r){return mode==='prices'?r['Vehicle class']:mode==='updates'?r['Release DLC']:r.Manufacturer+' · '+r['Vehicle class']}
function update(){
 destroyChart();let rows=data.filter(r=>(!state.class||r['Vehicle class']===state.class)&&(!state.maker||r.Manufacturer===state.maker));
 if(mode==='catalog'){const q=$('#term').value.toLowerCase().trim();rows=rows.filter(r=>[r.Vehicle,r.Manufacturer,r['Vehicle class']].join(' ').toLowerCase().includes(q));}
 const ranked=['race','resale'].includes(mode),aggregate=['prices','updates','makers'].includes(mode);
 if(mode==='race')rows=rows.filter(r=>r['Race availability']&&r['Race availability']!=='Cannot be used in Races'&&(!state.budget||(num(r,'Price')!==null&&num(r,'Price')<=+state.budget)));
 if(ranked)rows=rows.filter(r=>metric(r)!==null).sort((a,b)=>(metric(a)-metric(b))*(mode==='race'&&state.metric==='speed'||mode==='resale'&&state.metric!=='loss'?-1:1));
 if(mode==='prices'||mode==='updates')rows=rows.filter(r=>num(r,'Price')!==null&&(mode!=='updates'||r['Release DLC']&&r['Release date']));
 if(mode==='makers')rows=rows.filter(r=>r.Manufacturer&&r['Vehicle class']);
 const groupMap=new Map();if(aggregate)for(const r of rows){const k=keyFor(r);if(!groupMap.has(k))groupMap.set(k,[]);groupMap.get(k).push(r)}
 groups=[...groupMap].map(([key,rs])=>({key,rs,value:mode==='makers'?rs.length:median(rs.map(r=>num(r,'Price'))),date:rs.map(r=>r['Release date']).sort()[0]})).sort((a,b)=>mode==='updates'?a.date.localeCompare(b.date):b.value-a.value);
 queryRows=rows;listed=state.group?rows.filter(r=>keyFor(r)===state.group):rows.slice();
 if(!ranked)listed.sort((a,b)=>{if(state.sort==='name')return a.Vehicle.localeCompare(b.Vehicle);const x=num(a,'Price'),y=num(b,'Price');return x===null?y===null?0:1:y===null?-1:(x-y)*(state.sort==='high'?-1:1)});
 const title=mode==='race'?(state.metric==='lap'?'Fastest laps':'Highest tested speeds'):mode==='resale'?(state.metric==='loss'?'Smallest cash loss':'Highest share recovered'):mode==='makers'?'Models by manufacturer and class':mode==='updates'?'Median launch-cohort price':'Price distribution by class';
 const info=mode==='resale'?'Based on purchase price plus full upgrade cost, compared with fully upgraded resale value.':mode==='updates'?'Prices in this dataset, grouped by the update that introduced each vehicle. Select an update to inspect its models.':mode==='makers'?'Select a cell to see the models behind its count.':mode==='prices'?'Each dot is a vehicle. Green markers show the class median. Select a class to inspect its models.':'';
 $('#results').innerHTML=(mode!=='catalog'&&rows.length?'<div class="tools"><h2>'+title+'</h2><span class="count">'+rows.length+' eligible vehicles</span></div>'+(info?'<p class="note">'+info+'</p>':'')+'<div class="chart" id="chart"></div>':'')+(aggregate&&rows.length?'<div class="filters">'+selector('group','Inspect vehicles',[['','All groups'],...groups.map(x=>[x.key,x.key+' · '+x.rs.length+' vehicles'+(mode==='makers'?'':' · '+money(x.value)+' median')])],state.group)+'</div>':'')+'<div id="table"></div>';
 if($('#group'))$('#group').onchange=e=>selectGroup(e.target.value);if($('#chart'))drawChart();table();
}
function selectGroup(k){state.group=k;state.page=0;update();$('#table').scrollIntoView({block:'start',behavior:'smooth'})}
function table(){
 const total=listed.length,pages=Math.max(1,Math.ceil(total/20)),ranked=mode==='race'||mode==='resale';state.page=Math.min(state.page,pages-1);const from=state.page*20;
 const last=mode==='race'?(state.metric==='lap'?'Lap time':'Top speed'):mode==='resale'?(state.metric==='loss'?'Cash loss':'Recovered'):'Purchase price';
 $('#table').innerHTML='<div class="tools"><h2>'+ (state.group?E(state.group):mode==='catalog'?'Vehicle catalog':'Matching vehicles')+'</h2><span class="count">'+total+' vehicles</span></div>'+(total?'<div class="tablewrap"><table><thead><tr>'+(ranked?'<th>Rank</th>':'')+'<th>Vehicle</th><th>Class</th><th>Manufacturer</th><th>'+last+'</th></tr></thead><tbody>'+listed.slice(from,from+20).map((r,i)=>'<tr>'+(ranked?'<td>'+ (from+i+1)+'</td>':'')+'<td><button class="link" data-id="'+r.id+'">'+E(r.Vehicle)+'</button></td><td>'+E(r['Vehicle class'])+'</td><td>'+E(r.Manufacturer||'—')+'</td><td>'+(ranked?formatMetric(metric(r)):money(num(r,'Price')))+'</td></tr>').join('')+'</tbody></table></div>':'<p class="note">No vehicles match these filters. Try another class, budget, or search.</p>')+(pages>1?'<div class="pager"><button class="action" id="prev" '+(!from?'disabled':'')+'>Previous</button><span>Page '+(1+state.page)+' of '+pages+'</span><button class="action" id="next" '+(state.page===pages-1?'disabled':'')+'>Next</button></div>':'');
 $('#table').querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>profile(data[+b.dataset.id]));for(const [id,step] of [['prev',-1],['next',1]])if($('#'+id))$('#'+id).onclick=()=>{state.page+=step;table();$('#table').scrollIntoView()};
}
function profile(r){
 currentRow=r;const d=$('#profile');const set=(name)=>{const keys=Object.keys(r).filter(k=>!['id','Vehicle URL'].includes(k));
 const performance=['Lap time (sec)','In-game top speed (mph)','Top speed (real, mph)','Speed score','Acceleration score','Braking score','Handling score','Overall score','Race availability'];
 const ownership=['Price','Upgrade cost','Resale eligibility','Resale price','Resale price (fully upgraded)','Acquisition','Storage location','Delivery method','Modification locations'];
 const fields=name==='Performance'?performance:name==='Ownership'?ownership:keys;
 $('#specs').innerHTML=fields.map(k=>{const val=r[k];let v=val||'Unavailable';if(val&&['Price','Upgrade cost','Resale price','Resale price (fully upgraded)'].includes(k))v=money(num(r,k));if(val&&k==='Lap time (sec)')v=lap(num(r,k));return '<div class="spec"><span>'+E(k)+'</span><span>'+E(v)+'</span></div>'}).join('');
 d.querySelectorAll('[data-section]').forEach(b=>{b.classList.toggle('active',b.dataset.section===name);b.setAttribute('aria-pressed',String(b.dataset.section===name))})};
 $('#inside').innerHTML='<button autofocus class="action close">Close</button><span class="tag">Vehicle profile</span><h2>'+E(r.Vehicle)+'</h2><span class="mono">'+E(r.Manufacturer)+' / '+E(r['Vehicle class'])+'</span><div class="stats">'+[['Purchase price',money(num(r,'Price'))],['Lap time',lap(num(r,'Lap time (sec)'))],['Tested top speed',num(r,'Top speed (real, mph)')==null?'—':r['Top speed (real, mph)']+' mph']].map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join('')+'</div><div class="groups">'+['Performance','Ownership','Specifications'].map(t=>'<button class="pill" data-section="'+t+'">'+t+'</button>').join('')+'</div><div id="specs"></div><p><a href="'+E(r['Vehicle URL'])+'" target="_blank" rel="noopener">View vehicle on GTABase</a></p>';
 const photo=window.vehiclePhotos?.[r.Vehicle]||(r.Vehicle==='Albany Alpha'?'assets/alpha.jpg':'');
 if(photo){const image=new Image();image.alt=r.Vehicle+' in GTA V';image.className='profile-photo';image.src=photo;image.onerror=()=>image.remove();d.querySelector('.stats').before(image)}
 d.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>set(b.dataset.section));set(mode==='resale'||mode==='prices'?'Ownership':'Performance');$('#inside .close').onclick=()=>d.close();if(!d.open)d.showModal();d.scrollTop=0;
}
function drawChart(){
 const el=$('#chart');if(!window.p5){el.textContent='Chart unavailable. Explore the results below.';return}const ranked=mode==='race'||mode==='resale';const hits=[];
 sketch=new p5(p=>{
 p.setup=()=>{p.createCanvas(1,1).parent(el);p.noLoop();p.textFont('Arial');chartDraw=()=>{hits.length=0;const w=Math.max(330,el.clientWidth);let h=270;
 const label=(s,x,y,size=13,col='#d6dfd9')=>{p.noStroke();p.fill(col);p.textSize(size);p.text(String(s),x,y)};
 const box=(x,y,b,h,c)=>{p.noStroke();p.fill(c);p.rect(x,y,b,h)};
 if(ranked){const rs=queryRows.slice(0,8);h=rs.length*35+21;p.resizeCanvas(w,h,true);p.background('#191e1b');const mx=Math.max(1,...rs.map(metric)),left=Math.min(w*.42,245);rs.forEach((r,i)=>{const y=12+i*35;label(p.shortenName(r.Vehicle,left-20),10,y+17);box(left,y+3,Math.max(2,(w-left-96)*metric(r)/mx),17,i===0?'#4bf3a4':'#51856e');label(formatMetric(metric(r)),w-91,y+17,12);hits.push([0,y,w,30,()=>profile(r)])})}
 else if(mode==='prices'){h=groups.length*30+48;p.resizeCanvas(w,h,true);p.background('#191e1b');const left=Math.min(180,w*.33),max=Math.max(1,...queryRows.map(r=>num(r,'Price'))),span=w-left-25;label('GTA$ 0',left,17,11);label(money(max),w-107,17,11);groups.forEach((g,i)=>{let y=35+i*30;label(p.shortenName(g.key,left-18),8,y+4);box(left,y,span,1,'#465249');for(const r of g.rs){p.fill(170,194,176,155);p.circle(left+num(r,'Price')/max*span,y,4)}box(left+g.value/max*span-2,y-7,4,14,'#52f4a7');hits.push([0,y-12,w,24,()=>selectGroup(g.key)])})}
 else if(mode==='updates'){p.resizeCanvas(w,275,true);p.background('#191e1b');const max=Math.max(1,...groups.map(g=>g.value)),dates=groups.map(g=>Date.parse(g.date.slice(0,10))),min=Math.min(...dates),range=Math.max(1,Math.max(...dates)-min);label(money(max),8,18,12);label('GTA$ 0',8,237,12);let prev;groups.forEach((g,i)=>{const x=20+(dates[i]-min)/range*(w-40),y=210-g.value/max*175;if(prev){p.stroke('#579e7b');p.line(prev[0],prev[1],x,y)}p.noStroke();p.fill('#55ec9d');p.circle(x,y,8);hits.push([x-6,y-8,13,16,()=>selectGroup(g.key)]);prev=[x,y]});label(groups[0].date.slice(0,10),10,260);label(groups.at(-1).date.slice(0,10),w-86,260)}
 else {const cs=unique(queryRows,'Vehicle class'),ms=unique(queryRows,'Manufacturer'),left=150,cw=33,top=128;h=top+ms.length*23+8;p.resizeCanvas(Math.max(w,left+cs.length*cw+8),h,true);p.background('#191e1b');cs.forEach((c,i)=>{p.push();p.translate(left+i*cw+14,top-5);p.rotate(-1.13);label(c,0,0,12);p.pop()});const gm=new Map(groups.map(g=>[g.key,g])),mx=Math.max(...groups.map(g=>g.value));ms.forEach((m,j)=>{const y=top+j*23;label(p.shortenName(m,left-12),8,y+15,12);cs.forEach((c,i)=>{const x=left+i*cw,g=gm.get(m+' · '+c);box(x,y,cw-2,21,g?p.lerpColor(p.color('#244838'),p.color('#47dd94'),g.value/mx):'#222a25');if(g){label(g.value,x+8,y+15,12,g.value/mx>.6?'#101410':'#f4fff6');hits.push([x,y,cw,22,()=>selectGroup(g.key)])}})})}
 };p.shortenName=(s,n)=>{p.textSize(13);if(p.textWidth(s)<=n)return s;let t=s;while(t.length&&p.textWidth(t+'…')>n)t=t.slice(0,-1);return t+'…'};chartDraw();let width=el.clientWidth;observer=new ResizeObserver(()=>{if(el.clientWidth!==width){width=el.clientWidth;chartDraw()}});observer.observe(el)};
 p.mouseClicked=()=>{const h=hits.find(([x,y,w,b])=>p.mouseX>=x&&p.mouseX<x+w&&p.mouseY>=y&&p.mouseY<y+b);if(h)h[4]()};
 },el);
}
$('#search').onsubmit=e=>{e.preventDefault();location.hash='catalog?q='+encodeURIComponent($('#term').value.trim())};
$('#profile').onclick=e=>{if(e.target===$('#profile'))$('#profile').close()};
data=vehicleRecords.map((r,id)=>({...r,id}));window.addEventListener('hashchange',route);route();