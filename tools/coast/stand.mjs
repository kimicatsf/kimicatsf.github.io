// A deterministic level pad, incline or split-friction rig for chassis tests.
// Uses the same interface as the circuit, without undulations or boundaries.
export class Stand {
  constructor({ gravel = 0, grade = 0, cross = 0, split = false } = {}) {
    this.grade = grade;
    this.cross = cross;
    this.gravel = gravel;
    this.split = split;
    this.r = 1 / Math.hypot(1, grade, cross);
    this.length = 100000;
  }
  at(s, d = 0, o = {}) {
    o.s = o.px = o.x = s;
    o.z = 0;
    o.d = o.pz = d;
    o.h = s * this.grade + d * this.cross;
    o.y = s * this.grade;
    o.dy = this.grade;
    o.fx = 1;
    o.fz = 0;
    o.k = 0;
    o.bank = this.cross;
    o.half = 100;
    o.left = o.right = 50000;
    o.dleft = o.dright = 0;
    o.nx = -this.grade * this.r;
    o.ny = this.r;
    o.nz = -this.cross * this.r;
    o.gravel = this.split ? (d > 0 ? 1 : 0) : this.gravel;
    o.kerb = o.rut = o.shoulder = o.roughness = 0;
    return o;
  }
  project(x, z, hint, o) {
    return this.at(x, z, o);
  }
  contact(x, z, hint, o) {
    return this.at(x, z, o);
  }
}
