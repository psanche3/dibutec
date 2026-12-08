const SVG_NS = "http://www.w3.org/2000/svg";
const TAU = Math.PI * 2;
const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const angleOf = (c, p) => Math.atan2(p.y - c.y, p.x - c.x);
const mod = (a) => ((a % TAU) + TAU) % TAU;
const round = (n) => Math.round(n * 1000) / 1000;
const onCircle = (c, r, a) => ({
    x: c.x + r * Math.cos(a),
    y: c.y + r * Math.sin(a),
});
function el(tag, attrs, ...classes) {
    const e = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
        e.setAttribute(k, typeof v === "number" ? String(round(v)) : v);
    }
    e.classList.add(...classes);
    return e;
}
const guideLine = (a, b) => el("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y }, "svg-guide");
function arcPath(c, r, a0, a1, ccw) {
    const delta = ccw ? mod(a0 - a1) : mod(a1 - a0);
    if (delta < 1e-6)
        return null;
    const large = delta > Math.PI ? 1 : 0;
    const sweep = ccw ? 0 : 1;
    const s = onCircle(c, r, a0);
    const e = onCircle(c, r, a1);
    return `M ${round(s.x)} ${round(s.y)} A ${round(r)} ${round(r)} 0 ${large} ${sweep} ${round(e.x)} ${round(e.y)}`;
}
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
            const d = arcPath(c, dist(c, p1), angleOf(c, p1), angleOf(c, p2), ccw);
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
                out.push(guideLine(c, onCircle(c, r, angleOf(c, pts[2]))));
            }
            return out;
        },
    },
};
export class SvgDrawer {
    svg;
    layer;
    #abort = new AbortController();
    #minDistance;
    #ccw;
    #onCreate;
    #tool = null;
    #points = [];
    #preview = [];
    #strong = false;
    constructor(svg, options = {}) {
        this.svg = svg;
        this.layer = options.layer ?? svg;
        this.#minDistance = options.minDistance ?? 1e-6;
        this.#ccw = (options.arcDirection ?? "counterclockwise") === "counterclockwise";
        this.#onCreate = options.onCreate;
        const opts = { signal: this.#abort.signal };
        svg.addEventListener("click", this.#onClick, opts);
        svg.addEventListener("pointermove", this.#onMove, opts);
        svg.addEventListener("contextmenu", this.#onContextMenu, opts);
    }
    get tool() {
        return this.#tool;
    }
    set tool(value) {
        this.cancel();
        this.#tool = value;
        this.svg.classList.toggle("svg-drawer-active", value !== null);
    }
    get drawing() {
        return this.#points.length > 0;
    }
    setStrong(strong) {
        this.#strong = strong;
    }
    cancel() {
        this.#points = [];
        this.#clearPreview();
    }
    dispose() {
        this.#tool = null;
        this.#abort.abort();
    }
    #toPoint(e) {
        const m = this.layer.getScreenCTM();
        if (!m)
            return { x: e.clientX, y: e.clientY };
        const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
        return { x: p.x, y: p.y };
    }
    #onClick = (e) => {
        if (!this.#tool)
            return;
        const tool = TOOLS[this.#tool];
        if (!tool)
            return;
        const p = this.#toPoint(e);
        if (this.#points.length > 0 && dist(p, this.#points[this.#points.length - 1]) < this.#minDistance)
            return;
        const pts = [...this.#points, p];
        if (pts.length < tool.clicks) {
            this.#points = pts;
            return;
        }
        const shape = tool.create(pts, { ccw: this.#ccw });
        if (!shape)
            return;
        this.cancel();
        shape.classList.add("svg-shape");
        if (this.#strong)
            shape.classList.add("strong");
        this.layer.appendChild(shape);
        this.#onCreate?.(shape, this.#tool);
        if (this.#tool == "line")
            this.#points = [p];
    };
    #onMove = (e) => {
        if (!this.#tool || this.#points.length === 0)
            return;
        const def = TOOLS[this.#tool];
        this.#clearPreview();
        this.#preview = def.preview([...this.#points, this.#toPoint(e)], { ccw: this.#ccw });
        for (const item of this.#preview) {
            item.classList.add("svg-preview");
            this.layer.appendChild(item);
        }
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
//# sourceMappingURL=svg-drawer.js.map