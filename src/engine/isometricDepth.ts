import { projectIso, WorldBounds } from './world';

export interface SpatialLayer {
  id: string;
  bounds: WorldBounds;
  after?: string[];
  draw: () => void;
}

function projectedBounds(b:WorldBounds) {
  const points=[
    projectIso(b.x,b.depth+b.length,b.elevation+b.height),
    projectIso(b.x+b.width,b.depth,b.elevation+b.height),
    projectIso(b.x,b.depth,b.elevation+b.height),
    projectIso(b.x+b.width,b.depth+b.length,b.elevation),
  ];
  return {left:Math.min(...points.map(p=>p.x)),right:Math.max(...points.map(p=>p.x)),
    top:Math.min(...points.map(p=>p.y)),bottom:Math.max(...points.map(p=>p.y))};
}
export function cameraDepth(b:WorldBounds) {
  return b.x+b.depth+(b.width+b.length)/2;
}

/** Painter ordering for disjoint volumes that overlap on screen. An axis
 * separation is a valid behind/in-front relation for the (1,1,1) camera ray.
 * Explicit assembly dependencies are installed first, and ambiguous volume
 * overlaps use camera depth as a deterministic fallback.
 */
export function orderSpatialLayers(layers:SpatialLayer[]): SpatialLayer[] {
  const byId=new Map(layers.map(layer=>[layer.id,layer]));
  const edges=new Map(layers.map(layer=>[layer.id,new Set<string>()]));
  function reaches(from:string,to:string,seen=new Set<string>()):boolean {
    if(from===to)return true;
    if(seen.has(from))return false;
    seen.add(from);
    return [...(edges.get(from)??[])].some(next=>reaches(next,to,seen));
  }
  function link(from:string,to:string){
    if(byId.has(from)&&byId.has(to)&&!reaches(to,from))edges.get(from)!.add(to);
  }
  for(const layer of layers)for(const dependency of layer.after??[])link(dependency,layer.id);
  const sorted=[...layers].sort((a,b)=>cameraDepth(a.bounds)-cameraDepth(b.bounds));
  const rects=new Map(sorted.map(layer=>[layer.id,projectedBounds(layer.bounds)]));
  for(let i=0;i<sorted.length;i++)for(let j=i+1;j<sorted.length;j++){
    const a=sorted[i],b=sorted[j],pa=rects.get(a.id)!,pb=rects.get(b.id)!;
    if(pa.right<=pb.left||pb.right<=pa.left||pa.bottom<=pb.top||pb.bottom<=pa.top)continue;
    const x=a.bounds,y=b.bounds;
    const behind=x.x+x.width<=y.x||x.depth+x.length<=y.depth||x.elevation+x.height<=y.elevation;
    const ahead=y.x+y.width<=x.x||y.depth+y.length<=x.depth||y.elevation+y.height<=x.elevation;
    if(behind&&!ahead)link(a.id,b.id);
    if(ahead&&!behind)link(b.id,a.id);
  }
  const indegree=new Map(sorted.map(layer=>[layer.id,0]));
  for(const successors of edges.values())for(const id of successors)indegree.set(id,indegree.get(id)!+1);
  const result:SpatialLayer[]=[];
  while(result.length<sorted.length){
    const next=sorted.find(layer=>indegree.get(layer.id)===0);
    if(!next)break;
    indegree.set(next.id,-1);result.push(next);
    for(const id of edges.get(next.id)!)indegree.set(id,indegree.get(id)!-1);
  }
  return result.length===sorted.length?result:sorted;
}
