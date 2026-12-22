/** Tipos centrales. Todas las coordenadas están en el sistema del MUNDO (no de pantalla). */

export type Id = string;

export interface Vec2 {
  x: number;
  y: number;
}

/* ------------------------------------------------------------------ */
/* Geometría de las figuras (fuente de verdad)                         */
/* ------------------------------------------------------------------ */

export interface PointGeometry {
  type: 'point';
  position: Vec2;
}

export interface LineGeometry {
  type: 'line'; // segmento a-b
  a: Vec2;
  b: Vec2;
}

export interface CircleGeometry {
  type: 'circle';
  center: Vec2;
  radius: number;
}

/**
 * Arco recorrido SIEMPRE en sentido antihorario desde `startAngle`
 * una amplitud `sweepAngle` en (0, 2π]. Para un arco horario, la UI
 * intercambia los extremos al crearlo.
 */
export interface ArcGeometry {
  type: 'arc';
  center: Vec2;
  radius: number;
  startAngle: number; // radianes, normalizado a [0, 2π)
  sweepAngle: number; // radianes, (0, 2π]
}

export type Geometry = PointGeometry | LineGeometry | CircleGeometry | ArcGeometry;
export type FigureType = Geometry['type'];

/* ------------------------------------------------------------------ */
/* Kind / Role / Membership                                            */
/* ------------------------------------------------------------------ */

/** Naturaleza de la relación. */
export type PointKind = 'notable' | 'intersection' | 'tangency';

/** Función del punto respecto a UNA figura concreta. */
export type PointRole =
  | 'point' // la propia figura Punto
  | 'endpoint'
  | 'midpoint'
  | 'center'
  | 'quadrant'
  | 'intersection'
  | 'tangent';

/**
 * - `real`: el punto está sobre la extensión real de la figura
 *   (o es un parámetro que la define, como el centro).
 * - `virtual`: solo pertenece a su geometría de referencia
 *   (recta infinita de un segmento, circunferencia completa de un arco).
 */
export type Membership = 'real' | 'virtual';

/* ------------------------------------------------------------------ */
/* Estructuras almacenadas                                             */
/* ------------------------------------------------------------------ */

export interface Figure {
  readonly id: Id;
  readonly geometry: Geometry;
  /** Índice figura → puntos. Lo mantiene el store; no mutar. */
  readonly pointIds: ReadonlySet<Id>;
}

export interface GeometricPoint {
  readonly id: Id;
  readonly position: Vec2;
  /** Un mismo punto puede tener varios significados (relaciones). */
  readonly relationIds: ReadonlySet<Id>;
}

export interface RelationParticipant {
  readonly figureId: Id;
  readonly role: PointRole;
  readonly membership: Membership;
}

export interface GeometricRelation {
  readonly id: Id;
  readonly pointId: Id;
  readonly kind: PointKind;
  /** 1 participante (notable) o 2 (intersección / tangencia). */
  readonly participants: readonly RelationParticipant[];
}

/** Resultado del GeometryEngine: aún sin ids (el store los asigna). */
export interface PointCandidate {
  readonly position: Vec2;
  readonly kind: PointKind;
  readonly participants: ReadonlyArray<{ role: PointRole; membership: Membership }>;
}

/** Una relación es "real" solo si todas sus figuras participan realmente. */
export const isRealRelation = (r: GeometricRelation): boolean =>
  r.participants.every((p) => p.membership === 'real');
