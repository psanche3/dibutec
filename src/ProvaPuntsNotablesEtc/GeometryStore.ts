import { GeometryEngine } from './GeometryEngine.js';
import { SpatialHash } from './SpatialHash.js';
import { IDENTITY, Similarity } from './similarity.js';
import type {
  Figure, GeometricPoint, GeometricRelation, Geometry, Id, PointCandidate, Vec2,
} from './types.js';

interface FigureRecord { id: Id; geometry: Geometry; pointIds: Set<Id> }
interface PointRecord { id: Id; position: Vec2; relationIds: Set<Id> }

export interface StoreOptions {
  engine?: GeometryEngine;
  /** Tamaño de celda del spatial hash, en unidades del mundo. */
  cellSize?: number;
  /** Puntos a menos de esta distancia (mundo) se fusionan en uno solo. */
  mergeTolerance?: number;
}

/**
 * Almacén de figuras, puntos y relaciones.
 *
 * Principio: las figuras son la fuente de verdad. Los puntos y relaciones son
 * derivados: ante cualquier cambio de geometría se descartan las relaciones
 * de las figuras afectadas y se recalculan (O(k·n) para k figuras cambiadas).
 */
export class GeometryStore {
  private readonly engine: GeometryEngine;
  private readonly index: SpatialHash;
  private readonly mergeTol: number;

  private readonly figures = new Map<Id, FigureRecord>();
  private readonly points = new Map<Id, PointRecord>();
  private readonly relations = new Map<Id, GeometricRelation>();
  /** Índice figura → relaciones en las que participa. */
  private readonly figureRelations = new Map<Id, Set<Id>>();

  private readonly selection = new Set<Id>();
  private readonly listeners = new Set<() => void>();
  private seq = { f: 0, p: 0, r: 0 };

  constructor(options: StoreOptions = {}) {
    this.engine = options.engine ?? new GeometryEngine();
    this.index = new SpatialHash(options.cellSize ?? 64);
    this.mergeTol = options.mergeTolerance ?? 1e-6;
  }

  /* ============================ Figuras ============================ */

  addFigure(geometry: Geometry): Figure {
    return this.addFigures([geometry])[0]!;
  }

  /** Alta en lote: recalcula una sola vez. */
  addFigures(geometries: Geometry[]): Figure[] {
    const created = geometries.map((geometry) => {
      const rec: FigureRecord = { id: `f${++this.seq.f}`, geometry, pointIds: new Set() };
      this.figures.set(rec.id, rec);
      this.figureRelations.set(rec.id, new Set());
      return rec;
    });
    this.rebuild(new Set(created.map((f) => f.id)));
    this.emit();
    return created;
  }

  removeFigures(ids: Iterable<Id>): void {
    for (const id of ids) {
      if (!this.figures.has(id)) continue;
      this.clearRelationsOfFigure(id); // también elimina puntos huérfanos
      this.figures.delete(id);
      this.figureRelations.delete(id);
      this.selection.delete(id);
    }
    this.emit();
  }

  removeFigure(id: Id): void {
    this.removeFigures([id]);
  }

  updateGeometry(id: Id, geometry: Geometry): void {
    const rec = this.figures.get(id);
    if (!rec) return;
    rec.geometry = geometry;
    this.rebuild(new Set([id]));
    this.emit();
  }

  /** Mover / escalar / rotar (y combinaciones) para una o varias figuras. */
  transformFigures(ids: Iterable<Id>, t: Similarity): void {
    const changed = new Set<Id>();
    for (const id of ids) {
      const rec = this.figures.get(id);
      if (!rec) continue;
      rec.geometry = this.engine.transformGeometry(rec.geometry, t);
      changed.add(id);
    }
    this.rebuild(changed);
    this.emit();
  }

  /** Copia figuras (opcionalmente transformadas). Devuelve las copias. */
  copyFigures(ids: Iterable<Id>, t: Similarity = IDENTITY): Figure[] {
    const geoms: Geometry[] = [];
    for (const id of ids) {
      const rec = this.figures.get(id);
      if (rec) geoms.push(this.engine.transformGeometry(rec.geometry, t));
    }
    return this.addFigures(geoms);
  }

  /* =========================== Selección =========================== */

  select(ids: Iterable<Id>, additive = false): void {
    if (!additive) this.selection.clear();
    for (const id of ids) if (this.figures.has(id)) this.selection.add(id);
    this.emit();
  }

  clearSelection(): void {
    this.selection.clear();
    this.emit();
  }

  getSelection(): Id[] {
    return [...this.selection];
  }

  transformSelection(t: Similarity): void { this.transformFigures(this.selection, t); }
  removeSelection(): void { this.removeFigures([...this.selection]); }
  copySelection(t?: Similarity): Figure[] {
    const copies = this.copyFigures(this.selection, t);
    this.select(copies.map((c) => c.id)); // la selección pasa a las copias
    return copies;
  }

