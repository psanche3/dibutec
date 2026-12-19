/**
 * SvgDrawer: crea elementos SVG a partir de clics del ratón sobre un <svg>.
 *
 * Herramientas:
 *   "point"   clic 1: punto
 *   "line"    clic 1: punto inicial · clic 2: punto final
 *   "circle"  clic 1: centro · clic 2: punto del perímetro (define el radio)
 *   "arc"     clic 1: centro · clic 2: radio y ángulo inicial · clic 3: ángulo final
 *             (del 3.er punto solo importa el ángulo respecto al centro)
 *
 * Mientras se dibuja se muestra una vista previa que sigue al ratón.
 * Un clic a menos de `minDistance` del primer punto se ignora (así no se crean
 * líneas ni círculos de tamaño cero). Escape cancela el dibujo en curso.
 *
 * Los elementos se crean con las clases "svg-shape" y "svg-line" / "svg-circle" / "svg-arc".
 * Estilos por defecto en svg-drawer.css.
 */

import { Camera } from "../vista/Camera.js";
import { GridLayer } from "../vista/GridLayer.js";
import { radians, arcPath, dist, el, guideLine, onCircle } from "./SvgAuxiliar.js";

export type SvgDrawerOptions = {
	/** Distancia mínima (en unidades del SVG) respecto al primer punto. Por defecto 1. */
	minDistance?: number;
	/** Sentido del arco desde el ángulo inicial al final. Por defecto "counterclockwise". */
	arcDirection?: "clockwise" | "counterclockwise";
	/** Método para mostrar la posición del ratón en la vista */
	updatePosition?: (prev: Point, last: Point) => void;
}

// ---------- Definición de cada herramienta ----------

type Ctx = {
	ccw: boolean;
}

type ToolDef = {
	/** Número de clics necesarios para completar la figura. */
	clicks: number;
	/** Elementos de vista previa. `pts` incluye la posición actual del ratón como último punto. */
	preview(pts: Point[], ctx: Ctx): SVGElement[];
	/** Figura definitiva con `clicks` puntos, o null si queda degenerada. */
	create(pts: Point[], ctx: Ctx): SVGElement | null;
}

/** Sensibilidad del zoom: factor = exp(-delta * k). Una muesca de ratón (~100) ≈ ×1.1. */
const DIST_IMAN = 12;

const TOOLS: Record<string, ToolDef> = {
	point: {
		// TODO: si ja existeix un punt idèntic (distància inferior a minDistance), no afegir-lo
		clicks: 1,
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
			const d = arcPath(c, dist(c, p1), radians(c, p1), radians(c, p2), ccw);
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
				out.push(guideLine(c, onCircle(c, r, radians(c, pts[2]))));
			}
			return out;
		},
	},
};

// ---------- Clase principal ----------

export class SvgDrawer {
	#camara: Camera;
	#svg: SVGElement;
	#grid: GridLayer;
	#layer: SVGGElement;

	#figures: SShape[] = [];

	readonly #abort = new AbortController();
	readonly #minDistance: number;

	#tool: string | null = null;
	#points: Point[] = [];
	#lastPoint: Point = {x: 0 , y: 0};
	#preview: SVGElement[] = [];
	#strong: boolean = false;
	#ccw: boolean;

	#updatePosition: (prev: Point, last: Point) => void;	// Función para actualizar posición, distancia y angulo

