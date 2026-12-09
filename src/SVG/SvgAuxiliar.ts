// ---------- Geometría y utilidades ----------

const SVG_NS = "http://www.w3.org/2000/svg";
const TAU = Math.PI * 2;

export function dist(a: Point, b: Point): number {
	return Math.hypot(b.x - a.x, b.y - a.y);
}

export function radians(c: Point, p: Point): number {
	return Math.atan2(p.y - c.y, p.x - c.x);
}

export function angle(c: Point, p: Point): number {
	return Math.atan2(p.y - c.y, p.x - c.x) * 180 / Math.PI;
}

export function onCircle(c: Point, r: number, a: number): Point { 
	return { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) }
}

export function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, number | string>, ...classes: string[]): SVGElementTagNameMap[K] {
	const e = document.createElementNS(SVG_NS, tag);
	for (const [k, v] of Object.entries(attrs)) {
		e.setAttribute(k, typeof v === "number" ? String(round(v)) : v);
	}
	e.classList.add(...classes);
	return e;
}

export function guideLine(a: Point, b: Point) {
	return el("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y }, "svg-guide");
}

/**
 * Trazado de un arco de centro c y radio r, de a0 a a1 (radianes).
 * Devuelve null si el arco es degenerado (ángulo final == inicial).
 */
export function arcPath(c: Point, r: number, a0: number, a1: number, ccw: boolean): string | null {
	// En SVG el eje Y va hacia abajo: ángulo creciente = sentido horario en pantalla.
	const delta = ccw ? mod(a0 - a1) : mod(a1 - a0);
	if (delta < 1e-6) return null;
	const large = delta > Math.PI ? 1 : 0;
	const sweep = ccw ? 0 : 1;
	const s = onCircle(c, r, a0);
	const e = onCircle(c, r, a1);
	return `M ${round(s.x)} ${round(s.y)} A ${round(r)} ${round(r)} 0 ${large} ${sweep} ${round(e.x)} ${round(e.y)}`;
}


function mod(a: number): number { 
	return ((a % TAU) + TAU) % TAU; 
}

function round(n: number): number { 
	return Math.round(n * 1000) / 1000; 
}
