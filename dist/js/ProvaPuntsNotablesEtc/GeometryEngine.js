import { TWO_PI, add, sub, mul, dot, cross, len, dist, interpolar, normalizeAngle, pointOnCircle } from './math.js';
import { applyToPoint, scaleOf, rotationOf } from './similarity.js';
const isCurve = (g) => g.type === 'circle' || g.type === 'arc';
const QUADRANTS = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
const part = (role, membership = 'real') => ({ role, membership });
const cand = (position, kind, ...participants) => ({ position, kind, participants });
export class GeometryEngine {
    #eps;
    #tangentTol;
    constructor(options = {}) {
        this.#eps = options.epsilon ?? 1e-9;
        this.#tangentTol = options.tangentTolerance ?? 1e-7;
    }
    computeNotablePoints(g) {
        switch (g.type) {
            case 'point':
                return [cand(g.position, 'notable', part('point'))];
            case 'line':
                return [
                    cand(g.a, 'notable', part('endpoint')),
                    cand(g.b, 'notable', part('endpoint')),
                    cand(interpolar(g.a, g.b, 0.5), 'notable', part('midpoint')),
                ];
            case 'circle':
                return [
                    cand(g.center, 'notable', part('center')),
                    ...QUADRANTS.map((q) => cand(pointOnCircle(g.center, g.radius, q), 'notable', part('quadrant'))),
                ];
            case 'arc': {
                const end = g.startAngle + g.sweepAngle;
                const mid = g.startAngle + g.sweepAngle / 2;
                return [
                    cand(g.center, 'notable', part('center')),
                    cand(pointOnCircle(g.center, g.radius, g.startAngle), 'notable', part('endpoint')),
                    cand(pointOnCircle(g.center, g.radius, end), 'notable', part('endpoint')),
                    cand(pointOnCircle(g.center, g.radius, mid), 'notable', part('midpoint')),
                    ...QUADRANTS.map((q) => {
                        const p = pointOnCircle(g.center, g.radius, q);
                        return cand(p, 'notable', part('quadrant', this.#curveMembership(g, p)));
                    }),
                ];
            }
        }
    }
    computePairPoints(a, b) {
        if (a.type === 'point' || b.type === 'point')
            return [];
        if (a.type === 'line' && b.type === 'line')
            return this.#lineLine(a, b);
        if (a.type === 'line' && isCurve(b))
            return this.#lineCurve(a, b);
        if (isCurve(a) && b.type === 'line')
            return this.#lineCurve(b, a).map(swap);
        if (isCurve(a) && isCurve(b))
            return this.#curveCurve(a, b);
        return [];
    }
    #lineLine(l1, l2) {
        const d1 = sub(l1.b, l1.a);
        const d2 = sub(l2.b, l2.a);
        const denom = cross(d1, d2);
        const scale = len(d1) * len(d2);
        if (scale === 0 || Math.abs(denom) <= 1e-12 * scale)
            return [];
        const w = sub(l2.a, l1.a);
        const t = cross(w, d2) / denom;
        const s = cross(w, d1) / denom;
        return [
            cand(add(l1.a, mul(d1, t)), 'intersection', part('intersection', this.#paramMembership(t)), part('intersection', this.#paramMembership(s))),
        ];
    }
    #lineCurve(line, curve) {
        const dir = sub(line.b, line.a);
        const len2 = dot(dir, dir);
        if (len2 === 0)
            return [];
        const { center: c, radius: r } = curve;
        const t0 = dot(sub(c, line.a), dir) / len2;
        const foot = add(line.a, mul(dir, t0));
        const d = dist(c, foot);
        const tol = this.#tangentTol * Math.max(1, r);
        const make = (t, p, kind, role) => cand(p, kind, part(role, this.#paramMembership(t)), part(role, this.#curveMembership(curve, p)));
        if (d > r + tol)
            return [];
        if (Math.abs(d - r) <= tol)
            return [make(t0, foot, 'tangency', 'tangent')];
        const dt = Math.sqrt(r * r - d * d) / Math.sqrt(len2);
        return [t0 - dt, t0 + dt].map((t) => make(t, add(line.a, mul(dir, t)), 'intersection', 'intersection'));
    }
    #curveCurve(c1, c2) {
        const dv = sub(c2.center, c1.center);
        const d = len(dv);
        const r1 = c1.radius;
        const r2 = c2.radius;
        if (d === 0)
            return [];
        const u = mul(dv, 1 / d);
        const tol = this.#tangentTol * Math.max(1, r1, r2);
        const make = (p, kind, role) => cand(p, kind, part(role, this.#curveMembership(c1, p)), part(role, this.#curveMembership(c2, p)));
        if (d > r1 + r2 + tol || d < Math.abs(r1 - r2) - tol)
            return [];
        if (Math.abs(d - (r1 + r2)) <= tol) {
            return [make(add(c1.center, mul(u, r1)), 'tangency', 'tangent')];
        }
        if (Math.abs(d - Math.abs(r1 - r2)) <= tol) {
            const sign = r1 > r2 ? 1 : -1;
            return [make(add(c1.center, mul(u, sign * r1)), 'tangency', 'tangent')];
        }
        const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
        const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
        const p0 = add(c1.center, mul(u, a));
        const n = { x: -u.y, y: u.x };
        return [add(p0, mul(n, h)), sub(p0, mul(n, h))].map((p) => make(p, 'intersection', 'intersection'));
    }
    #paramMembership(t) {
        return t >= -this.#eps && t <= 1 + this.#eps ? 'real' : 'virtual';
    }
    #curveMembership(g, p) {
        if (g.type === 'circle')
            return 'real';
        const angle = Math.atan2(p.y - g.center.y, p.x - g.center.x);
        const t = normalizeAngle(angle - g.startAngle);
        return t <= g.sweepAngle + this.#eps || t >= TWO_PI - this.#eps ? 'real' : 'virtual';
    }
    transformGeometry(g, t) {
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
const swap = (c) => ({ ...c, participants: [...c.participants].reverse() });
//# sourceMappingURL=GeometryEngine.js.map