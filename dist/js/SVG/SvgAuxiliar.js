const SVG_NS = "http://www.w3.org/2000/svg";
const TAU = Math.PI * 2;
export function dist(a, b) {
    return Math.hypot(b.x - a.x, b.y - a.y);
}
export function radians(c, p) {
    return Math.atan2(p.y - c.y, p.x - c.x);
}
export function angle(c, p) {
    return Math.atan2(p.y - c.y, p.x - c.x) * 180 / Math.PI;
}
export function onCircle(c, r, a) {
    return { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) };
}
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
function mod(a) {
    return ((a % TAU) + TAU) % TAU;
}
function round(n) {
    return Math.round(n * 1000) / 1000;
}
//# sourceMappingURL=SvgAuxiliar.js.map