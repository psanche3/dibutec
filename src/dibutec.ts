import { SvgDrawer } from "./SVG/SvgDrawer.js";
import { drawing, grid, draw, test, nuevo, command, toolBar, posicion, rejilla, imanes, invertir, grosor, workspace, distancia, snapBar, virtual } from "./vista/vista.js";
import { simulacio } from "./simulacion/simulacio.js";
import { dist, angle } from "./SVG/SvgAuxiliar.js";
import { GeometryStore } from "./GeometrySnap/GeometryStore.js";
import { SnapManager } from "./GeometrySnap/SnapManager.js";
import { ToggleButton } from "./vista/toggleButtons/ToggleButton.js";

//import './GeometrySnap/demo.js';
//import { store } from './GeometrySnap/demo.js';

// Crear area de dibujo (y gestor)
const store = new GeometryStore();
const snap = new SnapManager(store);
const drawer = new SvgDrawer(drawing, grid, draw, store, snap, updatePosition);
drawer.tool = "select";

// Detectar cambios en tamaño del área de dibujo
function syncViewportSize(): void { drawer.redraw(); }
new ResizeObserver(syncViewportSize).observe(drawing);
syncViewportSize();

function updatePosition(prev: Point, last: Point): void {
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

function actualizarImanesActivos() {
	const is = Array.from((document.querySelectorAll(".iman.real"))).filter(b => (<ToggleButton>b).pressed).map(b => <string>(<ToggleButton>b).dataset.type);		
	drawer.setSnaps(is, virtual.pressed);
}


// Gestionar botones

// Nuevo (reiniciar)
// TODO: guardar si hay modificaciones
nuevo.addEventListener("click", () => {
	command.value = "";
	drawer.clean();
});

// Seleccionar herramienta
toolBar.bar.addEventListener("change", () => {
	drawer.tool = toolBar.selected!.id;
});

// Executar simulación al clicar el botón 'test'
test.addEventListener("click", simulacio);


// Gestionar eventos en la ventana: redimensionar, teclas y foco

window.addEventListener("resize", syncViewportSize);

window.addEventListener("keydown", (ev) => {
	if (ev.key === "Escape" && drawer.drawing) drawer.cancel();	// Cancelar la figura que está a medio dibujar
	if (ev.key === 'Shift') drawer.ccw = false;	// Cambiar sentido de dibujo de los arcos (sentido horario)
});

window.addEventListener("keyup", (ev: KeyboardEvent) => {
	if (ev.key === 'Shift') drawer.ccw = true;	// Recuperar sentido de dibujo de los arcos (sentido anti-horario)
});

window.addEventListener("blur", () => {
	drawer.ccw = true;							// Recuperar sentido de dibujo de los arcos (sentido anti-horario)
});


// Teclas '+' y '-' cuando el workspace tiene el foco (ampliar y reducir)
workspace.addEventListener("keydown", (ev) => {
	if (ev.key != "+" && ev.key != "-") return;

	drawer.changeZoom(ev.key == "+" ? 1 : -1);
});


// Gestionar cambios en el estado de los botones y guardar estado en localStorage

invertir.addEventListener("change", () => {
	localStorage.setItem("invertir", invertir.pressed ? "pressed" : "");
	if (invertir.pressed) drawing.classList.add("invertir");
	else drawing.classList.remove("invertir");
});

rejilla.addEventListener("change", () => {
	localStorage.setItem("rejilla", rejilla.pressed ? "pressed" : "");
	drawer.showGrid(rejilla.pressed);
});

grosor.addEventListener("change", () => {
	localStorage.setItem("grosor", grosor.pressed ? "pressed" : "");
	drawer.setStrong(grosor.pressed);
});

imanes.addEventListener("change", () => {
	localStorage.setItem("imanes", imanes.pressed ? "pressed" : "");
});

document.querySelectorAll(".iman").forEach(b => {
	b.addEventListener("change", () => {
		localStorage.setItem(String((<ToggleButton>b).dataset.type), (<ToggleButton>b).pressed ? "pressed" : "");
		// Actualizar imanes activos
		actualizarImanesActivos();
	});
});


// Recuperar estado de los botones de localStorage

if (localStorage.getItem("invertir")) {
	invertir.pressed = true;
	drawing.classList.add("invertir");
}
if (localStorage.getItem("rejilla")) {
	rejilla.pressed = true;
	drawer.showGrid(true);
}
if (localStorage.getItem("grosor")) {
	grosor.pressed = true;
	drawer.setStrong(true);
}

if (localStorage.getItem("imanes")) snapBar.active = true;

document.querySelectorAll(".iman").forEach(i => {
	(<ToggleButton>i).pressed = localStorage.getItem(String((<ToggleButton>i).dataset.type)) == "pressed";
});

actualizarImanesActivos();


// Crear figuras para probar imanes
/*
for (let f of store.getFigures()) {
	console.log(f.geometry);
	if (f.geometry.type == 'line') drawer.addFigure(f.geometry.type, f.strong, [f.geometry.a, f.geometry.b]);
	else if (f.geometry.type == 'circle') drawer.addFigure(f.geometry.type, f.strong, [f.geometry.center, { x: f.geometry.center.x + f.geometry.radius, y: f.geometry.center.y }]);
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

		drawer.addFigure(f.geometry.type, f.strong, [center, startPoint, endPoint]);
	}
}

drawer.redraw();
*/
