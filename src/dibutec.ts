import { Camera } from "./vista/Camera.js";
import { GridLayer } from "./vista/GridLayer.js";
import { EnablerToggleBar, ExclusiveToggleBar } from "./vista/toggleButtons/toggle-bars.js";
import { ShapeTool, SvgDrawer } from "./vista/svg-drawer.js";
import { drawing, grid, draw, test, nuevo, command } from "./vista/vista.js";
import { simulacio } from "./vista/simulacio.js";

const enablerBar = new EnablerToggleBar(document.getElementById("enabler")!);
const exclusiveBar = new ExclusiveToggleBar(document.getElementById("exclusive")!);
const names: ShapeTool[] = ["point", "line", "circle", "arc"];

/** Sensibilidad del zoom: factor = exp(-delta * k). Una muesca de ratón (~100) ≈ ×1.1. */
const ZOOM_SENSITIVITY = 0.001;
const MAX_WHEEL_DELTA = 200;

//const status = query<HTMLDivElement>("#status");

// Escala 1, (0,0) en el centro de la vista, Y hacia arriba.
const camera = new Camera({ scale: 1, minScale: 0.01, maxScale: 1000 });

// Capas
new GridLayer(grid, camera);

const drawer = new SvgDrawer(
	document.querySelector("svg")!,
	{ 
		onCreate: (shape, tool) => console.log("Creado:", tool, shape), 
		layer: draw
	});

drawer.tool = "point";

exclusiveBar.bar.addEventListener("change", () => {
	const i = exclusiveBar.buttons.indexOf(exclusiveBar.selected!);
	drawer.tool = names[i] ?? null;
});

// Tamaño del área de dibujo
function syncViewportSize(): void {
	camera.setViewportSize(drawing.clientWidth, drawing.clientHeight);
}

new ResizeObserver(syncViewportSize).observe(drawing);
window.addEventListener("resize", syncViewportSize);
syncViewportSize();

// Zoom con la rueda
drawing.addEventListener(
	"wheel",
	(e: WheelEvent) => {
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

// Barra de estado (útil para comprobar la proyección)
let lastPointer = { x: 0, y: 0 };
function updateStatus(): void {
	const w = camera.screenToWorld(lastPointer);
	//status.textContent = `x: ${w.x.toFixed(2)}  y: ${w.y.toFixed(2)}  |  escala: ${camera.scale.toFixed(3)}`;
	//console.log(`x: ${w.x.toFixed(2)}  y: ${w.y.toFixed(2)}  |  escala: ${camera.scale.toFixed(3)}`);

}

drawing.addEventListener("pointermove", (e: PointerEvent) => {
	const rect = drawing.getBoundingClientRect();
	lastPointer = { x: e.clientX - rect.left, y: e.clientY - rect.top };
	updateStatus();
});

camera.subscribe(updateStatus);
updateStatus();

// Gestores de eventos
nuevo.addEventListener("click", () => {
	draw.innerHTML = "";
	command.value = "";
});

test.addEventListener("click", simulacio);
