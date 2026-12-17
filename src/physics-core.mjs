export function closestPointOnSegment(px, py, x1, y1, x2, y2) {
  const dx=x2-x1, dy=y2-y1;
  const lengthSq=dx*dx+dy*dy;
  const t=lengthSq===0?0:Math.max(0,Math.min(1,((px-x1)*dx+(py-y1)*dy)/lengthSq));
  return {x:x1+t*dx,y:y1+t*dy,t};
}
export function clampVectorMagnitude(x,y,max) {
  const speed=Math.hypot(x,y);
  if(speed<=max||speed===0)return {x,y};
  const scale=max/speed;
  return {x:x*scale,y:y*scale};
}
export function reflectVelocity(vx,vy,nx,ny,restitution=1) {
  const dot=vx*nx+vy*ny;
  if(dot>=0)return {x:vx,y:vy};
  const impulse=(1+restitution)*dot;
  return {x:vx-impulse*nx,y:vy-impulse*ny};
}
export function circleSegmentContact(px,py,radius,x1,y1,x2,y2) {
  const closest=closestPointOnSegment(px,py,x1,y1,x2,y2);
  const dx=px-closest.x,dy=py-closest.y;
  const distance=Math.hypot(dx,dy);
  if(distance>=radius||distance===0)return null;
  return {x:closest.x,y:closest.y,nx:dx/distance,ny:dy/distance,depth:radius-distance,t:closest.t};
}
