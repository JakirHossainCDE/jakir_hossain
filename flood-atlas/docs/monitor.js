'use strict';
const data=window.MONITOR, atlas=window.ATLAS, el=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const riskColors=['#f8d2b3','#fbc99a','#f9aa62','#f9984c','#eb5b1e'];
const riskNames=['Very low','Low','Moderate','High','Very high'];
const wcColors=['#347a4b','#b29b52','#bbcf7f','#e2b65f','#b75355','#c0bdb3','#e8f1ff','#4c95ba','#84bdb3','#226f66','#c5bd83'];
const wcLabels=['Trees','Shrubland','Grassland','Cropland','Built-up','Bare','Snow/ice','Water','Wetland','Mangroves','Moss/lichen'];
const themes = {
  risk:['Disaster risk index','#e97638'], flood:['Flood','#2277a3'], drought:['Drought','#a76e1a'],
  erosion:['Riverbank erosion','#926049'], landslide:['Landslide','#876751'], salinity:['Salinity','#43898f'],
  earthquake:['Earthquake','#995577'], cover:['Land cover','#68894d']
};
const palettes = {
  flood:['#e4f1f5','#b4d8e6','#74b1cc','#3682a5','#174f74'],
  drought:['#fff0c7','#efd593','#d8ac5e','#b67c33','#804615'],
  erosion:['#f5eadd','#dfc8ae','#c39c79','#98694a','#603c2b'],
  landslide:['#f4ebde','#e0cba6','#c4a16e','#98713e','#664921'],
  salinity:['#e3f2ef','#b3dbd4','#79b8b2','#3f8d8a','#175953'],
  earthquake:['#f4e8f0','#dec5d8','#c397b7','#9e6794','#663e6b']
};
const scores = window.DISTRICT_INDICATORS;
const noScore = '#bfc3c0';
const intervals = ['0–<2','2–<4','4–<6','6–<8','8–10'];
const band = value => Math.min(4, Math.floor(value / 2));
let districtShapes;
const st={theme:'risk',years:100,opacity:.86,focus:null,quakeEnd:2026};
const map=L.map('national-map',{zoomSnap:.1,zoomDelta:.6,minZoom:5,maxZoom:13,scrollWheelZoom:false,zoomAnimation:false,preferCanvas:true,maxBounds:[[14,80],[32,102]]});
map.attributionControl.setPrefix(false);
for(const [name,z] of [['offline',180],['surface',330],['streams',385],['outlines',395],['events',420]])map.createPane(name).style.zIndex=z;
L.geoJSON(atlas.neighbours,{pane:'offline',interactive:false,style:{weight:.7,color:'#b7c1af',fillColor:'#e5e9db',fillOpacity:1}}).addTo(map);
const nation=L.geoJSON(atlas.regions,{pane:'offline',interactive:false,style:{fillColor:'#f6f5e7',fillOpacity:1,color:'#8b9b86',weight:1}}).addTo(map);
const fit=()=>map.fitBounds(nation.getBounds(),{padding:[13,13],animate:false});fit();el('home').onclick=()=>{el('district').value='';fit();render()};
addHeadquarters(map, el('hq'));
L.control.scale({imperial:false}).addTo(map);
const overlay=L.layerGroup().addTo(map);
const rivers=L.geoJSON(data.rivers,{pane:'streams',style:f=>({color:'#3b8196',weight:f.properties.scalerank<5?2.3:1.2,opacity:.85})}).bindTooltip(f=>esc(f.feature.properties.name||'River centre line'));
el('rivers').onchange=()=>el('rivers').checked?rivers.addTo(map):rivers.remove();
let tileLayer=null, tileError=false;
const baseUrls={imagery:['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}','Imagery © Esri, Maxar, Earthstar Geographics &amp; the GIS User Community']};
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
el('base').value='local';el('base').onchange=setBase;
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
function drawDistrictScores(){
  const composite = st.theme === 'risk';
  const theme = st.theme;
  const title = themes[theme][0];
  const colors = composite ? riskColors : palettes[theme];
  const labels = composite ? riskNames : intervals;
  const values = f => composite ? f.properties.risk : scores[f.properties.name][theme];
  const bucket = v => composite ? v-1 : band(v);
  const describe = v => v == null ? 'No numeric score' : composite ? riskNames[v-1] : v.toFixed(1)+' / 10';
  function show(f) {
    const key = f.properties.name, row = scores[key];
    const value = values(f);
    el('district').value = key;
    card(row.division+' division', row.district, title+' · '+describe(value)+(composite?' · supplied map.':' · INFORM Bangladesh 2022.'),
      theme==='flood'?'flood.html':'', 'Open flood depth and exposure →');
    districtShapes.setStyle(style);
  }
  function style(f) {
    const v = values(f), selected = f.properties.name === el('district').value;
    return {weight:selected?2.8:.85,color:selected?'#193b39':'#fff9e9',fillColor:v==null?noScore:colors[bucket(v)],fillOpacity:st.opacity};
  }
  districtShapes = layers(data.districts,style,show,f=>scores[f.properties.name].district+' · '+describe(values(f)));
  const counts = Array(6).fill(0);
  data.districts.features.forEach(f=>{const v=values(f);counts[v==null?5:bucket(v)]++});
  const labelList = counts[5] ? [...labels,'No numeric score'] : labels;
  const colorList = counts[5] ? [...colors,noScore] : colors;
  legend(composite?'Disaster Risk Index':'INFORM score · 0–10',colorList,labelList);
  const detail = composite ? 'Select a district to see its class from the supplied national risk map.'
    : theme==='earthquake' ? 'INFORM applies one national score of 9.2 to all districts. Choose Recorded events to see USGS epicentres.'
    : theme==='erosion' ? '33 districts have numeric scores. Grey districts have no numeric score in the source workbook.'
    : 'Select a district to inspect its '+title.toLowerCase()+' score and division.';
  const selected = data.districts.features.find(f=>f.properties.name===el('district').value);
  if(selected) show(selected);
  else card(composite?'Composite assessment':'District assessment · 2022','64 districts',detail,
    theme==='flood'?'flood.html':'','Open flood depth and exposure →');
  reading('Districts by '+(composite?'risk class':'score range'),composite?'Counts follow the five classes in the supplied map.':
    detail+' Scores use five equal display intervals.',labelList.map((label,i)=>[counts[i],label,colorList[i]]));
}
const yearEnd=()=>st.theme==='earthquake'?st.quakeEnd:2026;
const inWindow=year=>Number(year)>=yearEnd()-st.years+1&&Number(year)<=yearEnd();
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
  overlay.clearLayers();map.closePopup();
  const t=st.theme, supportsRecords=['drought','landslide','earthquake'].includes(t);
  const historic=supportsRecords && el('hazard-evidence').value==='record';
  el('evidence-mode').hidden=!supportsRecords;
  el('years-control').hidden=!historic;
  el('district-control').hidden=historic || t==='cover';
  el('mobile-layer').value=t;
  el('map-title').textContent=themes[t][0];
  el('map-type').textContent=t==='risk'?'Composite district assessment':historic?'Historical observations':t==='cover'?'Satellite land classification':'District hazard score · INFORM 2022';
  el('range-label').textContent=(yearEnd()-st.years+1)+'–'+yearEnd()+' · calendar years';
  for(const b of el('layer-list').children)b.setAttribute('aria-pressed',String(b.dataset.theme===t));
  for(const b of el('window-buttons').children)b.setAttribute('aria-pressed',String(+b.value===st.years));
  if(historic && t==='earthquake')earthquake();
  else if(historic)historicalHazard();
  else if(t!=='cover')drawDistrictScores();
  else{
    L.imageOverlay('data/landcover.png',bounds,{pane:'surface',opacity:st.opacity}).addTo(overlay);
    legend('WorldCover 2021',wcColors,wcLabels);card('ESA WorldCover','Land use & land cover','10 m source classification, displayed at 300 projected metres. Use the flood analysis to compare cropland exposure.','flood.html','Open cropland analysis →');
    reading('Land cover in the delta','Cropland, open water, herbaceous wetlands and mangroves are separate satellite-derived classes. The map shows a 2021 baseline.');
  }
}
function selectTheme(t){st.theme=t;el('hazard-evidence').value='score';el('district').value='';fit();render();status()}
for(const [key,[name,color]] of Object.entries(themes)){
  el('mobile-layer').add(new Option(name,key));
  const b=document.createElement('button');b.className='layer-button';b.dataset.theme=key;b.innerHTML='<i style="background:'+color+'"></i>'+name;
  b.onclick=()=>{selectTheme(key);history.replaceState(null,'','#'+key)};el('layer-list').append(b);
}
for(const n of [5,10,25,50,100]){const b=document.createElement('button');b.value=n;b.textContent=n+' yr';b.onclick=()=>{st.years=n;st.focus=null;render()};el('window-buttons').append(b)}
el('mobile-layer').onchange=()=>{const t=el('mobile-layer').value;selectTheme(t);history.replaceState(null,'','#'+t)};
el('hazard-evidence').onchange=()=>{el('district').value='';fit();render()};
for(const [id,row] of Object.entries(scores).sort((a,b)=>a[1].district.localeCompare(b[1].district))) {
  el('district').add(new Option(row.district,id));
}
el('district').onchange=()=>{
  const id=el('district').value;
  render();
  if(!id) return fit();
  const shape=districtShapes.getLayers().find(l=>l.feature.properties.name===id);
  if(shape)map.fitBounds(shape.getBounds(),{padding:[24,24],maxZoom:9,animate:false});
};

el('opacity').onchange=()=>{st.opacity=+el('opacity').value/100;render()};
el('about').onclick=el('foot-about').onclick=()=>el('methods').showModal();
window.addEventListener('hashchange',()=>{const t=location.hash.slice(1);if(t in themes){selectTheme(t);el('national-map').scrollIntoView({block:'center'})}});

new ResizeObserver(()=>map.invalidateSize()).observe(el('national-map'));
setBase();selectTheme(location.hash.slice(1) in themes?location.hash.slice(1):'risk');
