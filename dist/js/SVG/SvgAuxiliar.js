const SVG_NS = "http://www.w3.org/2000/svg";
const TAU = Math.PI * 2;
export const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
export const radians = (c, p) => Math.atan2(p.y - c.y, p.x - c.x);
export const angle = (c, p) => Math.atan2(p.y - c.y, p.x - c.x) * 180 / Math.PI;
const mod = (a) => ((a % TAU) + TAU) % TAU;
const round = (n) => Math.round(n * 1000) / 1000;
export const onCircle = (c, r, a) => ({
    x: c.x + r * Math.cos(a),
    y: c.y + r * Math.sin(a),
});
export function el(tag, attrs, ...classes) {
    const e = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
        e.setAttribute(k, typeof v === "number" ? String(round(v)) : v);
    }
    e.classList.add(...classes);
    return e;
}
export function guideLine(a, b) {
    return el("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y }, "svg-guide");
}
export function arcPath(c, r, a0, a1, ccw) {
    const delta = ccw ? mod(a0 - a1) : mod(a1 - a0);
    if (delta < 1e-6)
        return null;
    const large = delta > Math.PI ? 1 : 0;
    const sweep = ccw ? 0 : 1;
    const s = onCircle(c, r, a0);
    const e = onCircle(c, r, a1);
    return `M ${round(s.x)} ${round(s.y)} A ${round(r)} ${round(r)} 0 ${large} ${sweep} ${round(e.x)} ${round(e.y)}`;
}
//# sourceMappingURL=SvgAuxiliar.js.map