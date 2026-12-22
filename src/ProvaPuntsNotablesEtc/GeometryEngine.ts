import {
  TWO_PI, add, sub, mul, dot, cross, len, dist, lerp, normalizeAngle, pointOnCircle,
} from './math.js';
import { Similarity, applyToPoint, scaleOf, rotationOf } from './similarity.js';
import type {
  ArcGeometry, CircleGeometry, Geometry, LineGeometry, Membership, PointCandidate,
  PointKind, PointRole, Vec2,
} from './types.js';

type Curve = CircleGeometry | ArcGeometry;
type Part = { role: PointRole; membership: Membership };

const isCurve = (g: Geometry): g is Curve => g.type === 'circle' || g.type === 'arc';
const QUADRANTS = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];

const part = (role: PointRole, membership: Membership = 'real'): Part => ({ role, membership });
const cand = (position: Vec2, kind: PointKind, ...participants: Part[]): PointCandidate => ({
  position, kind, participants,
});

export interface EngineOptions {
  /** Tolerancia para pertenencia a segmentos/arcos (parámetros). */
  epsilon?: number;
  /** Tolerancia relativa (× max(1, r)) para detectar tangencias. */
  tangentTolerance?: number;
}

/**
 * Cálculo puro (sin estado) de geometría derivada.
 * No conoce ids, ni el store, ni el snapping.
 */
export class GeometryEngine {
  private readonly eps: number;
  private readonly tangentTol: number;

  constructor(options: EngineOptions = {}) {
    this.eps = options.epsilon ?? 1e-9;
    this.tangentTol = options.tangentTolerance ?? 1e-7;
  }

  /* ---------------------------- Notables --------------------------- */

  computeNotablePoints(g: Geometry): PointCandidate[] {
    switch (g.type) {
      case 'point':
        return [cand(g.position, 'notable', part('point'))];

      case 'line':
        return [
          cand(g.a, 'notable', part('endpoint')),
          cand(g.b, 'notable', part('endpoint')),
          cand(lerp(g.a, g.b, 0.5), 'notable', part('midpoint')),
        ];

      case 'circle':
        return [
          cand(g.center, 'notable', part('center')),
          ...QUADRANTS.map((q) =>
            cand(pointOnCircle(g.center, g.radius, q), 'notable', part('quadrant'))),
        ];

      case 'arc': {
        const end = g.startAngle + g.sweepAngle;
        const mid = g.startAngle + g.sweepAngle / 2;
        return [
          cand(g.center, 'notable', part('center')),
          cand(pointOnCircle(g.center, g.radius, g.startAngle), 'notable', part('endpoint')),
          cand(pointOnCircle(g.center, g.radius, end), 'notable', part('endpoint')),
          cand(pointOnCircle(g.center, g.radius, mid), 'notable', part('midpoint')),
          // Cuadrantes: reales si caen dentro del arco, virtuales (circunferencia completa) si no.
          ...QUADRANTS.map((q) => {
            const p = pointOnCircle(g.center, g.radius, q);
            return cand(p, 'notable', part('quadrant', this.curveMembership(g, p)));
          }),
        ];
      }
    }
  }

  /* ------------------ Intersecciones y tangencias ------------------ */

  /**
   * Puntos de relación entre dos figuras, incluidos los virtuales.
   * Los participantes salen en el mismo orden (a, b) que los argumentos.
   * Los Puntos no generan intersecciones.
   */
  computePairPoints(a: Geometry, b: Geometry): PointCandidate[] {
    if (a.type === 'point' || b.type === 'point') return [];
    if (a.type === 'line' && b.type === 'line') return this.lineLine(a, b);
    if (a.type === 'line' && isCurve(b)) return this.lineCurve(a, b);
    if (isCurve(a) && b.type === 'line') return this.lineCurve(b, a).map(swap);
    if (isCurve(a) && isCurve(b)) return this.curveCurve(a, b);
    return [];
  }

  private lineLine(l1: LineGeometry, l2: LineGeometry): PointCandidate[] {
    const d1 = sub(l1.b, l1.a);
    const d2 = sub(l2.b, l2.a);
    const denom = cross(d1, d2);
    const scale = len(d1) * len(d2);
    if (scale === 0 || Math.abs(denom) <= 1e-12 * scale) return []; // paralelas / degeneradas
    const w = sub(l2.a, l1.a);
    const t = cross(w, d2) / denom;
    const s = cross(w, d1) / denom;
    return [
      cand(add(l1.a, mul(d1, t)), 'intersection',
        part('intersection', this.paramMembership(t)),
        part('intersection', this.paramMembership(s))),
    ];
  }

