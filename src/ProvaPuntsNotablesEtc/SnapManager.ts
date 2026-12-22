import type { GeometryStore } from './GeometryStore.js';
import { isRealRelation } from './types.js';
import type { GeometricPoint, GeometricRelation, Id, PointKind, PointRole, Vec2 } from './types.js';

export interface Viewport {
  /** Píxeles de pantalla por unidad del mundo. */
  zoom: number;
}

export interface SnapOptions {
  /** Radio de captura en PÍXELES (constante con cualquier zoom). Por defecto 12. */
  radiusPx?: number;
  /** Tipos de relación activos. Por defecto todos. */
  kinds?: readonly PointKind[];
  /** Roles activos. Por defecto todos. */
  roles?: readonly PointRole[];
  /** Si se aceptan puntos virtuales, por tipo. Por defecto: solo intersecciones y tangencias. */
  allowVirtual?: Partial<Record<PointKind, boolean>>;
  /** Figuras ignoradas (p. ej. la que se está dibujando o moviendo). */
  excludeFigureIds?: Iterable<Id>;
}

export interface SnapResult {
  point: GeometricPoint;
  position: Vec2;
  distanceWorld: number;
  distancePx: number;
  /** Relaciones del punto que cumplieron los filtros (para mostrar "Extremo", "Intersección"…). */
  matchedRelations: GeometricRelation[];
}

const DEFAULT_VIRTUAL: Record<PointKind, boolean> = {
  notable: false, intersection: true, tangency: true,
};

/** Menor = más prioritario cuando dos candidatos están a la misma distancia. */
const ROLE_PRIORITY: Record<PointRole, number> = {
  point: 0, endpoint: 0, intersection: 1, tangent: 2, center: 3, midpoint: 4, quadrant: 5,
};

export class SnapManager {
  constructor(private readonly store: GeometryStore) {}

  snap(pointer: Vec2, viewport: Viewport, options: SnapOptions = {}): SnapResult | null {
    const radiusPx = options.radiusPx ?? 12;
    const radiusWorld = radiusPx / viewport.zoom; // radio constante en píxeles
    const allowVirtual = { ...DEFAULT_VIRTUAL, ...options.allowVirtual };
    const kinds = options.kinds ? new Set(options.kinds) : null;
    const roles = options.roles ? new Set(options.roles) : null;
    const excluded = new Set(options.excludeFigureIds ?? []);

    const accepts = (r: GeometricRelation): boolean => {
      if (kinds && !kinds.has(r.kind)) return false;
      if (!isRealRelation(r) && !allowVirtual[r.kind]) return false;
      if (roles && !r.participants.some((p) => roles.has(p.role))) return false;
      if (r.participants.some((p) => excluded.has(p.figureId))) return false;
      return true;
    };

    let best: { res: SnapResult; priority: number } | null = null;

    for (const { point, distance } of this.store.queryPointsInRadius(pointer, radiusWorld)) {
      const matched = this.store.getRelationsOfPoint(point.id).filter(accepts);
      if (matched.length === 0) continue;

      const priority = Math.min(
        ...matched.flatMap((r) => r.participants.map((p) => ROLE_PRIORITY[p.role])),
      );
      const better =
        !best ||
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
