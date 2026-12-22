import { isRealRelation } from './types.js';
const DEFAULT_VIRTUAL = {
    notable: false, intersection: true, tangency: true,
};
const ROLE_PRIORITY = {
    point: 0, endpoint: 0, intersection: 1, tangent: 2, center: 3, midpoint: 4, quadrant: 5,
};
export class SnapManager {
    #store;
    constructor(store) {
        this.#store = store;
    }
    snap(pointer, viewport, options = {}) {
        const radiusPx = options.radiusPx ?? 12;
        const radiusWorld = radiusPx / viewport.zoom;
        const allowVirtual = { ...DEFAULT_VIRTUAL, ...options.allowVirtual };
        const kinds = options.kinds ? new Set(options.kinds) : null;
        const roles = options.roles ? new Set(options.roles) : null;
        const excluded = new Set(options.excludeFigureIds ?? []);
        const accepts = (r) => {
            if (kinds && !kinds.has(r.kind))
                return false;
            if (!isRealRelation(r) && !allowVirtual[r.kind])
                return false;
            if (roles && !r.participants.some((p) => roles.has(p.role)))
                return false;
            if (r.participants.some((p) => excluded.has(p.figureId)))
                return false;
            return true;
        };
        let best = null;
        for (const { point, distance } of this.#store.queryPointsInRadius(pointer, radiusWorld)) {
            const matched = this.#store.getRelationsOfPoint(point.id).filter(accepts);
            if (matched.length === 0)
                continue;
            const priority = Math.min(...matched.flatMap((r) => r.participants.map((p) => ROLE_PRIORITY[p.role])));
            const better = !best ||
                distance < best.res.distanceWorld - 1e-9 ||
                (Math.abs(distance - best.res.distanceWorld) <= 1e-9 && priority < best.priority);
            if (better) {
                best = {
                    priority,
                    res: {
                        point,
                        position: point.position,
                        distanceWorld: distance,
                        distancePx: distance * viewport.zoom,
                        matchedRelations: matched,
                    },
                };
            }
        }
        return best?.res ?? null;
    }
}
//# sourceMappingURL=SnapManager.js.map