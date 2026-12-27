/* eslint-disable @typescript-eslint/no-require-imports -- Transpile TypeScript engine modules in memory. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, path) => module._compile(ts.transpileModule(fs.readFileSync(path, 'utf8'), {
  compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
}).outputText, path);
const {ISO_TIGER_SPRITES, ISO_TIGER_REAR, ISO_PLANT} = require('../src/engine/sprites/isometric.ts');
const {worldObjects, WORLD_ROOM, worldGeometry, roomPoint, tigerRoomPoint, projectIso, ISO_SIZE} = require('../src/engine/world.ts');
const {buildNavGraph} = require('../src/engine/navigation.ts');
const {createInitialTigerState, setDebugTraversalSnapshot} = require('../src/engine/tigerFsm.ts');

for (const [pose, animation] of Object.entries(ISO_TIGER_SPRITES)) {
  assert(animation.frames.length >= 2, pose);
  for (const sprite of animation.frames) {
    assert.equal(sprite.rows.length, sprite.height, pose);
    for (const row of sprite.rows) {
      assert.equal(row.length, sprite.width, pose);
      for (const pixel of row) assert(pixel in sprite.palette, pose);
    }
  }
}
assert(ISO_TIGER_REAR.walk && ISO_TIGER_REAR.jumpUp && ISO_TIGER_REAR.jumpDown);
assert.equal(ISO_PLANT.rows.length, ISO_PLANT.height);
console.log('PASS isometric character grids and directional animation frames');

const nav = buildNavGraph(worldGeometry);
for (const surface of Object.values(nav.surfaces)) {
  for (const hop of surface.connections) {
    const a = roomPoint(hop.from, hop.takeoffPoint), b = roomPoint(hop.to, hop.landingPoint);
    for (const [progress, expected] of [[0, a], [1, b]]) {
      const state = createInitialTigerState(worldGeometry);
      setDebugTraversalSnapshot(state, hop.id, progress, worldGeometry);
      const actual = tigerRoomPoint(state);
      assert.equal(actual.x, expected.x, hop.id);
      assert.equal(actual.depth, expected.depth, hop.id);
      assert.equal(actual.elevation, expected.elevation, hop.id);
      const screen = projectIso(actual.x, actual.depth, actual.elevation);
      assert(screen.x >= 0 && screen.x < ISO_SIZE.width && screen.y >= 0 && screen.y < ISO_SIZE.height);
    }
  }
}
const floor = nav.surfaces.floor;
for (const x of [floor.walkBounds.x, floor.walkBounds.x+floor.walkBounds.width]) {
  for (const depth of [floor.depthRange.far, floor.depthRange.near]) {
    const point = roomPoint('floor', {x, depth, elevation:0});
    assert(point.x > 0 && point.x < WORLD_ROOM.width && point.depth > 0 && point.depth < WORLD_ROOM.depth);
    for (const obj of Object.values(worldObjects)) {
      assert(!(point.x >= obj.x && point.x <= obj.x+obj.width && point.depth >= obj.depth && point.depth <= obj.depth+obj.length));
    }
  }
}
console.log('PASS mapped traversal anchors, room bounds and furniture footprints');

const {buildAlbumVisuals}=require('../src/engine/roomScene.ts');
const {albumAttachment,attachmentBounds,fitsSurface,shelfSurfaces,deskAttachments,shelfDecorations,chairSurface,surfacePoint}=require('../src/engine/world.ts');
const {orderSpatialLayers}=require('../src/engine/isometricDepth.ts');
const metadata=i=>({id:'drive-'+i,title:'Synced album '+i,dateRange:'2026',coverColor:'#9f8070',coverLight:'#d2ad9c',coverDark:'#745544',accentColor:'#f0e5c8',motif:'star'});
for(let count=0;count<=19;count++){
  const albums=Array.from({length:count},(_,i)=>metadata(i));
  for(let start=0;start<Math.max(1,count);start+=6){
    const visuals=buildAlbumVisuals(albums.slice(start,start+6));
    assert.deepEqual(visuals.map(a=>a.id),albums.slice(start,start+6).map(a=>a.id));
    for(const a of visuals){
      const placed=albumAttachment(a),b=attachmentBounds(placed),surface=shelfSurfaces[a.unit][a.shelf];
      assert(fitsSurface(placed),a.id);
      assert.equal(b.elevation,surface.origin.elevation);
      assert(placed.v>0&&placed.v+placed.length<surface.length);
      assert(b.elevation+b.height<=(a.shelf===0?69:37));
    }
  }
}
for(const a of [...Object.values(deskAttachments),...shelfDecorations]){
  assert(fitsSurface(a),a.id);assert.equal(attachmentBounds(a).elevation,a.surface.origin.elevation);
}
const seat=surfacePoint(chairSurface,chairSurface.width/2,chairSurface.length/2);
assert.equal(seat.x,worldObjects.chair.x+worldObjects.chair.width/2);
assert.equal(seat.depth,worldObjects.chair.depth+worldObjects.chair.length/2);
console.log('PASS empty, partial, full and overflow Drive album pages, attachment bounds and rotated seat anchor');
const bounds=(x,depth,elevation,width,length,height)=>({x,depth,elevation,width,length,height});
const layer=(id,b,after=[])=>({id,bounds:b,after,draw(){}});
const ordered=orderSpatialLayers([
  layer('upper',bounds(0,0,8,8,8,2),['book']),
  layer('front',bounds(8,8,0,8,8,16)),
  layer('book',bounds(0,0,2,8,8,6),['board']),
  layer('board',bounds(0,0,0,8,8,2)),
]).map(l=>l.id);
assert(ordered.indexOf('board')<ordered.indexOf('book'));
assert(ordered.indexOf('book')<ordered.indexOf('upper'));
assert(ordered.indexOf('upper')<ordered.indexOf('front'));
console.log('PASS component depth dependencies and foreground ordering');
