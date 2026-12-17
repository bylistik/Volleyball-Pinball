import test from 'node:test';
import assert from 'node:assert/strict';
import {closestPointOnSegment,clampVectorMagnitude,reflectVelocity,circleSegmentContact} from '../src/physics-core.mjs';

test('closest point clamps to finite segment endpoints',()=>{
  assert.deepEqual(closestPointOnSegment(12,4,0,0,10,0),{x:10,y:0,t:1});
  assert.deepEqual(closestPointOnSegment(-2,3,0,0,10,0),{x:0,y:0,t:0});
});
test('speed governor preserves direction and caps magnitude',()=>{
  const v=clampVectorMagnitude(600,800,500);
  assert.ok(Math.abs(Math.hypot(v.x,v.y)-500)<1e-9);
  assert.ok(Math.abs(v.x/v.y-.75)<1e-9);
  assert.deepEqual(clampVectorMagnitude(3,4,10),{x:3,y:4});
});
test('restitution reflects only an approaching ball',()=>{
  assert.deepEqual(reflectVelocity(0,100,0,-1,.8),{x:0,y:-80});
  assert.deepEqual(reflectVelocity(0,-100,0,-1,.8),{x:0,y:-100});
});
test('circle-segment contact returns a stable surface normal',()=>{
  const hit=circleSegmentContact(5,3,5,0,0,10,0);
  assert.ok(hit);
  assert.equal(hit.nx,0);
  assert.equal(hit.ny,1);
  assert.equal(hit.depth,2);
  assert.equal(circleSegmentContact(5,8,5,0,0,10,0),null);
});
