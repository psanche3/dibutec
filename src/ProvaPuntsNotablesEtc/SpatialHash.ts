import { dist } from './math.js';
import type { Id, Vec2 } from './types.js';

export interface HashHit {
  id: Id;
  position: Vec2;
  distance: number;
}

/**
 * Rejilla uniforme para búsquedas por radio. Si el radio de consulta es tan
 * grande que recorrer celdas costaría más que recorrer los elementos
 * (p. ej. con mucho zoom-out), cae automáticamente a búsqueda lineal.
 */
export class SpatialHash {
  private readonly cells = new Map<string, Set<Id>>();
  private readonly items = new Map<Id, { position: Vec2; key: string }>();

  constructor(private readonly cellSize = 64) {}

  get size(): number {
    return this.items.size;
  }

  insert(id: Id, position: Vec2): void {
    this.remove(id);
    const key = this.keyOf(position);
    this.items.set(id, { position, key });
    let cell = this.cells.get(key);
    if (!cell) this.cells.set(key, (cell = new Set()));
    cell.add(id);
  }

  remove(id: Id): void {
    const item = this.items.get(id);
    if (!item) return;
    const cell = this.cells.get(item.key);
    cell?.delete(id);
    if (cell && cell.size === 0) this.cells.delete(item.key);
    this.items.delete(id);
  }

  clear(): void {
    this.cells.clear();
    this.items.clear();
  }

  /** Todos los elementos a distancia ≤ radius, ordenados por cercanía. */
  queryRadius(center: Vec2, radius: number): HashHit[] {
    const hits: HashHit[] = [];
    const push = (id: Id, position: Vec2) => {
      const distance = dist(center, position);
      if (distance <= radius) hits.push({ id, position, distance });
    };

    const x0 = Math.floor((center.x - radius) / this.cellSize);
    const x1 = Math.floor((center.x + radius) / this.cellSize);
    const y0 = Math.floor((center.y - radius) / this.cellSize);
    const y1 = Math.floor((center.y + radius) / this.cellSize);
    const cellCount = (x1 - x0 + 1) * (y1 - y0 + 1);

    if (cellCount > this.items.size) {
      for (const [id, it] of this.items) push(id, it.position); // fallback lineal
    } else {
      for (let cx = x0; cx <= x1; cx++) {
        for (let cy = y0; cy <= y1; cy++) {
          const cell = this.cells.get(`${cx}|${cy}`);
          if (!cell) continue;
          for (const id of cell) push(id, this.items.get(id)!.position);
        }
      }
    }
    return hits.sort((a, b) => a.distance - b.distance);
  }

  nearest(center: Vec2, radius: number): HashHit | null {
    return this.queryRadius(center, radius)[0] ?? null;
  }

  private keyOf(p: Vec2): string {
    return `${Math.floor(p.x / this.cellSize)}|${Math.floor(p.y / this.cellSize)}`;
  }
}
