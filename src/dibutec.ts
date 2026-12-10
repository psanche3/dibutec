import { Camera } from "./vista/Camera.js";
import { GridLayer } from "./vista/GridLayer.js";
import { SvgDrawer } from "./SVG/SvgDrawer.js";
import { drawing, grid, draw, test, nuevo, command, exclusiveBar, posicion, rejilla, imanes, invertir, grosor, workspace, distancia, enablerBar } from "./vista/vista.js";
import { simulacio } from "./simulacion/simulacio.js";
import { dist, angle } from "./SVG/SvgAuxiliar.js";

/** Sensibilidad del zoom: factor = exp(-delta * k). Una muesca de ratón (~100) ≈ ×1.1. */
const DIST_IMAN = 12;

// Escala 1, (0,0) en el centro de la vista, Y hacia arriba.
const camara = new Camera({ zoomLevel: 0, minZoomLevel: -32, maxZoomLevel: 48 });

const figures: SShape[] = [];

// Capas
const gridLayer = new GridLayer(grid, camara);

const drawer = new SvgDrawer(
	document.querySelector("svg")!,
	{
		onCreate: (tool, strong, points) => {
			for (let i = 0; i < points.length; ++i) points[i] = camara.screenToWorld(points[i]);
			//console.log("Creado:", tool, points);
			figures.push({tool, strong, points});
		},
		layer: draw,
		snap,
		updatePosition
	});

function snap(p: Point): Point {
	if (rejilla.pressed && imanes.pressed) {
		const snapped = gridLayer.snap(p, DIST_IMAN);   // imán de 12 px
		if (snapped) return snapped;
	}
	return p;
}

drawer.tool = "select";

// Tamaño del área de dibujo
function syncViewportSize(): void {
	camara.setViewportSize(drawing.clientWidth, drawing.clientHeight);
	redibujar();
}

new ResizeObserver(syncViewportSize).observe(drawing);
syncViewportSize();

function updatePosition(prev: Point, last: Point): void {
	prev = camara.screenToWorld(prev);
	last = camara.screenToWorld(last);
	posicion.textContent = `${formatearNumero(last.x, 4)}, ${formatearNumero(last.y, 4)}`;
	const d = dist(prev, last);
	const a = angle(prev, last);
	distancia.innerHTML = `D ${formatearNumero(d, 4)} &nbsp; A ${formatearNumero(a, 4)}`;
}

function formatearNumero(num: number, precision = 4) {
	if (Math.abs(num) < 1e-9) return "0";

	// Si el valor absoluto es menor a 0.01 (1e-2), fuerza notación exponencial
	if (Math.abs(num) < 1e-2) return num.toExponential(precision - 1);

	return num.toPrecision(precision);
}

function redibujar() {
	// Dibujar rejilla
	gridLayer.render();

	// Dibujar figuras
	const f = figures.map(f => {
		const points = f.points.map(p => camara.worldToScreen(p));
		return {tool: f.tool, strong: f.strong, points}
	});
	drawer.draw(f);
}



// GESTORES DE EVENTOS

// Reiniciar
// TODO: detectar si ha habido cambios y preguntar si se quiere guardar
nuevo.addEventListener("click", () => {
	figures.length = 0;
	command.value = "";
	drawer.cancel();
	camara.reset();
	redibujar();
});

// Seleccionar figura
exclusiveBar.bar.addEventListener("change", () => {
	drawer.tool = exclusiveBar.selected!.id;
});

// Zoom con la rueda
drawing.addEventListener("wheel", (e: WheelEvent) => {
		e.preventDefault();
		const rect = drawing.getBoundingClientRect();
		const point = snap({ x: e.clientX - rect.left, y: e.clientY - rect.top });
		camara.incZoom(point, e.deltaY < 0 ? 1 : -1);
		redibujar();
	},
	{ passive: false },
);

// Tecla cuando el workspace tiene el foco (ampliar y reducir)
workspace.addEventListener("keydown", (ev) => {
	if (ev.key != "+" && ev.key != "-") return;
		
	const delta = ev.key == "+" ? 1 : -1
	camara.incZoom({ x: camara.width / 2, y: camara.height / 2 }, delta);
});

// Redimensionar ventana
window.addEventListener("resize", syncViewportSize);

// Tecla en cualquier lugar de la ventana (Escape, ...)
window.addEventListener("keydown", (ev) => {
	if (ev.key === "Escape" && drawer.drawing) drawer.cancel();
});

// Test
test.addEventListener("click", simulacio);

//
if (localStorage.getItem("invertir")) {
	invertir.pressed = true;
	drawing.classList.add("invertir");
}
if (localStorage.getItem("rejilla")) {
	rejilla.pressed = true;
	gridLayer.showGrid(true);
}
if (localStorage.getItem("grosor")) {
	grosor.pressed = true;
	drawer.setStrong(true);
}

if (localStorage.getItem("imanes")) enablerBar.active = true;

//
invertir.addEventListener("change", () => {
	localStorage.setItem("invertir", invertir.pressed ? "pressed" : "");
	if (invertir.pressed) drawing.classList.add("invertir");
	else drawing.classList.remove("invertir");
});

rejilla.addEventListener("change", () => {
	localStorage.setItem("rejilla", rejilla.pressed ? "pressed" : "");
	gridLayer.showGrid(rejilla.pressed);
});

grosor.addEventListener("change", () => {
	localStorage.setItem("grosor", grosor.pressed ? "pressed" : "");
	drawer.setStrong(grosor.pressed);
});

imanes.addEventListener("change", () => {
	localStorage.setItem("imanes", imanes.pressed ? "pressed" : "");
});