	constructor(svg: SVGElement, grid: SVGGElement, layer: SVGGElement, options: SvgDrawerOptions = {}) {
		this.#camara = new Camera();
		this.#svg = svg;
		this.#grid = new GridLayer(grid, this.#camara);
		this.#layer = layer;
		this.#minDistance = options.minDistance ?? 1;
		this.#ccw = true; //(options.arcDirection ?? "counterclockwise") === "counterclockwise";
		this.#updatePosition = options.updatePosition!;

		const opts = { signal: this.#abort.signal };
		svg.addEventListener("pointerdown", this.#onClick, opts);
		svg.addEventListener("pointermove", this.#onMove, opts);
		svg.addEventListener("contextmenu", this.#onContextMenu, opts);

		// Zoom con la rueda
		svg.addEventListener("wheel", (e: WheelEvent) => {
				e.preventDefault();
				const rect = svg.getBoundingClientRect();
				const point = this.#snap({ x: e.clientX - rect.left, y: e.clientY - rect.top });
				this.#camara.incZoom(point, e.deltaY < 0 ? 1 : -1);
				this.draw();
			},
			{ passive: false },
		);

		svg.parentElement!.addEventListener("keydown", (e: KeyboardEvent) => {
			if (e.key !== 'Shift') return;
			this.#ccw = false;
			if (this.drawing) this.#drawPreview();
		});
		
		svg.parentElement!.addEventListener("keyup", (e: KeyboardEvent) => {
			if (e.key !== 'Shift') return;
			this.#ccw = true;
			if (this.drawing) this.#drawPreview();
		});
		
		svg.parentElement!.addEventListener("blur", () => {
			this.#ccw = true;
			if (this.drawing) this.#drawPreview();
		});
	}

	/** Herramienta activa, o null si no se dibuja. */
	get tool(): string | null {
		return this.#tool;
	}

	set tool(value: string) {
		this.cancel();
		this.#tool = value;
		this.#svg.classList.toggle("svg-drawer-active", value !== null);
	}

	get points(): Point[] {
		return this.#points;
	}

	/** true si hay una figura a medias. */
	get drawing(): boolean {
		return this.#points.length > 0;
	}

	showGrid(show: boolean) {
		this.#grid.showGrid(show);
	}

	// Canviar zoom amb les tecles '+' i '-'
	changeZoom(delta: number) {
		this.#camara.incZoom({ x: this.#camara.width / 2, y: this.#camara.height / 2 }, delta);
	}

	draw(): void {
		this.#camara.setViewportSize(this.#svg.clientWidth, this.#svg.clientHeight);

		// Dibujar rejilla
		this.#grid.render();

		// Dibujar figuras
		this.#layer.innerHTML = "";
		for (let f of this.#figures) {
			const tool = TOOLS[f.tool];
			const shape = tool.create(this.#camara.pointsToScreen(f.points), { ccw: true });
			if (!shape) return; // degenerada (p. ej. arco con ángulo final == inicial)
			shape.classList.add("svg-shape");
			if (f.strong) shape.classList.add("strong");
			this.#layer.appendChild(shape);
		}

		// Dibujar preview
		if (this.drawing) this.#drawPreview();
	}

	setStrong(strong: boolean) {
		this.#strong = strong;
	}

	/** Descarta la figura en curso. */
	cancel(): void {
		this.#points = [];
		//this.#shapePoints = [];
		this.#clearPreview();
	}

	/** Desactiva la herramienta y retira todos los listeners. */
	clean(): void {
		this.#figures.length = 0;
		this.cancel();
		this.#camara.reset();
		this.draw();
	}

	// ---------- Internos ----------

	#drawPreview() {
		if (!this.#tool) return;
		const tool = TOOLS[this.#tool];
		this.#clearPreview();
		this.#preview = tool.preview(this.#camara.pointsToScreen([...this.#points, this.#lastPoint]), { ccw: this.#ccw });
		for (const item of this.#preview) {
			item.classList.add("svg-preview");
			this.#layer.appendChild(item);
		}
	}

	#snap(p: Point): Point {
		// TODO: obtenir les dades de imans quan es configuri
		if (this.#grid.visible/* && imanes.pressed*/) {
			const snapped = this.#grid.snap(p, DIST_IMAN);   // imán de 12 px
			if (snapped) return snapped;
		}
		return p;
	}

	/** Coordenadas del ratón en el sistema de la capa (respeta viewBox, zoom y transformaciones). */
	#toSnapPoint(e: MouseEvent): Point {
		const rect = this.#svg.getBoundingClientRect();
		return this.#snap({ x: e.clientX - rect.left, y: e.clientY - rect.top });
	}

	#onCreate(tool: string, strong: boolean, points: Point[]) {
		if (tool === 'arc' && !this.#ccw) {
			let t = points[points.length -1];
			points[points.length -1] = points[points.length -2];
			points[points.length -2] = t;
		}
		this.#figures.push({tool, strong, points/*: this.#camara.pointsToWorld(points)*/});
	}

	#onClick = (e: MouseEvent): void => {
		if (!this.#tool) return;
		
		const tool = TOOLS[this.#tool];
		if (!tool) return;

		const p = this.#camara.screenToWorld(this.#toSnapPoint(e));

		// Ignorar un clic en el mismo punto que el anterior
		if (this.#points.length > 0 && dist(this.#camara.worldToScreen(p), this.#camara.worldToScreen(this.#points[this.#points.length - 1])) < this.#minDistance) return;

		const pts = [...this.#points, p];
		if (pts.length < tool.clicks) {
			this.#points = pts;
			return;
		}

		const shape = tool.create(this.#camara.pointsToScreen(pts), { ccw: this.#ccw });
		if (!shape) return; // degenerada (p. ej. arco con ángulo final == inicial)

		this.#onCreate(this.#tool, this.#strong, pts);
		this.cancel();
		shape.classList.add("svg-shape");
		if (this.#strong) shape.classList.add("strong");
		this.#layer.appendChild(shape);

		// Si es una linea, añadir primer punto para la siguiente
		if (this.#tool == "line") this.#points = [p];
	};

	#onMove = (e: MouseEvent): void => {
		this.#lastPoint = this.#camara.screenToWorld(this.#toSnapPoint(e));
		if (!this.#tool || this.#points.length === 0) {
			this.#updatePosition(this.#lastPoint, this.#lastPoint);
			return;
		}

		this.#drawPreview();
		this.#updatePosition(this.#points[0], this.#lastPoint);
	};

	#onContextMenu = (e: MouseEvent): void => {
		if (!this.drawing) return;	// sin figura en curso, se deja el menú contextual normal
		e.preventDefault();			// evita que aparezca el menú del navegador
		this.cancel();				// cancela la figura que se estaba construyendo
	};

	#clearPreview(): void {
		for (const item of this.#preview) item.remove();
		this.#preview = [];
	}
}
