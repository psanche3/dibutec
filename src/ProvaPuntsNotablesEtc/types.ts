/** Tipos principales. Todas las coordenadas están en el sistema del MUNDO (no de pantalla). */

export type Id = string;

/* ------------------------------------------------------------------ */
/* Geometría de las figuras (fuente de verdad)                         */
/* ------------------------------------------------------------------ */

export type PointGeometry = {
	type: 'point';
	position: Point;
}

export type LineGeometry = {
	type: 'line'; // segmento a-b
	a: Point;
	b: Point;
}

export type CircleGeometry = {
	type: 'circle';
	center: Point;
	radius: number;
}

/**
 * Arco recorrido SIEMPRE en sentido antihorario desde `startAngle`
 * una amplitud `sweepAngle` en (0, 2π]. Para un arco horario, la UI
 * intercambia los extremos al crearlo.
 */
export type ArcGeometry = {
	type: 'arc';
	center: Point;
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

export type Figure = {
	id: Id;
	geometry: Geometry;
	strong: boolean;
	/** Índice figura → puntos. Lo mantiene el store; no mutar. */
	pointIds: ReadonlySet<Id>;
}

export type GeometricPoint = {
	id: Id;
	position: Point;
	/** Un mismo punto puede tener varios significados (relaciones). */
	relationIds: ReadonlySet<Id>;
}

export type RelationParticipant = {
	figureId: Id;
	role: PointRole;
	membership: Membership;
}

export type GeometricRelation = {
	id: Id;
	pointId: Id;
	kind: PointKind;
	/** 1 participante (notable) o 2 (intersección / tangencia). */
	participants: RelationParticipant[];
}

/** Resultado del GeometryEngine: aún sin ids (el store los asigna). */
export type PointCandidate = {
	position: Point;
	kind: PointKind;
	participants: ReadonlyArray<{ role: PointRole; membership: Membership }>;
}

/** Una relación es "real" solo si todas sus figuras participan realmente. */
export const isRealRelation = (r: GeometricRelation): boolean =>
	r.participants.every((p) => p.membership === 'real');
