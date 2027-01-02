// The index streams run along the road. Keep a small conservative box
// around each group of whole triangles, including the transition fans,
// after meshing and before releasing the CPU copy of the vertex data.
import * as T from '../vendor/engine.mjs';

export const reflectionReach = 132;

export class Spans {
  constructor(geometry, start, count, triangles) {
    const stride = 3 * triangles;
    const indices = geometry.index.array,
      positions = geometry.attributes.position.array;
    this.start = start;
    this.end = start + count;
    this.stride = stride;
    this.boxes = [];
    const point = new T.Vector3();
    for (let at = start; at < this.end; at += stride) {
      const stop = Math.min(at + stride, this.end);
      const box = new T.Box3();
      for (let i = at; i < stop; i++) box.expandByPoint(point.fromArray(positions, indices[i] * 3));
      // Pad the bound against roundoff in the two matrix multiplies in
      // the vertex shader. The geometry is in metres, in world space.
      this.boxes.push(box.expandByScalar(0.025));
    }
  }
  // Trim both ends, leaving holes in the middle alone. This way a bend
  // that comes back into view still costs only one draw call.
  draw(view, target, reach = Infinity) {
    const { boxes, start, end, stride } = this;
    let i = 0,
      j = boxes.length;
    while (i < j && !visible(view, boxes[i], reach)) i++;
    if (i === j) {
      target.setDrawRange(0, 0);
      return false;
    }
    while (j > i + 1 && !visible(view, boxes[j - 1], reach)) j--;
    const from = start + i * stride;
    target.setDrawRange(from, Math.min(end, start + j * stride) - from);
    return true;
  }
}

function visible(view, box, reach) {
  return (
    view.volume.intersectsBox(box) && (reach === Infinity || box.distanceToPoint(view.position) <= reach)
  );
}
