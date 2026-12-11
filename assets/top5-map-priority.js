// TOP 5 only: the list owns membership, ranks and tie order.
export function markerPlan(stations, rows, selectedId, fuel, zoom, project, viewport) {
 const order=new Map(rows.map((x,i)=>[x.station.id,i]));
 const priority=s=>order.has(s.id)?order.get(s.id):Infinity;
 const ordered=[...stations].sort((a,b)=>priority(a)-priority(b));
 const modes=fuel.priceModes(ordered,zoom,selectedId,project,viewport);
 // The normal collision selector may already have omitted a ranked quote (or
 // looked for the map's fuel instead of the list's LPG). Retain every target.
 if(fuel.enabled&&zoom>=13)for(const x of rows){modes.add(x.station.id);modes.offsets.set(x.station.id,{x:0,y:0});}
 return {stations:ordered,modes,zIndex(s,chosen,priced){return chosen?1000:order.has(s.id)?900-order.get(s.id):priced?10:1;}};
}
const overlaps=(a,b,gap=6)=>a.left<b.right+gap&&a.right>b.left-gap&&a.top<b.bottom+gap&&a.bottom>b.top-gap;
const shifted=(r,dx,dy)=>({left:r.left+dx,right:r.right+dx,top:r.top+dy,bottom:r.bottom+dy});
const union=rs=>({left:Math.min(...rs.map(r=>r.left)),right:Math.max(...rs.map(r=>r.right)),top:Math.min(...rs.map(r=>r.top)),bottom:Math.max(...rs.map(r=>r.bottom))});
const visible=n=>{if(!n)return false;const r=n.getBoundingClientRect(),s=getComputedStyle(n);return r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden';};
export function layout(map,host,rows) {
 const area=host.getBoundingClientRect();
 if(!area.width||!area.height)return;
 const ranks=new Map(rows.map((x,i)=>[String(x.station.id),i]));
 const all=[...host.querySelectorAll('.pin')];
 const ranked=all.filter(n=>ranks.has(n.dataset.top5StationId)).sort((a,b)=>Number(b.classList.contains('sel'))-Number(a.classList.contains('sel'))||ranks.get(a.dataset.top5StationId)-ranks.get(b.dataset.top5StationId));
 if(!ranked.length)return;
 // Keep controls, the station sheet and NAVER's attribution unobstructed.
 const blocked=[...document.querySelectorAll('#search-section,#stationPanel:not([hidden]),#top5RankOff:not([hidden]),#currentLocationButton:not([hidden]),#map a[href*="naver"],#map .map_copyright,#map .map_logo')].filter(visible).map(n=>n.getBoundingClientRect()).filter(r=>overlaps(r,area,0));
 // The bottom strip also protects SDK attribution before its image has loaded.
 const bounds={left:area.left+22,right:area.right-22,top:area.top+22,bottom:area.bottom-36};
 const accepted=[];
 for(const pin of ranked){
  pin.style.transform='';pin.style.visibility='';
  const priced=pin.classList.contains('price-pin');
  const parts=(priced?[pin.querySelector('.price-bubble'),pin.querySelector('.top5-corner')]:[pin.querySelector('.pin-visual')]).filter(Boolean);
  const box=union(parts.map(n=>n.getBoundingClientRect()));
  if(!Number.isFinite(box.left)||box.right<=area.left||box.left>=area.right||box.bottom<=area.top||box.top>=area.bottom)continue;
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const dx=clamp(box.left,bounds.left,bounds.right-(box.right-box.left))-box.left;
  const dy=clamp(box.top,bounds.top,bounds.bottom-(box.bottom-box.top))-box.top;
  const candidates=[{x:dx,y:dy}];
  // A dense/coincident group needs distinct clickable targets, including when
  // prices are OFF. Search nearest slots; coordinates and SDK zoom stay intact.
  const step=priced?24:18;
  for(let radius=step;radius<=Math.max(area.width,area.height);radius+=step){
   for(let x=-radius;x<=radius;x+=step){candidates.push({x:dx+x,y:dy-radius},{x:dx+x,y:dy+radius});}
   for(let y=-radius+step;y<radius;y+=step)candidates.push({x:dx-radius,y:dy+y},{x:dx+radius,y:dy+y});
  }
  const fits=q=>q.left>=bounds.left&&q.right<=bounds.right&&q.top>=bounds.top&&q.bottom<=bounds.bottom&&!accepted.some(r=>overlaps(q,r))&&!blocked.some(r=>overlaps(q,r));
  const move=candidates.find(p=>fits(shifted(box,p.x,p.y)));
  if(!move)continue;
  pin.style.transform='translate('+move.x+'px,'+move.y+'px)';
  accepted.push(shifted(box,move.x,move.y));
 }
 // The shared name layout ran first. A regular label must yield to any ranked
 // hit target, regardless of its SDK marker's z-index or earlier DOM ordering.
 for(const pin of all){
  const isRanked=ranks.has(pin.dataset.top5StationId);
  if(!isRanked)pin.style.visibility='';
  const bubble=pin.querySelector('.price-bubble');
  if(!isRanked&&bubble&&accepted.some(r=>overlaps(bubble.getBoundingClientRect(),r)))pin.style.visibility='hidden';
  const label=pin.querySelector('b');
  if(label&&pin.classList.contains('label-visible')){
   const r=label.getBoundingClientRect();
   if(accepted.some(b=>overlaps(r,b))||(isRanked&&(r.bottom>bounds.bottom||blocked.some(b=>overlaps(r,b)))))pin.classList.remove('label-visible');
  }
 }
}
