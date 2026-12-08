'use strict';
const atlas = window.ATLAS;
const $ = id => document.getElementById(id);
const state = { period: 100, region: 0, threshold: 1 };
const requestedPeriod=Number(new URLSearchParams(location.search).get('rp'));
if ([10,100,500].includes(requestedPeriod))state.period=requestedPeriod;
const names = ['Bangladesh', ...atlas.regions.features.map(f => f.properties.name)];
const colors = ['#efeedd','#b6dce1','#80bbd0','#4b95b6','#2c668e','#153e64','#9bc6c4','#ac9b8c'];
const shortClasses = ['No mapped flood','<1','1–<2','2–<4','4–<8','8+','Permanent water','Flagged'];
const thresholds = ['','any positive depth','≥1 m','≥2 m','≥4 m','≥8 m'];
const numeric = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1});
const rgb = colors.map(h => [1,3,5].map(i=>parseInt(h.slice(i,i+2),16)));
const map = L.map('map',{zoomControl:false,attributionControl:false,zoomSnap:0.1,zoomDelta:.6,minZoom:5,maxZoom:12,
  maxBounds:[[16,83],[30,99]],maxBoundsViscosity:1,scrollWheelZoom:false,zoomAnimation:false,fadeAnimation:false});
for (const [pane,z] of [['context',200],['grid',230],['raster',300],['boundaries',390],['labels',450]]) {
  map.createPane(pane).style.zIndex=z;
}
L.geoJSON(atlas.neighbours,{pane:'context',interactive:false,style:{fillColor:'#e7eadb',fillOpacity:1,color:'#b9c3b4',weight:.8}}).addTo(map);
const regions = L.geoJSON(atlas.regions,{pane:'boundaries',interactive:false,style:{weight:.8,color:'#838f73',fill:false}}).addTo(map);
const byId = {};
regions.eachLayer(layer=>byId[layer.feature.properties.id]=layer);
for(let x=84;x<=97;x+=2) L.polyline([[17,x],[30,x]],{pane:'grid',interactive:false,color:'#8b9b8e',opacity:.23,weight:1,dashArray:'2 5'}).addTo(map);
for(let y=18;y<=30;y+=2) L.polyline([[y,83],[y,99]],{pane:'grid',interactive:false,color:'#8b9b8e',opacity:.23,weight:1,dashArray:'2 5'}).addTo(map);
L.control.scale({position:'bottomleft',imperial:false,maxWidth:70}).addTo(map);
const places = [
  ['Dhaka',23.81,90.41,'place'],['Rangpur',25.75,89.25,'place'],['Sylhet',24.89,91.87,'place'],
  ['Khulna',22.82,89.54,'place'],['Chattogram',22.36,91.81,'place'],['Rajshahi',24.37,88.60,'place'],
  ['Jamuna',24.92,89.63,'water-label'],['Padma',23.36,90.08,'water-label'],['Bay of Bengal',20.85,89.15,'water-label sea'],
  ['INDIA',25.0,87.48,'context-label'],['INDIA',24.1,92.9,'context-label'],['MYANMAR',21.3,93.15,'context-label']
];
for (const [name,lat,lon,cls] of places) {
  L.marker([lat,lon],{pane:'labels',interactive:false,keyboard:false,icon:L.divIcon({className:cls,html:'<span>'+name+'</span>',iconSize:[1,1],iconAnchor:[2,7]})}).addTo(map);
}
function fit(){
  const target=state.region?byId[state.region]:regions;
  map.fitBounds(target.getBounds(),{padding:[16,16],animate:false});
}
fit();
new ResizeObserver(()=>{map.invalidateSize();fit()}).observe($('map'));
$('plus').onclick=()=>map.zoomIn();
$('minus').onclick=()=>map.zoomOut();
$('fit').onclick=fit;

