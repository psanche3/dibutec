/**
 * SvgDrawer: crea elementos SVG a partir de clics del ratón sobre un <svg>.
 *
 * Herramientas:
 *   "line"    clic 1: punto inicial · clic 2: punto final
 *   "circle"  clic 1: centro · clic 2: punto del perímetro (define el radio)
 *   "arc"     clic 1: centro · clic 2: radio y ángulo inicial · clic 3: ángulo final
 *             (del 3.er punto solo importa el ángulo respecto al centro)
 *
 * Mientras se dibuja se muestra una vista previa que sigue al ratón.
 * Un clic a menos de `minDistance` del primer punto se ignora (así no se crean
 * líneas ni círculos de tamaño cero). Escape cancela el dibujo en curso.
 *
 * Los elementos se crean con las clases "svg-shape" y "svg-line" / "svg-circle" /
 * "svg-arc". Estilos por defecto en svg-drawer.css.
 */

export type ShapeTool = "point" | "line" | "circle" | "arc";

export interface Point {
	x: number;
	y: number;
}

export interface SvgDrawerOptions {
	/** Grupo donde se añaden las figuras (por defecto, el propio <svg>). */
	layer?: SVGGElement | SVGSVGElement;
	/** Se llama cada vez que se completa una figura. */
	onCreate?: (shape: SVGElement, tool: ShapeTool) => void;
	/** Distancia mínima (en unidades del SVG) respecto al primer punto. Por defecto 1. */
	minDistance?: number;
	/** Sentido del arco desde el ángulo inicial al final. Por defecto "counterclockwise". */
	arcDirection?: "clockwise" | "counterclockwise";
}

// ---------- Geometría y utilidades ----------

const SVG_NS = "http://www.w3.org/2000/svg";
const TAU = Math.PI * 2;

const dist = (a: Point, b: Point): number => Math.hypot(b.x - a.x, b.y - a.y);
const angleOf = (c: Point, p: Point): number => Math.atan2(p.y - c.y, p.x - c.x);
const mod = (a: number): number => ((a % TAU) + TAU) % TAU;
const round = (n: number): number => Math.round(n * 1000) / 1000;
const onCircle = (c: Point, r: number, a: number): Point => ({
	x: c.x + r * Math.cos(a),
	y: c.y + r * Math.sin(a),
});

function el<K extends keyof SVGElementTagNameMap>(
	tag: K,
	attrs: Record<string, number | string>,
	...classes: string[]
): SVGElementTagNameMap[K] {
	const e = document.createElementNS(SVG_NS, tag);
	for (const [k, v] of Object.entries(attrs)) {
		e.setAttribute(k, typeof v === "number" ? String(round(v)) : v);
	}
	e.classList.add(...classes);
	return e;
}

