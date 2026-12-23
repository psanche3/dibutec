import { dist } from './math.js';
export class SpatialHash {
    #cellSize;
    #cells = new Map();
    #items = new Map();
    constructor(cellSize = 64) {
        this.#cellSize = cellSize;
    }
    get size() {
        return this.#items.size;
    }
    insert(id, position) {
        this.remove(id);
        const key = this.#keyOf(position);
        this.#items.set(id, { position, key });
        let cell = this.#cells.get(key);
        if (!cell)
            this.#cells.set(key, (cell = new Set()));
        cell.add(id);
    }
    remove(id) {
        const item = this.#items.get(id);
        if (!item)
            return;
        const cell = this.#cells.get(item.key);
        cell?.delete(id);
        if (cell && cell.size === 0)
            this.#cells.delete(item.key);
        this.#items.delete(id);
    }
    clear() {
        this.#cells.clear();
        this.#items.clear();
    }
    queryRadius(center, radius) {
        const hits = [];
        const push = (id, position) => {
            const distance = dist(center, position);
            if (distance <= radius)
                hits.push({ id, position, distance });
        };
        const x0 = Math.floor((center.x - radius) / this.#cellSize);
        const x1 = Math.floor((center.x + radius) / this.#cellSize);
        const y0 = Math.floor((center.y - radius) / this.#cellSize);
        const y1 = Math.floor((center.y + radius) / this.#cellSize);
        const cellCount = (x1 - x0 + 1) * (y1 - y0 + 1);
        if (cellCount > this.#items.size) {
            for (const [id, it] of this.#items)
                push(id, it.position);
        }
        else {
            for (let cx = x0; cx <= x1; cx++) {
                for (let cy = y0; cy <= y1; cy++) {
                    const cell = this.#cells.get(`${cx}|${cy}`);
                    if (!cell)
                        continue;
                    for (const id of cell)
                        push(id, this.#items.get(id).position);
                }
            }
        }
        return hits.sort((a, b) => a.distance - b.distance);
    }
    nearest(center, radius) {
        return this.queryRadius(center, radius)[0] ?? null;
    }
    #keyOf(p) {
        return `${Math.floor(p.x / this.#cellSize)}|${Math.floor(p.y / this.#cellSize)}`;
    }
}
//# sourceMappingURL=SpatialHash.js.map