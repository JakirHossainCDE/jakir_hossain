'use strict';
const data=window.MONITOR, atlas=window.ATLAS, el=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const riskColors=['#f8d2b3','#fbc99a','#f9aa62','#f9984c','#eb5b1e'];
const riskNames=['Very low','Low','Moderate','High','Very high'];
const scoreColors=['#ebeede','#c7d9a7','#96b67c','#619266','#286451'];
const scoreLabels=['0','1–3','4–7','8–12','13–20'];
const wcColors=['#347a4b','#b29b52','#bbcf7f','#e2b65f','#b75355','#c0bdb3','#e8f1ff','#4c95ba','#84bdb3','#226f66','#c5bd83'];
const wcLabels=['Trees','Shrubland','Grassland','Cropland','Built-up','Bare','Snow/ice','Water','Wetland','Mangroves','Moss/lichen'];
const depthColors=['#b6dce1','#80bbd0','#4b95b6','#2c668e','#153e64','#9bc6c4','#ac9b8c'];
const depthLabels=['<1 m','1–<2 m','2–<4 m','4–<8 m','≥8 m','Permanent water','Flagged'];
const scores={Rangpur:[4,1,10,3,0,1],Sylhet:[9,2,2,3,12,1],Barishal:[20,8,3,12,2,6],Khulna:[6,6,2,5,6,9],Rajshahi:[20,2,6,20,4,1],Chattogram:[10,16,1,3,15,12],Dhaka:[16,2,0,9,0,2]};
const themes={
 risk:['Disaster risk index','#e97638'],flood:['Flood depth','#368caa'],drought:['Drought','#b59042'],erosion:['Riverbank erosion','#926049'],
 cyclone:['Cyclone','#866794'],landslide:['Landslide','#876751'],salinity:['Salinity','#609995'],earthquake:['Earthquake','#b55f5a'],
 history:['Flood records','#358899'],cover:['Land cover','#68894d']
};
const scoreIndex={cyclone:1,drought:2,erosion:3,landslide:4,salinity:5};
const st={theme:'risk',years:100,opacity:.86,focus:null,quakeEnd:2026};
const map=L.map('national-map',{zoomSnap:.1,zoomDelta:.6,minZoom:5,maxZoom:13,scrollWheelZoom:false,zoomAnimation:false,preferCanvas:true,maxBounds:[[14,80],[32,102]]});
map.attributionControl.setPrefix(false);
for(const [name,z] of [['offline',180],['surface',330],['streams',385],['outlines',395],['events',420]])map.createPane(name).style.zIndex=z;
L.geoJSON(atlas.neighbours,{pane:'offline',interactive:false,style:{weight:.7,color:'#b7c1af',fillColor:'#e5e9db',fillOpacity:1}}).addTo(map);
const nation=L.geoJSON(atlas.regions,{pane:'offline',interactive:false,style:{fillColor:'#f6f5e7',fillOpacity:1,color:'#8b9b86',weight:1}}).addTo(map);
const fit=()=>map.fitBounds(nation.getBounds(),{padding:[13,13],animate:false});fit();el('home').onclick=fit;
L.control.scale({imperial:false}).addTo(map);
const overlay=L.layerGroup().addTo(map);
const rivers=L.geoJSON(data.rivers,{pane:'streams',style:f=>({color:'#3b8196',weight:f.properties.scalerank<5?2.3:1.2,opacity:.85})}).bindTooltip(f=>esc(f.feature.properties.name||'River centre line'));
el('rivers').onchange=()=>el('rivers').checked?rivers.addTo(map):rivers.remove();
let tileLayer=null, tileError=false;
const baseUrls={osm:['https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png','© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · © <a href="https://carto.com/attributions">CARTO</a>'],imagery:['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}','Imagery © Esri, Maxar, Earthstar Geographics &amp; the GIS User Community']};
function setBase(){
  if(tileLayer)tileLayer.remove();
  tileLayer=null;tileError=false;
  const choice=el('base').value;
  if(choice!=='local'){
    const [url,credit]=baseUrls[choice],t=L.tileLayer(url,{attribution:credit,maxZoom:19});tileLayer=t;
    t.on('tileerror',()=>{if(tileLayer===t){tileError=true;status()}}).addTo(map);
  }
  status();
}
el('base').value=location.protocol==='file:'?'local':'osm';el('base').onchange=setBase;
function status(){el('map-status').textContent=tileError?'Some online basemap tiles are unavailable. The bundled atlas remains visible underneath.':'Select a mapped feature for details. National extent restores the full country view.'}
const [xmin,ymin,xmax,ymax]=atlas.extent3857, proj=L.Projection.SphericalMercator;
const bounds=L.latLngBounds(proj.unproject(L.point(xmin,ymin)),proj.unproject(L.point(xmax,ymax)));
function popup(layer,title,body){layer.bindPopup('<strong>'+esc(title)+'</strong><br>'+esc(body))}
function legend(title,colors,labels){
  el('map-legend').innerHTML='<strong>'+esc(title)+'</strong>'+labels.map((s,i)=>'<span class="key"><i style="background:'+colors[i]+'"></i>'+esc(s)+'</span>').join('');
}
function card(type,title,text,link='',label=''){
  el('card-type').textContent=type;el('card-title').textContent=title;el('card-text').textContent=text;
  el('card-action').replaceChildren();
  if(link){const a=document.createElement('a');a.href=link;a.textContent=label;el('card-action').append(a)}
}
function reading(title,text,items=[]){
  el('reading-title').textContent=title;el('reading-text').textContent=text;
  el('bars').innerHTML=items.map(([a,b,c])=>'<div class="bar" style="border-color:'+c+'"><b>'+esc(a)+'</b><span>'+esc(b)+'</span></div>').join('');
}
function layers(collection,style,select,tip){
  return L.geoJSON(collection,{pane:'surface',style,onEachFeature:(f,l)=>{
    l.bindTooltip(esc(tip(f)),{sticky:true});l.on('click',()=>select(f));
  }}).addTo(overlay);
}
function risk(){
  const show=f=>{const p=f.properties;card('District risk',p.name,riskNames[p.risk-1]+' · class '+p.risk+' of 5. Transcribed from the supplied national map.','../inputs/risk-reference.webp','View the original legend ↗')};
  layers(data.districts,f=>({color:'#fff5dd',weight:.85,fillColor:riskColors[f.properties.risk-1],fillOpacity:st.opacity}),show,f=>f.properties.name+' · '+riskNames[f.properties.risk-1]);
  legend('Disaster Risk Index',riskColors,riskNames);
  card('District assessment','64 districts','Select a district to inspect its mapped class. Darker orange indicates higher relative risk.');
  reading('Districts by risk class','Each district counts once. Classes reproduce the supplied risk map; numeric scores and breakpoints were unavailable.',riskNames.map((s,i)=>[data.districts.features.filter(f=>f.properties.risk===i+1).length,s,riskColors[i]]));
}
function severity(){
  const key=scoreIndex[st.theme],name=themes[st.theme][0],value=f=>scores[f.properties.name]?.[key];
  const color=n=>n===undefined?'#bcbfb7':scoreColors[n===0?0:n<=3?1:n<=7?2:n<=12?3:4];
  const describe=f=>{const v=value(f);return v===undefined?'No score in poster':v+' / 20'};
  layers(atlas.regions,f=>({color:'white',weight:1,fillColor:color(value(f)),fillOpacity:st.opacity}),
    f=>card('Division severity',f.properties.name,name+' · '+describe(f)),f=>f.properties.name+' · '+describe(f));
  legend('Poster score',[...scoreColors,'#bcbfb7'],[...scoreLabels,'No data']);
  card('Poster comparison',name+' severity','Select a division to see the original score. Grey marks Mymensingh, which the source chart omits.');
  reading('Severity across divisions','Scores come from the supplied poster. Their units are index points. They do not estimate event frequency or return period.',
   Object.entries(scores).sort((a,b)=>b[1][key]-a[1][key]).map(([n,s])=>[s[key],n,color(s[key])]));
}
const floodCache=new Map();
let paintVersion=0;
async function depth(){
  const version=paintVersion;
  const rp=el('rp').value;
  legend('Water depth',depthColors,depthLabels);
  card('Modelled river flood',rp+'-year scenario',(100/rp)+'% annual chance of exceedance at a location. Open the scenario analysis for exposure by division.','flood.html?rp='+rp,'Explore residents and crop losses →');
  reading('Modelled river inundation','JRC GloFAS v2.1.2 provides depth scenarios. Local return levels across the country represent different possible floods. The detailed analysis uses the approximately 90 m grid.');
  if(!floodCache.has(rp))floodCache.set(rp,(async()=>{
    const img=new Image();img.src=atlas.periods[rp].image;await img.decode();
    const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
    const ctx=c.getContext('2d');ctx.drawImage(img,0,0);const im=ctx.getImageData(0,0,c.width,c.height),pixels=im.data;
    const codes=new Uint8Array(c.width*c.height);
    const rgb=depthColors.map(h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)));
    for(let i=0;i<codes.length;i++){const j=4*i;codes[i]=pixels[j];const k=codes[i]%8;if(k)pixels.set([...rgb[k-1],255],j);else pixels[j+3]=0}
    ctx.putImageData(im,0,0);return {url:c.toDataURL(),codes,w:c.width,h:c.height};
  })());
  try{const r=await floodCache.get(rp);if(version!==paintVersion||st.theme!=='flood'||el('rp').value!==rp)return;
    const img=L.imageOverlay(r.url,bounds,{pane:'surface',opacity:st.opacity,interactive:true}).addTo(overlay);
    img.on('click',e=>{const p=proj.project(e.latlng),x=Math.floor((p.x-xmin)/(xmax-xmin)*r.w),y=Math.floor((ymax-p.y)/(ymax-ymin)*r.h);
      const n=(x>=0&&y>=0&&x<r.w&&y<r.h)?r.codes[y*r.w+x]:0;
      const label=n?atlas.classes[n%8]:'Outside the mapped boundary';
      L.popup().setLatLng(e.latlng).setContent(esc(label)+' · RP'+rp).openOn(map);});
  }catch{el('map-status').textContent='Depth overview could not load.'}
}
const yearEnd=()=>st.theme==='earthquake'?st.quakeEnd:2026;
const inWindow=year=>Number(year)>=yearEnd()-st.years+1&&Number(year)<=yearEnd();
const clean=s=>s.toLowerCase().trim();
function visibleFloods(){
  const query=clean(el('search').value);
  return data.floods.filter(e=>inWindow(e.year)&&(!query||clean([e.year,e.id,e.title,...e.points.map(p=>p[0])].join(' ')).includes(query)));
}
function floodHistory(){
  const events=visibleFloods(), selected=events.find(e=>e.id===st.focus);
  const mapped=selected?[selected]:events;
  const groups=new Map();
  for(const e of mapped)for(const [place,y,x] of e.points){
    const key=x.toFixed(3)+','+y.toFixed(3);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push({e,place,x,y});
  }
  let dots=0;
  for(const group of groups.values())for(const [i,{e,place,x,y}] of group.entries()){
    const angle=i*2.39996,rad=group.length===1?0:Math.sqrt(i)*.027;
    const marker=L.circleMarker([y+rad*Math.sin(angle),x+rad*Math.cos(angle)],{pane:'events',radius:selected?5:3.1,weight:.7,color:'#fffcf4',fillColor:'#167784',fillOpacity:st.opacity,opacity:1}).addTo(overlay);
    popup(marker,place,e.year+' · '+e.title+' · '+(e.impact||'Event impact unavailable in this record.'));
    marker.bindTooltip(esc(place)+' · '+e.year);dots++;
  }
  legend('Flood records',['#167784'],['One dot per event–locality report']);
  card('Documented floods',selected?selected.title:events.length+' events',selected?(selected.year+' · '+(selected.impact||'Impact unavailable in this record.')):'Review location and reported impacts in the archive below. Coverage varies by decade.');
  if(selected){const b=document.createElement('button');b.textContent='Show all matching events';b.onclick=()=>{st.focus=null;fit();render()};el('card-action').append(b)}
  else{const a=document.createElement('a');a.href='#archive-panel';a.textContent='Browse event records ↓';el('card-action').append(a)}
  reading('Documented flood locations','Repeated localities are spread slightly to reveal individual reports. Country-only reports stay in the table. Dot density reflects reporting coverage and administrative scale.',[[events.length,'Matching events','#297985'],[dots,'Visible location reports','#62a598'],[events.filter(e=>e.impact).length,'With impact notes','#b18759']]);
  el('archive-count').textContent=events.length+' documented events · '+(yearEnd()-st.years+1)+'–'+yearEnd()+'. Impact figures refer to the geography stated by each source.';
  el('ledger').replaceChildren();
  for(const e of events){
    const r=document.createElement('tr');r.innerHTML='<td>'+e.year+'</td><td><button>'+esc(e.title==='Recorded flood'?e.title+' · '+e.id:e.title)+'</button></td><td>'+esc(e.points.map(p=>p[0]).join(', ')||'Country-level record')+'</td><td>'+esc(e.impact||'Unavailable in source record')+'</td><td><a href="'+esc(e.url||'https://doi.org/10.7910/DVN/7UW1YK')+'">'+esc(e.source)+' ↗</a></td>';
    r.querySelector('button').onclick=()=>{st.focus=e.id;render();if(e.points.length)map.fitBounds(L.latLngBounds(e.points.map(p=>[p[1],p[2]])),{padding:[35,35],maxZoom:9});else fit();el('national-map').scrollIntoView({block:'center'})};
    el('ledger').append(r);
  }
  if(!events.length)el('ledger').innerHTML='<tr><td colspan="5">No matching records for this search and window.</td></tr>';
}
function historicalHazard(){
  const rows=data.otherRecords.filter(r=>r[0]===st.theme&&inWindow(r[2]));
  const name=themes[st.theme][0],color=themes[st.theme][1];
  for(const [,id,year,place,y,x] of rows){
    const dot=L.circleMarker([y,x],{pane:'events',radius:5,weight:1,color:'white',fillColor:color,fillOpacity:st.opacity}).addTo(overlay);
    popup(dot,place,year+' · '+name+' · GDIS '+id);
  }
  const count=new Set(rows.map(r=>r[1])).size;
  card('GDIS historical records',count+' recorded events',rows.length+' administrative location reports in the selected window. Source coverage ends in 2018.');
  legend('Location report',[color],['Reported administrative unit']);
  reading(name+' event locations','Each marker represents an administrative location linked to a GDIS disaster record. Sparse reporting limits comparisons. An empty window means no matching entries in the available archive.');
}
function storms(){
  const rows=data.storms.filter(r=>inWindow(r[1].slice(0,4)));
  for(const [sid,start,end,name,coords] of rows){
    const line=L.polyline(coords,{pane:'events',color:'#705080',weight:2,opacity:st.opacity*.72}).addTo(overlay);
    popup(line,name==='NOT_NAMED'?'Unnamed system':name,start+' to '+end+' · '+sid);line.bindTooltip(esc(name)+' · '+start.slice(0,4));
  }
  card('NOAA IBTrACS',rows.length+' tracks','North Indian Ocean tropical systems whose paths intersect Bangladesh. Select a line for its name, dates and storm ID.');
  legend('Historical track',['#705080'],['Tropical system path']);
  reading('Cyclone track archive','Window inclusion uses the first observation year. Each system is counted once. Earlier observations are less complete. Tracks show storm centres and include tropical depressions.');
}
function earthquake(){
  const rows=data.quakes.filter(r=>inWindow(r[0].slice(0,4)));
  for(const [date,x,y,mag,dep,url] of rows){
    const mark=L.circleMarker([y,x],{pane:'events',radius:2+(mag-3)*2,color:'#974a47',weight:.9,fillColor:'#cb756c',fillOpacity:st.opacity}).addTo(overlay);
    mark.bindPopup('<strong>M '+mag+' earthquake</strong><br>'+date+' · '+dep+' km deep<br><a href="'+esc(url)+'">USGS event ↗</a>');
  }
  card('USGS earthquake catalogue',rows.length+' epicentres','Magnitude 4 and above, inside Bangladesh. Marker size increases with magnitude. Catalogue depth is in kilometres.');
  const b=document.createElement('button');b.textContent='Refresh earthquake records ↻';b.onclick=refreshQuakes;el('card-action').append(b);
  legend('Earthquakes',['#cb756c'],['Epicentre · larger symbol = larger magnitude']);
  reading('Instrumental earthquake record','Counts refer to epicentres inside the country. Shaking from earthquakes in neighbouring countries can also affect Bangladesh. Recent small events are better detected than older ones.',
   [[rows.length,'Recorded earthquakes','#bd6a60'],[rows.length?Math.max(...rows.map(r=>r[3])).toFixed(1):'—','Largest magnitude','#925750']]);
}
function insideRing(x,y,r){
  let inside=false;
  for(let i=0,j=r.length-1;i<r.length;j=i++){const [xi,yi]=r[i],[xj,yj]=r[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside}
  return inside;
}
async function refreshQuakes(){
  const btn=el('card-action').querySelector('button');btn.disabled=true;btn.textContent='Checking USGS…';
  try{
    const today=new Date(),u=new URL('https://earthquake.usgs.gov/fdsnws/event/1/query');
    u.search=new URLSearchParams({format:'geojson',starttime:'1927-01-01',endtime:today.toISOString(),minlatitude:20.5,maxlatitude:26.7,minlongitude:88,maxlongitude:92.8,minmagnitude:4,eventtype:'earthquake'});
    const res=await fetch(u,{signal:AbortSignal.timeout(20000)});if(!res.ok)throw Error();
    const fc=await res.json();if(!Array.isArray(fc.features))throw Error();
    const polys=data.districts.features.flatMap(f=>f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates);
    const result=[];
    for(const f of fc.features){const [x,y,d]=f.geometry.coordinates,p=f.properties;if(polys.some(poly=>insideRing(x,y,poly[0])&&!poly.slice(1).some(r=>insideRing(x,y,r))))result.push([new Date(p.time).toISOString().slice(0,10),x,y,p.mag,d,p.url])}
    data.quakes=result;st.quakeEnd=today.getUTCFullYear();if(st.theme==='earthquake'){render();el('map-status').textContent='USGS catalogue refreshed through '+today.toISOString().slice(0,10)+'.'}
  }catch{if(st.theme==='earthquake'){el('map-status').textContent='USGS refresh unavailable. Showing the loaded catalogue.';btn.disabled=false;btn.textContent='Retry earthquake refresh ↻'}}
}
function render(){
  paintVersion++;overlay.clearLayers();map.closePopup();
  const t=st.theme, supportsRecords=['drought','landslide'].includes(t);
  const localRecords=supportsRecords && el('hazard-evidence').value==='record';
  const isScore=t in scoreIndex && !localRecords && (t!=='cyclone'||el('storm-mode').value==='score');
  el('evidence-mode').hidden=!supportsRecords;el('mobile-layer').value=t;
  const historic=localRecords||t==='earthquake'||t==='history'||(t==='cyclone'&&!isScore);
  el('period-control').hidden=t!=='flood';el('cyclone-mode').hidden=t!=='cyclone';el('years-control').hidden=!historic;
  el('archive-panel').hidden=t!=='history';
  el('map-title').textContent=themes[t][0];el('map-type').textContent=t==='risk'?'Composite district assessment':isScore?'Division severity':historic?'Historical observations':t==='cover'?'Satellite land classification':'Modelled hazard';
  el('range-label').textContent=(yearEnd()-st.years+1)+'–'+yearEnd()+' · calendar years';
  for(const b of el('layer-list').children)b.setAttribute('aria-pressed',String(b.dataset.theme===t));
  for(const b of el('window-buttons').children)b.setAttribute('aria-pressed',String(+b.value===st.years));
  if(localRecords)historicalHazard();else if(isScore)severity();else if(t==='risk')risk();else if(t==='flood')depth();else if(t==='history')floodHistory();else if(t==='earthquake')earthquake();else if(t==='cyclone')storms();
  else{
    L.imageOverlay('data/landcover.png',bounds,{pane:'surface',opacity:st.opacity}).addTo(overlay);
    legend('WorldCover 2021',wcColors,wcLabels);card('ESA WorldCover','Land use & land cover','10 m source classification, displayed at 300 projected metres. Use the flood analysis to compare cropland exposure.','flood.html','Open cropland analysis →');
    reading('Land cover in the delta','Cropland, open water, herbaceous wetlands and mangroves are separate satellite-derived classes. The map shows a 2021 baseline.');
  }
}
function selectTheme(t){st.theme=t;st.focus=null;fit();render();status()}
for(const [key,[name,color]] of Object.entries(themes)){
  el('mobile-layer').add(new Option(name,key));
  const b=document.createElement('button');b.className='layer-button';b.dataset.theme=key;b.innerHTML='<i style="background:'+color+'"></i>'+name;
  b.onclick=()=>{selectTheme(key);history.replaceState(null,'','#'+key)};el('layer-list').append(b);
}
for(const n of [5,10,25,50,100]){const b=document.createElement('button');b.value=n;b.textContent=n+' yr';b.onclick=()=>{st.years=n;st.focus=null;render()};el('window-buttons').append(b)}
el('mobile-layer').onchange=()=>{const t=el('mobile-layer').value;selectTheme(t);history.replaceState(null,'','#'+t)};
el('hazard-evidence').onchange=render;
el('search').oninput=()=>{st.focus=null;render()};el('rp').onchange=render;el('storm-mode').onchange=render;
el('opacity').onchange=()=>{st.opacity=+el('opacity').value/100;render()};
el('about').onclick=el('foot-about').onclick=()=>el('methods').showModal();
window.addEventListener('hashchange',()=>{const t=location.hash.slice(1);if(t in themes){selectTheme(t);el('national-map').scrollIntoView({block:'center'})}});
for(const a of document.querySelectorAll('a[href="#history"]'))a.onclick=()=>{if(location.hash==='#history'){selectTheme('history');el('archive-panel').scrollIntoView()}};
new ResizeObserver(()=>map.invalidateSize()).observe(el('national-map'));
setBase();selectTheme(location.hash.slice(1) in themes?location.hash.slice(1):'risk');
