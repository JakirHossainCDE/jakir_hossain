'use strict';
map.createPane('riverNetwork').style.zIndex=410;
const streamLines=L.geoJSON(window.MONITOR.rivers,{pane:'riverNetwork',interactive:false,style:{color:'#337d8e',weight:1.6,opacity:.85}});
$('flood-rivers').onchange=()=>$('flood-rivers').checked?streamLines.addTo(map):streamLines.remove();
map.createPane('onlineBasemap').style.zIndex=240;
const credits=L.control.attribution({prefix:false}).addTo(map);
const floodBases={osm:['https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png','© OpenStreetMap contributors · © CARTO'],imagery:['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}','Esri, Maxar, Earthstar Geographics & the GIS User Community']};
let background;
$('flood-base').onchange=()=>{
  if(background)background.remove();
  const choice=floodBases[$('flood-base').value];
  if(choice){background=L.tileLayer(choice[0],{pane:'onlineBasemap',attribution:choice[1]}).addTo(map)}
  map.getPane('raster').style.opacity=choice?'.70':'1';
};
