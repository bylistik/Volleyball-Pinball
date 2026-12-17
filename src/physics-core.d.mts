export function closestPointOnSegment(px:number,py:number,x1:number,y1:number,x2:number,y2:number):{x:number;y:number;t:number};
export function clampVectorMagnitude(x:number,y:number,max:number):{x:number;y:number};
export function reflectVelocity(vx:number,vy:number,nx:number,ny:number,restitution?:number):{x:number;y:number};
export function circleSegmentContact(px:number,py:number,radius:number,x1:number,y1:number,x2:number,y2:number):{x:number;y:number;nx:number;ny:number;depth:number;t:number}|null;
