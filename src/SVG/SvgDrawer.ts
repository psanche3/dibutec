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
 * Un clic a menos de `minDistance` del primer punto se ignora (así no se crean líneas ni círculos de tamaño cero).
 * 
 * Escape cancela el dibujo en curso.
 * La tecla Shift hace que se dibujen los arcos en sentido horario
 *
 * Los elementos se crean con las clases "svg-shape" y "svg-line" / "svg-circle" / "svg-arc".
 * Estilos por defecto en svg-drawer.css.
 */

import { GeometryStore } from "../GeometrySnap/GeometryStore.js";
import { SnapManager } from "../GeometrySnap/SnapManager.js";
import { PointRole } from "../GeometrySnap/types.js";
import { Camera } from "../vista/Camera.js";
import { GridLayer } from "../vista/GridLayer.js";
import { imanes, snapBar, virtual } from "../vista/vista.js";
import { radians, arcPath, dist, el, guideLine, onCircle } from "./SvgAuxiliar.js";

// ---------- Definición de cada herramienta ----------

type ToolDef = {
	/** Número de clics necesarios para completar la figura. */
	clicks: number;
	/** Elementos de vista previa. `pts` incluye la posición actual del ratón como último punto. */
	preview(pts: Point[], ccw: boolean): SVGElement[];
	/** Figura definitiva con `clicks` puntos, o null si queda degenerada. */
	create(pts: Point[], ccw: boolean): SVGElement | null;
}

const DIST_IMAN = 12;	// Distancia para capturar iman en pixeles (unidades de pantalla)

