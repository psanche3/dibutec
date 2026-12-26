import { TWO_PI } from "../GeometrySnap/math.js";
import { SNAP_DISTANCE } from "../GeometrySnap/SnapManager.js";
import { Camera } from "../vista/Camera.js";
import { GridLayer } from "../vista/GridLayer.js";
import { snapBar } from "../vista/vista.js";
import { radians, arcPath, dist, el, guideLine, onCircle } from "./SvgAuxiliar.js";
const R_POINT = 5;
const TOOLS = {
    point: {
        clicks: 1,
        create: ([a]) => el("path", { d: `M ${a.x - R_POINT} ${a.y} L ${a.x + R_POINT} ${a.y} M ${a.x} ${a.y - R_POINT} L ${a.x} ${a.y + R_POINT}` }, "svg-point"),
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
        create(pts, ccw) {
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
    #store;
    #snap;
    #snapPointer;
    #snapsSelected = [];
    #snapVirtual = false;
    #abort = new AbortController();
    #minDistance;
    #tool = null;
    #points = [];
    #lastPoint = { x: 0, y: 0 };
    #preview = [];
    #strong = false;
    #ccw;
    #updatePosition;
    constructor(svg, grid, layer, store, snap, updatePosition) {
        this.#camara = new Camera();
        this.#svg = svg;
        this.#grid = new GridLayer(grid, this.#camara);
        this.#layer = layer;
        this.#minDistance = 1;
        this.#ccw = true;
        this.#updatePosition = updatePosition;
        this.#store = store;
        this.#snap = snap;
        this.#snapPointer = el("path", { d: `M -${R_POINT} -${R_POINT} L ${R_POINT} ${R_POINT} M -${R_POINT} ${R_POINT} L ${R_POINT} -${R_POINT}` }, "svg-snap");
        this.#svg.appendChild(this.#snapPointer);
        this.#hideSnap();
        const opts = { signal: this.#abort.signal };
        svg.addEventListener("pointerdown", this.#onClick, opts);
        svg.addEventListener("pointermove", this.#onMove, opts);
        svg.addEventListener("pointerleave", () => this.#hideSnap(), opts);
        svg.addEventListener("contextmenu", this.#onContextMenu, opts);
        svg.addEventListener("wheel", (e) => {
            e.preventDefault();
            const point = this.#camara.worldToScreen(this.#lastPoint);
            this.#camara.incZoom(point, e.deltaY < 0 ? 1 : -1);
            this.redraw();
        }, { passive: false });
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
    set ccw(ccw) {
        this.#ccw = ccw;
        if (this.drawing)
            this.#drawPreview();
    }
    showGrid(show) {
        this.#grid.showGrid(show);
    }
    changeZoom(delta) {
        this.#camara.incZoom({ x: this.#camara.width / 2, y: this.#camara.height / 2 }, delta);
        this.redraw();
    }
    redraw() {
        this.#camara.setViewportSize(this.#svg.clientWidth, this.#svg.clientHeight);
        this.#grid.render();
        this.#layer.innerHTML = "";
        for (let f of this.#store.getFigures()) {
            let points = [];
            if (f.geometry.type == 'point')
                points.push(f.geometry.position);
            else if (f.geometry.type == 'line')
                points.push(f.geometry.a, f.geometry.b);
            else if (f.geometry.type == 'circle')
                points.push(f.geometry.center, { x: f.geometry.center.x + f.geometry.radius, y: f.geometry.center.y });
            else if (f.geometry.type == 'arc') {
                const center = f.geometry.center;
                const radius = f.geometry.radius;
                const startAngle = f.geometry.startAngle;
                const endAngle = startAngle + f.geometry.sweepAngle;
                const startPoint = {
                    x: center.x + radius * Math.cos(startAngle),
                    y: center.y + radius * Math.sin(startAngle)
                };
                const endPoint = {
                    x: center.x + radius * Math.cos(endAngle),
                    y: center.y + radius * Math.sin(endAngle)
                };
                points.push(center, startPoint, endPoint);
            }
            const tool = TOOLS[f.geometry.type];
            const shape = tool.create(this.#camara.pointsToScreen(points), true);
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
    setSnaps(snaps, virtual) {
        this.#snapsSelected = snaps;
        this.#snapVirtual = virtual;
    }
    addFigure(tool, strong, points) {
        if (tool == 'point')
            this.#store.addFigure({ type: tool, position: points[0] }, strong);
        else if (tool == 'line')
            this.#store.addFigure({ type: tool, a: points[0], b: points[1] }, strong);
        else if (tool == 'circle')
            this.#store.addFigure({ type: tool, center: points[0], radius: dist(points[0], points[1]) }, strong);
        else if (tool == 'arc') {
            const center = points[0];
            const radius = dist(points[0], points[1]);
            if (!this.#ccw) {
                let t = points[points.length - 1];
                points[points.length - 1] = points[points.length - 2];
                points[points.length - 2] = t;
            }
            const { startAngle, sweepAngle } = this.getArcAngles(points[0], points[1], points[2], true);
            this.#store.addFigure({ type: tool, center, radius, startAngle, sweepAngle }, strong);
        }
    }
    getArcAngles(center, startPoint, endPoint, counterClockwise) {
        let startAngle = Math.atan2(startPoint.y - center.y, startPoint.x - center.x);
        let endAngle = Math.atan2(endPoint.y - center.y, endPoint.x - center.x);
        let sweepAngle = endAngle - startAngle;
        if (counterClockwise) {
            if (sweepAngle < 0)
                sweepAngle += TWO_PI;
        }
        else {
            if (sweepAngle > 0)
                sweepAngle -= TWO_PI;
        }
        return {
            startAngle,
            sweepAngle
        };
    }
    cancel() {
        this.#points = [];
        this.#clearPreview();
    }
    clean() {
        this.#store.clean();
        this.cancel();
        this.#camara.reset();
        this.redraw();
    }
    #drawPreview() {
        if (!this.#tool)
            return;
        const tool = TOOLS[this.#tool];
        this.#clearPreview();
        this.#preview = tool.preview(this.#camara.pointsToScreen([...this.#points, this.#lastPoint]), this.#ccw);
        for (const item of this.#preview) {
            item.classList.add("svg-preview");
            this.#layer.appendChild(item);
        }
    }
    #onCreate(tool, strong, points) {
        this.addFigure(tool, strong, points);
    }
    #onClick = (e) => {
        if (e.button !== 0)
            return;
        if (!this.#tool)
            return;
        const tool = TOOLS[this.#tool];
        if (!tool)
            return;
        const p = this.#lastPoint;
        if (this.#points.length > 0 && dist(this.#camara.worldToScreen(p), this.#camara.worldToScreen(this.#points[this.#points.length - 1])) < this.#minDistance)
            return;
        const pts = [...this.#points, p];
        if (pts.length < tool.clicks) {
            this.#points = pts;
            return;
        }
        const shape = tool.create(this.#camara.pointsToScreen(pts), this.#ccw);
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
        this.#lastPoint = this.#snapWorld(this.#toScreen(e));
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
    #toScreen(e) {
        const rect = this.#svg.getBoundingClientRect();
        return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }
    #snapWorld(screen) {
        const world = this.#camara.screenToWorld(screen);
        if (!snapBar.active)
            return world;
        const hit = this.#snap.snap(world, this.#camara.scale, {
            roles: this.#snapsSelected,
            allowVirtual: this.#snapVirtual
        });
        if (hit) {
            this.#drawSnap(this.#camara.worldToScreen(hit.position));
            return hit.position;
        }
        if (this.#grid.visible) {
            const snapped = this.#grid.snap(screen, SNAP_DISTANCE);
            if (snapped) {
                console.log("Iman rejilla");
                this.#drawSnap(snapped);
                return this.#camara.screenToWorld(snapped);
            }
        }
        this.#hideSnap();
        return world;
    }
    #getSnapTypes(hit) {
        const types = new Set();
        hit.matchedRelations.forEach(mr => {
            mr.participants.forEach(p => {
                types.add(p.role);
            });
        });
        return Array.from(types);
    }
    #drawSnap(point) {
        this.#snapPointer.style.transform = `translate(${point.x}px, ${point.y}px)`;
        this.#snapPointer.classList.remove("hide");
    }
    #hideSnap() {
        this.#snapPointer.classList.add("hide");
    }
}
//# sourceMappingURL=SvgDrawer.js.map