const guideLine = (a: Point, b: Point) =>
	el("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y }, "svg-guide");

/**
 * Trazado de un arco de centro c y radio r, de a0 a a1 (radianes).
 * Devuelve null si el arco es degenerado (ángulo final == inicial).
 */
function arcPath(c: Point, r: number, a0: number, a1: number, ccw: boolean): string | null {
	// En SVG el eje Y va hacia abajo: ángulo creciente = sentido horario en pantalla.
	const delta = ccw ? mod(a0 - a1) : mod(a1 - a0);
	if (delta < 1e-6) return null;
	const large = delta > Math.PI ? 1 : 0;
	const sweep = ccw ? 0 : 1;
	const s = onCircle(c, r, a0);
	const e = onCircle(c, r, a1);
	return `M ${round(s.x)} ${round(s.y)} A ${round(r)} ${round(r)} 0 ${large} ${sweep} ${round(e.x)} ${round(e.y)}`;
}

// ---------- Definición de cada herramienta ----------

interface Ctx {
	ccw: boolean;
}

interface ToolDef {
	/** Número de clics necesarios para completar la figura. */
	clicks: number;
	/** Elementos de vista previa. `pts` incluye la posición actual del ratón como último punto. */
	preview(pts: Point[], ctx: Ctx): SVGElement[];
	/** Figura definitiva con `clicks` puntos, o null si queda degenerada. */
	create(pts: Point[], ctx: Ctx): SVGElement | null;
}

const TOOLS: Record<ShapeTool, ToolDef> = {
	point: {
		clicks: 1,
		//create: ([a]) => el("line", { x1: a.x-1, y1: a.y-1, x2: a.x+1, y2: a.y+1 }, "svg-point"),
		create: ([a]) => el("path", { d: `M ${a.x - 3} ${a.y} L ${a.x + 3} ${a.y} M ${a.x} ${a.y - 3} L ${a.x} ${a.y + 3}` }, "svg-point"),
		preview(pts, ctx) {
			return pts.length === 1 ? [this.create(pts, ctx)!] : [];
		},
	},

	line: {
		clicks: 2,
		create: ([a, b]) => el("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y }, "svg-line"),
		preview(pts, ctx) {
			return pts.length === 2 ? [this.create(pts, ctx)!] : [];
		},
	},

	circle: {
		clicks: 2,
		create: ([c, p]) => el("circle", { cx: c.x, cy: c.y, r: dist(c, p) }, "svg-circle"),
		preview(pts, ctx) {
			if (pts.length < 2) return [];
			return [this.create(pts, ctx)!, guideLine(pts[0], pts[1])];
		},
	},

	arc: {
		clicks: 3,
		create(pts, { ccw }) {
			if (pts.length < 3) return null;
			const [c, p1, p2] = pts;
			const d = arcPath(c, dist(c, p1), angleOf(c, p1), angleOf(c, p2), ccw);
			return d ? el("path", { d }, "svg-arc") : null;
		},
		preview(pts, ctx) {
			if (pts.length < 2) return [];
			const [c, p1] = pts;
			const r = dist(c, p1);
			const out: SVGElement[] = [
				el("circle", { cx: c.x, cy: c.y, r }, "svg-guide"),
				guideLine(c, p1),
			];
			if (pts.length === 3) {
				const arc = this.create(pts, ctx);
				if (arc) out.push(arc);
				out.push(guideLine(c, onCircle(c, r, angleOf(c, pts[2]))));
			}
			return out;
		},
	},
};

// ---------- Clase principal ----------

export class SvgDrawer {
	readonly svg: SVGSVGElement;
	readonly layer: SVGGElement | SVGSVGElement;

	readonly #abort = new AbortController();
	readonly #minDistance: number;
	readonly #ccw: boolean;
	readonly #onCreate?: SvgDrawerOptions["onCreate"];

	#tool: ShapeTool | null = null;
	#points: Point[] = [];
	#preview: SVGElement[] = [];

	constructor(svg: SVGSVGElement, options: SvgDrawerOptions = {}) {
		this.svg = svg;
		this.layer = options.layer ?? svg;
		this.#minDistance = options.minDistance ?? 1;
		this.#ccw = (options.arcDirection ?? "counterclockwise") === "counterclockwise";
		this.#onCreate = options.onCreate;

		const opts = { signal: this.#abort.signal };
		svg.addEventListener("click", this.#onClick, opts);
		svg.addEventListener("pointermove", this.#onMove, opts);
		svg.addEventListener("contextmenu", this.#onContextMenu, opts);
		window.addEventListener("keydown", this.#onKeyDown, opts);
	}

	/** Herramienta activa, o null si no se dibuja. */
	get tool(): ShapeTool | null {
		return this.#tool;
	}
	set tool(value: ShapeTool | null) {
		this.cancel();
		this.#tool = value;
		this.svg.classList.toggle("svg-drawer-active", value !== null);
	}

	/** true si hay una figura a medias. */
	get drawing(): boolean {
		return this.#points.length > 0;
	}

	/** Descarta la figura en curso. */
	cancel(): void {
		this.#points = [];
		this.#clearPreview();
	}

	/** Desactiva la herramienta y retira todos los listeners. */
	dispose(): void {
		this.tool = null;
		this.#abort.abort();
	}

	// ---------- Internos ----------

	/** Coordenadas del ratón en el sistema de la capa (respeta viewBox, zoom y transformaciones). */
	#toPoint(e: MouseEvent): Point {
		const m = this.layer.getScreenCTM();
		if (!m) return { x: e.clientX, y: e.clientY };
		const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
		return { x: p.x, y: p.y };
	}

	#onClick = (e: MouseEvent): void => {
		if (!this.#tool) return;
		const def = TOOLS[this.#tool];
		const p = this.#toPoint(e);

		// Ignorar un clic en el mismo punto que el primero
		if (this.#points.length > 0 && dist(p, this.#points[0]) < this.#minDistance) return;

		const pts = [...this.#points, p];
		if (pts.length < def.clicks) {
			this.#points = pts;
			return;
		}

		const shape = def.create(pts, { ccw: this.#ccw });
		if (!shape) return; // degenerada (p. ej. arco con ángulo final == inicial)

		this.cancel();
		shape.classList.add("svg-shape");
		this.layer.appendChild(shape);
		this.#onCreate?.(shape, this.#tool);
	};

	#onMove = (e: MouseEvent): void => {
		if (!this.#tool || this.#points.length === 0) return;
		const def = TOOLS[this.#tool];

		this.#clearPreview();
		this.#preview = def.preview([...this.#points, this.#toPoint(e)], { ccw: this.#ccw });
		for (const item of this.#preview) {
			item.classList.add("svg-preview");
			this.layer.appendChild(item);
		}
	};

	#onContextMenu = (e: MouseEvent): void => {
		if (!this.drawing) return; // sin figura en curso, se deja el menú contextual normal
		e.preventDefault();        // evita que aparezca el menú del navegador
		this.cancel();
	};

	#onKeyDown = (e: KeyboardEvent): void => {
		if (e.key === "Escape" && this.drawing) this.cancel();
	};

	#clearPreview(): void {
		for (const item of this.#preview) item.remove();
		this.#preview = [];
	}
}
