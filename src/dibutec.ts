import { Camera } from "./vista/Camera.js";
import { GridLayer } from "./vista/GridLayer.js";
import { ShapeTool, SvgDrawer } from "./vista/svg-drawer.js";
import { drawing, grid, draw, test, nuevo, command, exclusiveBar, posicion, rejilla, imanes, invertir, grosor, workspace } from "./vista/vista.js";
import { simulacio } from "./vista/simulacio.js";

/** Sensibilidad del zoom: factor = exp(-delta * k). Una muesca de ratón (~100) ≈ ×1.1. */
const ZOOM_SENSITIVITY = 0.001;
const MAX_WHEEL_DELTA = 200;

//const status = query<HTMLDivElement>("#status");

// Escala 1, (0,0) en el centro de la vista, Y hacia arriba.
const camera = new Camera({ scale: 1, minScale: 0.01, maxScale: 1000 });

// Capas
const gridLayer = new GridLayer(grid, camera);

const drawer = new SvgDrawer(
	document.querySelector("svg")!,
	{
		onCreate: (shape, tool) => console.log("Creado:", tool, shape),
		layer: draw
	});

drawer.tool = "point";

// Tamaño del área de dibujo
function syncViewportSize(): void {
	camera.setViewportSize(drawing.clientWidth, drawing.clientHeight);
}

new ResizeObserver(syncViewportSize).observe(drawing);
syncViewportSize();

let lastPointer = { x: 0, y: 0 };
function updateStatus(): void {
	const w = camera.screenToWorld(lastPointer);
	//status.textContent = `x: ${w.x.toFixed(2)}  y: ${w.y.toFixed(2)}  |  escala: ${camera.scale.toFixed(3)}`;
	posicion.textContent = `${formatearNumero(w.x, 4)}, ${formatearNumero(w.y, 4)}`;
}

function formatearNumero(num: number, precision = 4) {
	if (num === 0) return "0";

	// Si el valor absoluto es menor a 0.01 (1e-2), fuerza notación exponencial
	if (Math.abs(num) < 1e-2) return num.toExponential(precision - 1);

	return num.toPrecision(precision);
}


camera.subscribe(updateStatus);
updateStatus();


// GESTORES DE EVENTOS

// Reiniciar
// TODO: detectar si ha habido cambios y preguntar si se quiere guardar
nuevo.addEventListener("click", () => {
	draw.innerHTML = "";
	command.value = "";
});

// Seleccionar figura
exclusiveBar.bar.addEventListener("change", () => {
	drawer.tool = <ShapeTool>exclusiveBar.selected!.id;
});

// Movimiento del ratón
drawing.addEventListener("pointermove", (e: PointerEvent) => {
	const rect = drawing.getBoundingClientRect();
	// TODO: lastPointer se deberia pasar a coordenadas de mundo, no de pantalla
	lastPointer = { x: e.clientX - rect.left, y: e.clientY - rect.top };
	if (rejilla.pressed && imanes.pressed) {
		// TODO: revisar !!!
		const snapped = gridLayer.snap(lastPointer, 8);   // imán de 8 px
		if (snapped) {
			//console.log(`Iman: ${snapped.x}, ${snapped.y}`);
			//console.log(`Last: ${lastPointer.x}, ${lastPointer.y}`);
			lastPointer = camera.worldToScreen({ x: snapped.x, y: snapped.y });
			//console.log(`Last 2: ${lastPointer.x}, ${lastPointer.y}`);
		}
	}
	updateStatus();
});

// Zoom con la rueda
drawing.addEventListener("wheel", (e: WheelEvent) => {
		e.preventDefault();

		// Normalizar a píxeles: ratones y trackpads usan modos/magnitudes distintos.
		let delta = e.deltaY;
		if (e.deltaMode === WheelEvent.DOM_DELTA_LINE) delta *= 16;
		else if (e.deltaMode === WheelEvent.DOM_DELTA_PAGE) delta *= camera.height;
		delta = Math.max(-MAX_WHEEL_DELTA, Math.min(MAX_WHEEL_DELTA, delta));

		const rect = drawing.getBoundingClientRect();
		camera.zoomAt({ x: e.clientX - rect.left, y: e.clientY - rect.top }, Math.exp(-delta * ZOOM_SENSITIVITY));
	},
	{ passive: false },
);

// Redimensionar finestra
window.addEventListener("resize", syncViewportSize);

window.addEventListener("keydown", (ev) => {
	if (ev.key === "Escape" && drawer.drawing) drawer.cancel();
});

workspace.addEventListener("keydown", (ev) => {
	if (ev.key != "+" && ev.key != "-") return;
		
	const rect = drawing.getBoundingClientRect();
	const delta = ev.key != "+" ? 100 : -100
	camera.zoomAt({ x: rect.width / 2, y: rect.height / 2 }, Math.exp(-delta * ZOOM_SENSITIVITY));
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
//gridLayer.showGrid(rejilla.pressed);
if (localStorage.getItem("grosor")) {
	grosor.pressed = true;
	drawer.setStrong(true);
}

if (localStorage.getItem("imanes")) imanes.pressed = true;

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