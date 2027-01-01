// Direct manipulation in the garage. Transform a screen ray to the
// parked car's wheel plane. This keeps the hotspots registered through
// portrait crops, off-axis projection and a change of display scale.
import { Vector3 } from '../vendor/engine.mjs';
import { clamp } from '../core/math.mjs';
import { METRICS } from '../core/formula.mjs';
import { JIG } from '../core/cell.mjs';
import { COCKPIT, KITTEN } from '../core/options.mjs';

const { rack, steeringRatio } = METRICS;
const limit = (a) => clamp(a, -rack, rack);

function inRim(camera, steering, area) {
  // Freeze the frame at touch-down. Subsequent motion of the yoke must
  // not be subtracted from the distance travelled by the finger.
  steering.updateWorldMatrix(true, false);
  const inverse = steering.matrixWorld.clone().invert();
  const origin = camera.position.clone().applyMatrix4(inverse);
  const unproject = inverse.multiply(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
  return (x, y) => {
    const q = new Vector3((2 * (x - area.left)) / area.width - 1, 1 - (2 * (y - area.top)) / area.height, 0)
      .applyMatrix4(unproject)
      .sub(origin);
    if (Math.abs(q.z) < 1e-8) return null;
    const p = q.multiplyScalar(-origin.z / q.z).add(origin);
    // Ignore tiny circles close to the hub where a couple of pixels
    // could otherwise turn into a large instant steering command.
    if (Math.hypot(p.x, p.y) < JIG.grip * 0.35) return null;
    return { angle: Math.atan2(p.x, p.y), radius: Math.hypot(p.x, p.y) };
  };
}

export function grab(g, x, y) {
  const { venue, exhibit } = g.drive;
  const area = g.dom.game.getBoundingClientRect();
  const node = venue?.fleet?.player.nodes.Steering;
  const turn = exhibit.test.car.steer;
  if (g.look === COCKPIT && node) {
    const at = inRim(venue.stage.camera, node, area);
    const first = at(x, y);
    if (first && first.radius > JIG.grip * 0.54 && first.radius < JIG.grip * 1.39) {
      let last = first.angle,
        demand = turn;
      return (a, b) => {
        const next = at(a, b);
        if (next && last !== null) {
          const d = next.angle - last;
          demand = limit(demand + Math.atan2(Math.sin(d), Math.cos(d)) / steeringRatio);
        }
        last = next?.angle ?? null;
        return demand;
      };
    }
  }
  // A straight swipe on the hub or the road works on small screens.
  const travel = Math.max(55, area.width * 0.209);
  return (a) => limit(turn + ((a - x) * rack) / travel);
}

export function petAt(g, x, y) {
  const { venue } = g.drive;
  const kitten = venue?.fleet?.player.nodes.Kitten;
  if (!kitten || !(g.look === COCKPIT || g.look === KITTEN)) return 0;
  const { camera } = venue.stage;
  const area = g.dom.game.getBoundingClientRect();
  const [right, fore, base] = JIG.charm;
  const hit = kitten.localToWorld(new Vector3(right, base + 0.082 * JIG.charmScale, -fore));
  hit.applyMatrix4(camera.matrixWorldInverse);
  if (hit.z >= -camera.near) return 0;
  const px = (-0.5 * area.height * camera.projectionMatrix.elements[5]) / hit.z;
  hit.applyMatrix4(camera.projectionMatrix);
  const dx = x - area.left - area.width * (1 + hit.x) * 0.5;
  const dy = y - area.top - area.height * (1 - hit.y) * 0.5;
  // Both the body and head respond. Preserve a thumb-sized target.
  const radius = Math.max(24, 0.068 * px);
  return Math.hypot(dx, dy * 0.83) < radius ? (dx > 0 ? 1 : -1) : 0;
}
