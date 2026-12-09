// GeoNames BD country extract, PPLA and PPLC city locations, CC BY 4.0.
const divisionSeats = [
 [
  "Barishal",
  22.70497,
  90.37013,
  "1336137"
 ],
 [
  "Chattogram",
  22.3384,
  91.83168,
  "1205733"
 ],
 [
  "Dhaka",
  23.7104,
  90.40744,
  "1185241"
 ],
 [
  "Khulna",
  22.80979,
  89.56439,
  "1336135"
 ],
 [
  "Mymensingh",
  24.75636,
  90.40646,
  "1185162"
 ],
 [
  "Rajshahi",
  24.374,
  88.60114,
  "1185128"
 ],
 [
  "Rangpur",
  25.74664,
  89.25166,
  "1185188"
 ],
 [
  "Sylhet",
  24.89904,
  91.87198,
  "1185099"
 ]
];
function addHeadquarters(map, checkbox) {
  const pane = map.createPane('headquarters');
  pane.style.zIndex = 470;
  const group = L.layerGroup();
  for (const [name, lat, lng, id] of divisionSeats) {
    const icon = L.divIcon({className: 'hq-point', html: '<i></i><span>'+name+'</span>', iconSize:[12,12],iconAnchor:[6,6]});
    L.marker([lat,lng], {pane:'headquarters', icon, title:name+' division headquarters', alt:name+' division headquarters'})
      .bindPopup('<strong>'+name+'</strong><br>Division headquarters · city location<br><a href="https://www.geonames.org/'+id+'/">GeoNames gazetteer ↗</a>').addTo(group);
  }
  group.addTo(map);
  checkbox.onchange = () => checkbox.checked ? group.addTo(map) : group.remove();
}