  /* =========================== Consultas =========================== */

  getFigure(id: Id): Figure | undefined { return this.figures.get(id); }
  getFigures(): Figure[] { return [...this.figures.values()]; }
  getPoint(id: Id): GeometricPoint | undefined { return this.points.get(id); }
  getPoints(): GeometricPoint[] { return [...this.points.values()]; }
  getRelation(id: Id): GeometricRelation | undefined { return this.relations.get(id); }

  getPointsOfFigure(figureId: Id): GeometricPoint[] {
    const fig = this.figures.get(figureId);
    return fig ? [...fig.pointIds].map((id) => this.points.get(id)!) : [];
  }

  getFiguresOfPoint(pointId: Id): Figure[] {
    const ids = new Set<Id>();
    for (const rel of this.getRelationsOfPoint(pointId)) {
      for (const p of rel.participants) ids.add(p.figureId);
    }
    return [...ids].map((id) => this.figures.get(id)!);
  }

  getRelationsOfPoint(pointId: Id): GeometricRelation[] {
    const pt = this.points.get(pointId);
    return pt ? [...pt.relationIds].map((id) => this.relations.get(id)!) : [];
  }

  getRelationsOfFigure(figureId: Id): GeometricRelation[] {
    return [...(this.figureRelations.get(figureId) ?? [])].map((id) => this.relations.get(id)!);
  }

  /** Puntos a distancia ≤ radius (mundo), ordenados por cercanía. */
  queryPointsInRadius(center: Vec2, radius: number): Array<{ point: GeometricPoint; distance: number }> {
    return this.index
      .queryRadius(center, radius)
      .map((h) => ({ point: this.points.get(h.id)!, distance: h.distance }));
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /* ===================== Recalculado (interno) ===================== */

  private rebuild(ids: Set<Id>): void {
    for (const id of ids) this.clearRelationsOfFigure(id);

    // Puntos notables
    for (const id of ids) {
      const fig = this.figures.get(id)!;
      for (const c of this.engine.computeNotablePoints(fig.geometry)) this.addRelation(c, [id]);
    }

    // Intersecciones / tangencias: cada par se procesa una sola vez
    for (const id of ids) {
      const a = this.figures.get(id)!;
      for (const b of this.figures.values()) {
        if (b.id === id) continue;
        if (ids.has(b.id) && b.id < id) continue; // par ya procesado
        for (const c of this.engine.computePairPoints(a.geometry, b.geometry)) {
          this.addRelation(c, [a.id, b.id]);
        }
      }
    }
  }

  private clearRelationsOfFigure(figureId: Id): void {
    for (const relId of [...(this.figureRelations.get(figureId) ?? [])]) this.removeRelation(relId);
  }

  private addRelation(c: PointCandidate, figureIds: Id[]): void {
    const point = this.getOrCreatePoint(c.position);
    const rel: GeometricRelation = {
      id: `r${++this.seq.r}`,
      pointId: point.id,
      kind: c.kind,
      participants: c.participants.map((p, i) => ({ figureId: figureIds[i]!, ...p })),
    };
    this.relations.set(rel.id, rel);
    point.relationIds.add(rel.id);
    for (const p of rel.participants) {
      this.figureRelations.get(p.figureId)!.add(rel.id);
      this.figures.get(p.figureId)!.pointIds.add(point.id);
    }
  }

  private removeRelation(relId: Id): void {
    const rel = this.relations.get(relId);
    if (!rel) return;
    this.relations.delete(relId);
    const point = this.points.get(rel.pointId);
    point?.relationIds.delete(relId);

    for (const { figureId } of rel.participants) {
      this.figureRelations.get(figureId)?.delete(relId);
      // Si la figura ya no tiene otras relaciones con este punto, se desvincula.
      const stillLinked = point && [...point.relationIds].some((rid) =>
        this.relations.get(rid)!.participants.some((p) => p.figureId === figureId));
      if (!stillLinked) this.figures.get(figureId)?.pointIds.delete(rel.pointId);
    }

    // Punto huérfano: ya no está relacionado con ninguna figura.
    if (point && point.relationIds.size === 0) {
      this.points.delete(point.id);
      this.index.remove(point.id);
    }
  }

  /** Reutiliza un punto existente en esa posición o crea uno nuevo. */
  private getOrCreatePoint(position: Vec2): PointRecord {
    const hit = this.index.nearest(position, this.mergeTol);
    if (hit) return this.points.get(hit.id)!;
    const pt: PointRecord = { id: `p${++this.seq.p}`, position, relationIds: new Set() };
    this.points.set(pt.id, pt);
    this.index.insert(pt.id, position);
    return pt;
  }

  private emit(): void {
    for (const l of this.listeners) l();
  }
}