const [xmin,ymin,xmax,ymax]=atlas.extent3857;
const projection=L.Projection.SphericalMercator;
const bounds=L.latLngBounds(projection.unproject(L.point(xmin,ymin)),projection.unproject(L.point(xmax,ymax)));
let overlay, renderToken=0, active=null;
const rasters=new Map();
async function loadRaster(period){
  if(!rasters.has(period)){
    rasters.set(period,(async()=>{
      const img=new Image();
      img.src=atlas.periods[period].image;
      await img.decode();
      const canvas=document.createElement('canvas');
      canvas.width=img.width;canvas.height=img.height;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(img,0,0);
      const rgba=ctx.getImageData(0,0,img.width,img.height).data;
      const cells=new Uint8Array(img.width*img.height);
      for(let i=0;i<cells.length;i++)cells[i]=rgba[4*i];
      return {cells,width:img.width,height:img.height};
    })());
  }
  return rasters.get(period);
}
async function paint(){
  const token=++renderToken;
  map.closePopup();
  active=null;
  try{
    const raster=await loadRaster(state.period);
    if(token!==renderToken)return;
    const canvas=document.createElement('canvas');canvas.width=raster.width;canvas.height=raster.height;
    const ctx=canvas.getContext('2d');
    const pixels=ctx.createImageData(canvas.width,canvas.height);
    const lookup=new Uint8Array(256*4);
    for(let d=1;d<names.length;d++){
      for(let k=0;k<8;k++){
        const pos=(d*8+k)*4;
        const hidden=(k>0 && k<state.threshold) || (state.region && d!==state.region);
        const color=hidden?rgb[0]:rgb[k];
        lookup.set([...color,255],pos);
      }
    }
    const packed=new Uint32Array(lookup.buffer);
    const output=new Uint32Array(pixels.data.buffer);
    for(let i=0;i<raster.cells.length;i++)output[i]=packed[raster.cells[i]];
    ctx.putImageData(pixels,0,0);
    // Leaflet accepts an HTML image, so render once without remote tiles.
    const img=new Image();img.src=canvas.toDataURL();await img.decode();
    if(token!==renderToken)return;
    if(overlay)map.removeLayer(overlay);
    overlay=L.imageOverlay(img,bounds,{pane:'raster',interactive:false,alt:'Modelled flood depth by class'}).addTo(map);
    active=raster;
  }catch(e){
    if(token===renderToken){if(overlay)map.removeLayer(overlay);$('map-error').hidden=false;}
    console.error(e);
  }
}
map.on('click',e=>{
  if(!active)return;
  const p=projection.project(e.latlng);
  const x=Math.floor((p.x-xmin)/(xmax-xmin)*active.width),y=Math.floor((ymax-p.y)/(ymax-ymin)*active.height);
  const valid=x>=0&&y>=0&&x<active.width&&y<active.height;
  const code=valid?active.cells[y*active.width+x]:0;
  const id=code>>3,k=code%8;
  const text=!id?'Outside the mapped boundary':state.region&&id!==state.region?'Outside selected division':atlas.classes[k]+(k>0&&k<state.threshold?' · below selected threshold':'');
  const title=id?names[id]+' division':'Map point';
  L.popup().setLatLng(e.latlng).setContent('<strong>'+title+'</strong><br>'+text+'<br><small>'+e.latlng.lat.toFixed(3)+'° N, '+e.latlng.lng.toFixed(3)+'° E · RP'+state.period+'</small>').openOn(map);
});
function total(values,from,to){return values.slice(from,to).reduce((a,b)=>a+b,0)}
function stats(id){
  const scenario=atlas.periods[state.period], a=scenario.area[id],p=scenario.people[id];
  const area=total(a,state.threshold,6),people=total(p,state.threshold,6);
  const crop=total(window.CROP_HA[state.period][id],state.threshold,6);
  const valid=$('yield').value!=='' && $('yield').validity.valid;
  const cropLoss=valid ? crop*Number($('planted').value)*Number($('yield').value)*Number($('loss').value) : null;
  return {area,people,crop,cropLoss,share:100*area/total(a,0,6),popShare:100*people/total(p,0,8)};
}
function chooseRegion(id){
  state.region=id;$('region').value=id;fit();refresh();
}
function renderRanks(){
  const field=$('rank').value;
  const list=names.slice(1).map((name,i)=>({name,id:i+1,...stats(i+1)})).sort((a,b)=>b[field]-a[field]);
  $('ranking').replaceChildren();
  for(const item of list){
    const value=field==='area'?numeric.format(item.area)+' km²':field==='share'?item.share.toFixed(1)+'%':compact.format(item.people);
    const button=document.createElement('button');button.className='rank-item';
    button.setAttribute('aria-pressed',String(item.id===state.region));
    button.innerHTML='<div class="rank-top"><strong>'+item.name+'</strong><span>'+value+'</span></div><div class="track"><i style="width:'+(100*item[field]/(list[0][field]||1))+'%"></i></div>';
    button.onclick=()=>{chooseRegion(item.id);$('explorer').scrollIntoView();};
    $('ranking').append(button);
  }
}
function refresh(){
  const s=stats(state.region);
  $('area').innerHTML=numeric.format(s.area)+' <em>km²</em>';
  $('people').textContent=compact.format(s.people);
  $('crop-area').textContent=numeric.format(s.crop)+' ha';
  $('crop-loss').textContent=s.cropLoss===null?'Enter a valid yield':compact.format(s.cropLoss)+' t';
  $('loss-note').textContent='Paddy scenario · '+Number($('planted').value)*100+'% planted · '+$('yield').value+' t/ha · '+Number($('loss').value)*100+'% loss';
  $('area-share').textContent=s.share.toFixed(1)+'% of assessed area';
  $('people-share').textContent=s.popShare.toFixed(1)+'% of projected 2025 residents';
  $('summary-name').textContent=names[state.region]+' · exposure';
  $('scenario-tag').textContent=state.period+'-year flood';
  $('chance').textContent=(100/state.period)+'% annual chance of exceedance.';
  $('comparison-note').textContent=state.period+'-year flood · '+thresholds[state.threshold]+'. Select a division to explore it on the map.';
  for(const b of $('periods').children)b.setAttribute('aria-pressed',String(Number(b.dataset.p)===state.period));
  $('legend').replaceChildren();
  for(let k=1;k<8;k++){
    const key=document.createElement('span');key.className='key'+(k<state.threshold?' off':'');
    key.innerHTML='<i style="background:'+colors[k]+'"></i>'+shortClasses[k];$('legend').append(key);
  }
  regions.setStyle(feature=>({color:feature.properties.id===state.region?'#335540':'#828d74',weight:feature.properties.id===state.region?2:.7,fill:false}));
  renderRanks();paint();
}
for(let i=1;i<names.length;i++)$('region').add(new Option(names[i],i));
$('region').onchange=e=>chooseRegion(Number(e.target.value));
$('threshold').onchange=e=>{state.threshold=Number(e.target.value);refresh()};
$('periods').onclick=e=>{const btn=e.target.closest('button');if(btn){state.period=Number(btn.dataset.p);refresh()}};
$('rank').onchange=renderRanks;
$('download').onclick=()=>{
  const header=['geography','return_period_years','annual_exceedance_pct','minimum_depth','inundated_area_km2','assessed_area_share_pct','projected_exposed_residents_2025','population_share_pct','cropland_ha','rice_planted_fraction','paddy_yield_t_ha','loss_fraction','potential_paddy_loss_t'];
  const ids=state.region?[state.region]:names.map((_,i)=>i);
  const rows=ids.map(id=>{const s=stats(id);return [names[id],state.period,100/state.period,thresholds[state.threshold],s.area.toFixed(3),s.share.toFixed(3),Math.round(s.people),s.popShare.toFixed(3),s.crop.toFixed(3),$('planted').value,$('yield').value,$('loss').value,s.cropLoss===null?'':s.cropLoss.toFixed(2)]});
  const url=URL.createObjectURL(new Blob(['\uFEFF'+[header,...rows].map(row=>row.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download='flood-atlas-'+names[state.region]+'-rp'+state.period+'-depth'+[0,0,1,2,4,8][state.threshold]+'m.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
};
for(const id of ['planted','yield','loss'])$(id).oninput=refresh;
for(const button of document.querySelectorAll('.method'))button.onclick=()=>$('notes').showModal();
refresh();