  private lineCurve(line: LineGeometry, curve: Curve): PointCandidate[] {
    const dir = sub(line.b, line.a);
    const len2 = dot(dir, dir);
    if (len2 === 0) return [];
    const { center: c, radius: r } = curve;
    const t0 = dot(sub(c, line.a), dir) / len2;
    const foot = add(line.a, mul(dir, t0));
    const d = dist(c, foot);
    const tol = this.tangentTol * Math.max(1, r);

    const make = (t: number, p: Vec2, kind: PointKind, role: PointRole): PointCandidate =>
      cand(p, kind,
        part(role, this.paramMembership(t)),
        part(role, this.curveMembership(curve, p)));

    if (d > r + tol) return [];
    if (Math.abs(d - r) <= tol) return [make(t0, foot, 'tangency', 'tangent')];

    const dt = Math.sqrt(r * r - d * d) / Math.sqrt(len2);
    return [t0 - dt, t0 + dt].map((t) => make(t, add(line.a, mul(dir, t)), 'intersection', 'intersection'));
  }

  private curveCurve(c1: Curve, c2: Curve): PointCandidate[] {
    const dv = sub(c2.center, c1.center);
    const d = len(dv);
    const r1 = c1.radius;
    const r2 = c2.radius;
    if (d === 0) return []; // concéntricas
    const u = mul(dv, 1 / d);
    const tol = this.tangentTol * Math.max(1, r1, r2);

    const make = (p: Vec2, kind: PointKind, role: PointRole): PointCandidate =>
      cand(p, kind,
        part(role, this.curveMembership(c1, p)),
        part(role, this.curveMembership(c2, p)));

    if (d > r1 + r2 + tol || d < Math.abs(r1 - r2) - tol) return [];

    if (Math.abs(d - (r1 + r2)) <= tol) {
      return [make(add(c1.center, mul(u, r1)), 'tangency', 'tangent')]; // externa
    }
    if (Math.abs(d - Math.abs(r1 - r2)) <= tol) {
      const sign = r1 > r2 ? 1 : -1; // interna
      return [make(add(c1.center, mul(u, sign * r1)), 'tangency', 'tangent')];
    }

    const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
    const p0 = add(c1.center, mul(u, a));
    const n = { x: -u.y, y: u.x };
    return [add(p0, mul(n, h)), sub(p0, mul(n, h))].map((p) => make(p, 'intersection', 'intersection'));
  }

  /* ------------------------ Membership ----------------------------- */

  private paramMembership(t: number): Membership {
    return t >= -this.eps && t <= 1 + this.eps ? 'real' : 'virtual';
  }

  private curveMembership(g: Curve, p: Vec2): Membership {
    if (g.type === 'circle') return 'real';
    const angle = Math.atan2(p.y - g.center.y, p.x - g.center.x);
    const t = normalizeAngle(angle - g.startAngle);
    return t <= g.sweepAngle + this.eps || t >= TWO_PI - this.eps ? 'real' : 'virtual';
  }

  /* ------------------------- Transformación ------------------------ */

  /** Devuelve una NUEVA geometría transformada por la similitud `t`. */
  transformGeometry(g: Geometry, t: Similarity): Geometry {
    const s = scaleOf(t);
    switch (g.type) {
      case 'point':
        return { type: 'point', position: applyToPoint(t, g.position) };
      case 'line':
        return { type: 'line', a: applyToPoint(t, g.a), b: applyToPoint(t, g.b) };
      case 'circle':
        return { type: 'circle', center: applyToPoint(t, g.center), radius: g.radius * s };
      case 'arc':
        return {
          type: 'arc',
          center: applyToPoint(t, g.center),
          radius: g.radius * s,
          startAngle: normalizeAngle(g.startAngle + rotationOf(t)),
          sweepAngle: g.sweepAngle,
        };
    }
  }
}

const swap = (c: PointCandidate): PointCandidate => ({
  ...c,
  participants: [...c.participants].reverse(),
});
