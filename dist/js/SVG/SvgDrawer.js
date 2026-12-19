import { Camera } from "../vista/Camera.js";
import { GridLayer } from "../vista/GridLayer.js";
import { radians, arcPath, dist, el, guideLine, onCircle } from "./SvgAuxiliar.js";
const DIST_IMAN = 12;
const TOOLS = {
    point: {
        clicks: 1,
        create: ([a]) => el("path", { d: `M ${a.x - 3} ${a.y} L ${a.x + 3} ${a.y} M ${a.x} ${a.y - 3} L ${a.x} ${a.y + 3}` }, "svg-point"),
        preview(pts, ctx) {
            return pts.length === 1 ? [this.create(pts, ctx)] : [];
        },
    },
    line: {
        clicks: 2,
        create: ([a, b]) => el("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y }, "svg-line"),
        preview(pts, ctx) {
            return pts.length === 2 ? [this.create(pts, ctx)] : [];
        },
    },
    circle: {
        clicks: 2,
        create: ([c, p]) => el("circle", { cx: c.x, cy: c.y, r: dist(c, p) }, "svg-circle"),
        preview(pts, ctx) {
            if (pts.length < 2)
                return [];
            return [this.create(pts, ctx), guideLine(pts[0], pts[1])];
        },
    },
    arc: {
        clicks: 3,
        create(pts, { ccw }) {
            if (pts.length < 3)
                return null;
            const [c, p1, p2] = pts;
            const d = arcPath(c, dist(c, p1), radians(c, p1), radians(c, p2), ccw);
            return d ? el("path", { d }, "svg-arc") : null;
        },
        preview(pts, ctx) {
            if (pts.length < 2)
                return [];
            const [c, p1] = pts;
            const r = dist(c, p1);
            const out = [
                el("circle", { cx: c.x, cy: c.y, r }, "svg-guide"),
                guideLine(c, p1),
            ];
            if (pts.length === 3) {
                const arc = this.create(pts, ctx);
                if (arc)
                    out.push(arc);
                out.push(guideLine(c, onCircle(c, r, radians(c, pts[2]))));
            }
            return out;
        },
    },
};
export class SvgDrawer {
    #camara;
    #svg;
    #grid;
    #layer;
    #figures = [];
    #abort = new AbortController();
    #minDistance;
    #tool = null;
    #points = [];
    #lastPoint = { x: 0, y: 0 };
    #preview = [];
    #strong = false;
    #ccw;
    #updatePosition;
    constructor(svg, grid, layer, options = {}) {
        this.#camara = new Camera();
        this.#svg = svg;
        this.#grid = new GridLayer(grid, this.#camara);
        this.#layer = layer;
        this.#minDistance = options.minDistance ?? 1;
        this.#ccw = true;
        this.#updatePosition = options.updatePosition;
        const opts = { signal: this.#abort.signal };
        svg.addEventListener("pointerdown", this.#onClick, opts);
        svg.addEventListener("pointermove", this.#onMove, opts);
        svg.addEventListener("contextmenu", this.#onContextMenu, opts);
        svg.addEventListener("wheel", (e) => {
            e.preventDefault();
            const rect = svg.getBoundingClientRect();
            const point = this.#snap({ x: e.clientX - rect.left, y: e.clientY - rect.top });
            this.#camara.incZoom(point, e.deltaY < 0 ? 1 : -1);
            this.draw();
        }, { passive: false });
        svg.parentElement.addEventListener("keydown", (e) => {
            if (e.key !== 'Shift')
                return;
            this.#ccw = false;
            if (this.drawing)
                this.#drawPreview();
        });
        svg.parentElement.addEventListener("keyup", (e) => {
            if (e.key !== 'Shift')
                return;
            this.#ccw = true;
            if (this.drawing)
                this.#drawPreview();
        });
        svg.parentElement.addEventListener("blur", () => {
            this.#ccw = true;
            if (this.drawing)
                this.#drawPreview();
        });
    }
    get tool() {
        return this.#tool;
    }
    set tool(value) {
        this.cancel();
        this.#tool = value;
        this.#svg.classList.toggle("svg-drawer-active", value !== null);
    }
    get points() {
        return this.#points;
    }
    get drawing() {
        return this.#points.length > 0;
    }
    showGrid(show) {
        this.#grid.showGrid(show);
    }
    changeZoom(delta) {
        this.#camara.incZoom({ x: this.#camara.width / 2, y: this.#camara.height / 2 }, delta);
    }
    draw() {
        this.#camara.setViewportSize(this.#svg.clientWidth, this.#svg.clientHeight);
        this.#grid.render();
        this.#layer.innerHTML = "";
        for (let f of this.#figures) {
            const tool = TOOLS[f.tool];
            const shape = tool.create(this.#camara.pointsToScreen(f.points), { ccw: true });
            if (!shape)
                return;
            shape.classList.add("svg-shape");
            if (f.strong)
                shape.classList.add("strong");
            this.#layer.appendChild(shape);
        }
        if (this.drawing)
            this.#drawPreview();
    }
    setStrong(strong) {
        this.#strong = strong;
    }
    cancel() {
        this.#points = [];
        this.#clearPreview();
    }
    clean() {
        this.#figures.length = 0;
        this.cancel();
        this.#camara.reset();
        this.draw();
    }
    #drawPreview() {
        if (!this.#tool)
            return;
        const tool = TOOLS[this.#tool];
        this.#clearPreview();
        this.#preview = tool.preview(this.#camara.pointsToScreen([...this.#points, this.#lastPoint]), { ccw: this.#ccw });
        for (const item of this.#preview) {
            item.classList.add("svg-preview");
            this.#layer.appendChild(item);
        }
    }
    #snap(p) {
        if (this.#grid.visible) {
            const snapped = this.#grid.snap(p, DIST_IMAN);
            if (snapped)
                return snapped;
        }
        return p;
    }
    #toSnapPoint(e) {
        const rect = this.#svg.getBoundingClientRect();
        return this.#snap({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    }
    #onCreate(tool, strong, points) {
        if (tool === 'arc' && !this.#ccw) {
            let t = points[points.length - 1];
            points[points.length - 1] = points[points.length - 2];
            points[points.length - 2] = t;
        }
        this.#figures.push({ tool, strong, points });
    }
    #onClick = (e) => {
        if (!this.#tool)
            return;
        const tool = TOOLS[this.#tool];
        if (!tool)
            return;
        const p = this.#camara.screenToWorld(this.#toSnapPoint(e));
        if (this.#points.length > 0 && dist(this.#camara.worldToScreen(p), this.#camara.worldToScreen(this.#points[this.#points.length - 1])) < this.#minDistance)
            return;
        const pts = [...this.#points, p];
        if (pts.length < tool.clicks) {
            this.#points = pts;
            return;
        }
        const shape = tool.create(this.#camara.pointsToScreen(pts), { ccw: this.#ccw });
        if (!shape)
            return;
        this.#onCreate(this.#tool, this.#strong, pts);
        this.cancel();
        shape.classList.add("svg-shape");
        if (this.#strong)
            shape.classList.add("strong");
        this.#layer.appendChild(shape);
        if (this.#tool == "line")
            this.#points = [p];
    };
    #onMove = (e) => {
        this.#lastPoint = this.#camara.screenToWorld(this.#toSnapPoint(e));
        if (!this.#tool || this.#points.length === 0) {
            this.#updatePosition(this.#lastPoint, this.#lastPoint);
            return;
        }
        this.#drawPreview();
        this.#updatePosition(this.#points[0], this.#lastPoint);
    };
    #onContextMenu = (e) => {
        if (!this.drawing)
            return;
        e.preventDefault();
        this.cancel();
    };
    #clearPreview() {
        for (const item of this.#preview)
            item.remove();
        this.#preview = [];
    }
}
//# sourceMappingURL=SvgDrawer.js.map