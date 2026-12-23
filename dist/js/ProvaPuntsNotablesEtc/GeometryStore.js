import { GeometryEngine } from './GeometryEngine.js';
import { SpatialHash } from './SpatialHash.js';
import { IDENTITY } from './similarity.js';
export class GeometryStore {
    #engine;
    #index;
    #mergeTol;
    #figures = new Map();
    #points = new Map();
    #relations = new Map();
    #figureRelations = new Map();
    #selection = new Set();
    #listeners = new Set();
    #seq = { f: 0, p: 0, r: 0 };
    constructor(options = {}) {
        this.#engine = options.engine ?? new GeometryEngine();
        this.#index = new SpatialHash(options.cellSize ?? 64);
        this.#mergeTol = options.mergeTolerance ?? 1e-6;
    }
    addFigure(geometry, strong = false) {
        return this.addFigures([{ geometry, strong }])[0];
    }
    addFigures(items) {
        const created = items.map(({ geometry, strong }) => {
            const rec = {
                id: `f${++this.#seq.f}`,
                geometry,
                strong: strong ?? false,
                pointIds: new Set(),
            };
            this.#figures.set(rec.id, rec);
            this.#figureRelations.set(rec.id, new Set());
            return rec;
        });
        this.#rebuild(new Set(created.map((f) => f.id)));
        this.#emit();
        return created;
    }
    removeFigures(ids) {
        for (const id of ids) {
            if (!this.#figures.has(id))
                continue;
            this.#clearRelationsOfFigure(id);
            this.#figures.delete(id);
            this.#figureRelations.delete(id);
            this.#selection.delete(id);
        }
        this.#emit();
    }
    removeFigure(id) {
        this.removeFigures([id]);
    }
    updateGeometry(id, geometry) {
        const rec = this.#figures.get(id);
        if (!rec)
            return;
        rec.geometry = geometry;
        this.#rebuild(new Set([id]));
        this.#emit();
    }
    updateStyle(id, strong) {
        const rec = this.#figures.get(id);
        if (!rec)
            return;
        rec.strong = strong;
        this.#emit();
    }
    transformFigures(ids, t) {
        const changed = new Set();
        for (const id of ids) {
            const rec = this.#figures.get(id);
            if (!rec)
                continue;
            rec.geometry = this.#engine.transformGeometry(rec.geometry, t);
            changed.add(id);
        }
        this.#rebuild(changed);
        this.#emit();
    }
    copyFigures(ids, t = IDENTITY) {
        const items = [];
        for (const id of ids) {
            const rec = this.#figures.get(id);
            if (rec) {
                items.push({
                    geometry: this.#engine.transformGeometry(rec.geometry, t),
                    strong: rec.strong,
                });
            }
        }
        return this.addFigures(items);
    }
    select(ids, additive = false) {
        if (!additive)
            this.#selection.clear();
        for (const id of ids)
            if (this.#figures.has(id))
                this.#selection.add(id);
        this.#emit();
    }
    clearSelection() {
        this.#selection.clear();
        this.#emit();
    }
    getSelection() {
        return [...this.#selection];
    }
    transformSelection(t) { this.transformFigures(this.#selection, t); }
    removeSelection() { this.removeFigures([...this.#selection]); }
    copySelection(t) {
        const copies = this.copyFigures(this.#selection, t);
        this.select(copies.map((c) => c.id));
        return copies;
    }
    getFigure(id) { return this.#figures.get(id); }
    getFigures() { return [...this.#figures.values()]; }
    getPoint(id) { return this.#points.get(id); }
    getPoints() { return [...this.#points.values()]; }
    getRelation(id) { return this.#relations.get(id); }
    getPointsOfFigure(figureId) {
        const fig = this.#figures.get(figureId);
        return fig ? [...fig.pointIds].map((id) => this.#points.get(id)) : [];
    }
    getFiguresOfPoint(pointId) {
        const ids = new Set();
        for (const rel of this.getRelationsOfPoint(pointId)) {
            for (const p of rel.participants)
                ids.add(p.figureId);
        }
        return [...ids].map((id) => this.#figures.get(id));
    }
    getRelationsOfPoint(pointId) {
        const pt = this.#points.get(pointId);
        return pt ? [...pt.relationIds].map((id) => this.#relations.get(id)) : [];
    }
    getRelationsOfFigure(figureId) {
        return [...(this.#figureRelations.get(figureId) ?? [])].map((id) => this.#relations.get(id));
    }
    queryPointsInRadius(center, radius) {
        return this.#index
            .queryRadius(center, radius)
            .map((h) => ({ point: this.#points.get(h.id), distance: h.distance }));
    }
    subscribe(listener) {
        this.#listeners.add(listener);
        return () => this.#listeners.delete(listener);
    }
    #rebuild(ids) {
        for (const id of ids)
            this.#clearRelationsOfFigure(id);
        for (const id of ids) {
            const fig = this.#figures.get(id);
            for (const c of this.#engine.computeNotablePoints(fig.geometry))
                this.#addRelation(c, [id]);
        }
        for (const id of ids) {
            const a = this.#figures.get(id);
            for (const b of this.#figures.values()) {
                if (b.id === id)
                    continue;
                if (ids.has(b.id) && b.id < id)
                    continue;
                for (const c of this.#engine.computePairPoints(a.geometry, b.geometry)) {
                    this.#addRelation(c, [a.id, b.id]);
                }
            }
        }
    }
    #clearRelationsOfFigure(figureId) {
        for (const relId of [...(this.#figureRelations.get(figureId) ?? [])])
            this.#removeRelation(relId);
    }
    #addRelation(c, figureIds) {
        const point = this.#getOrCreatePoint(c.position);
        const rel = {
            id: `r${++this.#seq.r}`,
            pointId: point.id,
            kind: c.kind,
            participants: c.participants.map((p, i) => ({ figureId: figureIds[i], ...p })),
        };
        this.#relations.set(rel.id, rel);
        point.relationIds.add(rel.id);
        for (const p of rel.participants) {
            this.#figureRelations.get(p.figureId).add(rel.id);
            this.#figures.get(p.figureId).pointIds.add(point.id);
        }
    }
    #removeRelation(relId) {
        const rel = this.#relations.get(relId);
        if (!rel)
            return;
        this.#relations.delete(relId);
        const point = this.#points.get(rel.pointId);
        point?.relationIds.delete(relId);
        for (const { figureId } of rel.participants) {
            this.#figureRelations.get(figureId)?.delete(relId);
            const stillLinked = point && [...point.relationIds].some((rid) => this.#relations.get(rid).participants.some((p) => p.figureId === figureId));
            if (!stillLinked)
                this.#figures.get(figureId)?.pointIds.delete(rel.pointId);
        }
        if (point && point.relationIds.size === 0) {
            this.#points.delete(point.id);
            this.#index.remove(point.id);
        }
    }
    #getOrCreatePoint(position) {
        const hit = this.#index.nearest(position, this.#mergeTol);
        if (hit)
            return this.#points.get(hit.id);
        const pt = { id: `p${++this.#seq.p}`, position, relationIds: new Set() };
        this.#points.set(pt.id, pt);
        this.#index.insert(pt.id, position);
        return pt;
    }
    #emit() {
        for (const l of this.#listeners)
            l();
    }
}
//# sourceMappingURL=GeometryStore.js.map