const TOOLS: Record<string, ToolDef> = {
	point: {
		// TODO: si ya existe un punto idéntico (distancia inferior a minDistance), no añadirlo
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
		create(pts, ccw) {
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

	#store = new GeometryStore();
	#snap = new SnapManager(this.#store);
	#snapPointer: SVGElement = el("path", { d: `M -3 -3 L 3 3 M -3  3 L 3 -3` }, "svg-snap");
	//#snapPointer: SVGElement = el("circle", { cx: 0, cy: 0, r: 10 }, "svg-circle");

	#abort = new AbortController();
	#minDistance: number;

	#tool: string | null = null;
	#points: Point[] = [];
	#lastPoint: Point = { x: 0, y: 0 };
	#preview: SVGElement[] = [];
	#strong: boolean = false;
	#ccw: boolean;

	#updatePosition: (prev: Point, last: Point) => void;	// Función para mostrar posición, distancia y ángulo

	constructor(svg: SVGElement, grid: SVGGElement, layer: SVGGElement, updatePosition: (prev: Point, last: Point) => void) {
		this.#camara = new Camera();
		this.#svg = svg;
		this.#grid = new GridLayer(grid, this.#camara);
		this.#layer = layer;
		this.#minDistance = 1;	// Distancia mínima (en unidades del SVG) respecto al punto anterior para considerar que es un punto diferente. Por defecto 1.
		this.#ccw = true;		// Dibujar arco en sentido anti-horario
		this.#updatePosition = updatePosition;

		//this.#hideSnap();
		this.#svg.appendChild(this.#snapPointer);
		//this.#snapPointer.style.display = "none";

		const opts = { signal: this.#abort.signal };
		svg.addEventListener("pointerdown", this.#onClick, opts);
		svg.addEventListener("pointermove", this.#onMove, opts);
		svg.addEventListener("contextmenu", this.#onContextMenu, opts);

		// Zoom con la rueda
		svg.addEventListener("wheel", (e: WheelEvent) => {
			e.preventDefault();
			const rect = svg.getBoundingClientRect();
			//const point = this.#snapGrid({ x: e.clientX - rect.left, y: e.clientY - rect.top });
			const point = this.#lastPoint;
			this.#camara.incZoom(point, e.deltaY < 0 ? 1 : -1);
			this.redraw();
		},
			{ passive: false },
		);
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

	set ccw(ccw: boolean) {
		this.#ccw = ccw;
		if (this.drawing) this.#drawPreview();
	}

	showGrid(show: boolean) {
		this.#grid.showGrid(show);
	}

	// Canviar zoom con les tecles '+' i '-'
	changeZoom(delta: number) {
		this.#camara.incZoom({ x: this.#camara.width / 2, y: this.#camara.height / 2 }, delta);
	}

	redraw(): void {
		this.#camara.setViewportSize(this.#svg.clientWidth, this.#svg.clientHeight);

		// Dibujar rejilla
		this.#grid.render();

		// Dibujar figuras
		this.#layer.innerHTML = "";
		for (let f of this.#store.getFigures()) {
			let points: Point[] = [];
			if (f.geometry.type == 'point') points.push(f.geometry.position);
			else if (f.geometry.type == 'line') points.push(f.geometry.a, f.geometry.b);
			else if (f.geometry.type == 'circle') points.push(f.geometry.center, { x: f.geometry.center.x + f.geometry.radius, y: f.geometry.center.y });
			else if (f.geometry.type == 'arc') {
				const center = f.geometry.center;
				const radius = f.geometry.radius;
				const startAngle = f.geometry.startAngle; // En radianes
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

	addFigure(tool: string, strong: boolean, points: Point[]) {
		if (tool == 'point') this.#store.addFigure({ type: tool, position: points[0] }, strong);
		else if (tool == 'line') this.#store.addFigure({ type: tool, a: points[0], b: points[1] }, strong);
		else if (tool == 'circle') this.#store.addFigure({ type: tool, center: points[0], radius: dist(points[0], points[1]) }, strong);
		else if (tool == 'arc') {
			const center = points[0];
			const radius = dist(points[0], points[1]);
			const { startAngle, sweepAngle } = this.getArcAngles(points[0], points[1], points[2]);
			this.#store.addFigure({ type: tool, center, radius, startAngle, sweepAngle }, strong);
		}
	}

	getArcAngles(center: Point, startPoint: Point, endPoint: Point, counterClockwise = true) {
		// 1. Calcular el ángulo inicial y final en radianes (rango de -PI a PI)
		let startAngle = Math.atan2(startPoint.y - center.y, startPoint.x - center.x);
		let endAngle = Math.atan2(endPoint.y - center.y, endPoint.x - center.x);

		// 2. Calcular el incremento de ángulo (sweep angle)
		let sweepAngle = endAngle - startAngle;

		// 3. Normalizar el incremento para evitar saltos bruscos al cruzar el eje X negativo (-PI / PI)
		const TWO_PI = 2 * Math.PI;

		if (!counterClockwise) {
			// Sentido horario (en sistemas con eje Y hacia abajo como Canvas/SVG)
			if (sweepAngle < 0) sweepAngle += TWO_PI;
		} else {
			// Sentido antihorario
			if (sweepAngle > 0) sweepAngle -= TWO_PI;
		}

		return {
			startAngle,	// En radianes
			sweepAngle	// En radianes
		};
	}

	/** Descarta la figura en curso. */
	cancel(): void {
		this.#points = [];
		this.#clearPreview();
	}

	/** Desactiva la herramienta y retira todos los listeners. */
	clean(): void {
		this.#store.clean();
		this.cancel();
		this.#camara.reset();
		this.redraw();
	}

	// ---------- Internos ----------

	#drawPreview() {
		if (!this.#tool) return;
		const tool = TOOLS[this.#tool];
		this.#clearPreview();
		this.#preview = tool.preview(this.#camara.pointsToScreen([...this.#points, this.#lastPoint]), this.#ccw);
		for (const item of this.#preview) {
			item.classList.add("svg-preview");
			this.#layer.appendChild(item);
		}
	}

	#snapGrid(p: Point): Point {
		if (this.#grid.visible) {
			const snapped = this.#grid.snap(p, DIST_IMAN);   // imán de 12 px
			if (snapped) return snapped;
		}
		return p;
	}

	/** Coordenadas del ratón en el sistema de la capa (respeta viewBox, zoom y transformaciones). */
	/*
	#toSnapPoint(e: MouseEvent): Point {
		const rect = this.#svg.getBoundingClientRect();
		return this.#snapGrid({ x: e.clientX - rect.left, y: e.clientY - rect.top });
	}
	*/

	#onCreate(tool: string, strong: boolean, points: Point[]) {
		if (tool === 'arc' && !this.#ccw) {
			let t = points[points.length - 1];
			points[points.length - 1] = points[points.length - 2];
			points[points.length - 2] = t;
		}
		this.addFigure(tool, strong, points);
	}

	#onClick = (e: MouseEvent): void => {
		if (e.button !== 0) return;
		if (!this.#tool) return;

		const tool = TOOLS[this.#tool];
		if (!tool) return;

		//const p = this.#camara.screenToWorld(this.#toSnapPoint(e));
		const p = this.#lastPoint;

		// Ignorar un clic en el mismo punto que el anterior
		if (this.#points.length > 0 && dist(this.#camara.worldToScreen(p), this.#camara.worldToScreen(this.#points[this.#points.length - 1])) < this.#minDistance) return;

		const pts = [...this.#points, p];
		if (pts.length < tool.clicks) {
			this.#points = pts;
			return;
		}

		const shape = tool.create(this.#camara.pointsToScreen(pts), this.#ccw);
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
		//this.#lastPoint = this.#camara.screenToWorld(this.#toSnapPoint(e));
		//this.#lastPoint = this.#snapWorld(this.#toSnapPoint(e));
		this.#lastPoint = this.#snapWorld(this.#toScreen(e));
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

	#toScreen(e: MouseEvent): Point {
		const rect = this.#svg.getBoundingClientRect();
		return { x: e.clientX - rect.left, y: e.clientY - rect.top };
	}	

	/** Recibe un punto en pantalla y devuelve el punto del mundo ya con snap. */
	#snapWorld(screen: Point): Point {
		const world = this.#camara.screenToWorld(screen);
		if (!snapBar.active) return world;

		// 1) Snap a puntos de figuras (mundo)
		// TODO: tenir una variable que canviï quan canviïn els botons dels imans per no haver de fer-ho cada vegada
		const imans = snapBar.others;
		const tipus = imans.filter(i => i.pressed).map(i => <PointRole>i.dataset.type);
		const hit = this.#snap.snap(world, this.#camara.scale, {
			roles: tipus,
			allowVirtual: virtual.pressed
		});
		if (hit) {
			this.#drawSnap(this.#camara.worldToScreen(hit.position));
			return hit.position;
		}

		// 2) Snap a la rejilla (pantalla → mundo)
		if (this.#grid.visible) {
			const snapped = this.#grid.snap(screen, DIST_IMAN);
			if (snapped) {
				this.#drawSnap(snapped);
				return this.#camara.screenToWorld(snapped);
			}
		}

		this.#hideSnap();
		return world;
	}

	#drawSnap(point: Point) {
		this.#snapPointer.style.transform = `translate(${point.x}px, ${point.y}px)`;
		this.#snapPointer.classList.remove("hide");
	}

	#hideSnap() {
		this.#snapPointer.classList.add("hide");
	}
}
