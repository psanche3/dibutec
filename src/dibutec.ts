import { SvgDrawer } from "./SVG/SvgDrawer.js";
import { drawing, grid, draw, test, nuevo, command, exclusiveBar, posicion, rejilla, imanes, invertir, grosor, workspace, distancia, enablerBar } from "./vista/vista.js";
import { simulacio } from "./simulacion/simulacio.js";
import { dist, angle } from "./SVG/SvgAuxiliar.js";

const drawer = new SvgDrawer(drawing, grid, draw, { updatePosition });

drawer.tool = "select";

// Detectar cambios en tamaño del área de dibujo
function syncViewportSize(): void { drawer.draw(); }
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



// GESTORES DE EVENTOS

// Reiniciar
// TODO: detectar si ha habido cambios y preguntar si se quiere guardar
nuevo.addEventListener("click", () => {
	command.value = "";
	drawer.clean();
});

// Seleccionar figura
exclusiveBar.bar.addEventListener("change", () => {
	drawer.tool = exclusiveBar.selected!.id;
});

// Tecla cuando el workspace tiene el foco (ampliar y reducir)
workspace.addEventListener("keydown", (ev) => {
	if (ev.key != "+" && ev.key != "-") return;

	drawer.changeZoom(ev.key == "+" ? 1 : -1);
});

// Redimensionar ventana
window.addEventListener("resize", syncViewportSize);

// Tecla en cualquier lugar de la ventana (Escape, ...)
window.addEventListener("keydown", (ev) => {
	if (ev.key === "Escape" && drawer.drawing) drawer.cancel();
	if (ev.key === 'Shift') drawer.ccw = false;
});

window.addEventListener("keyup", (ev: KeyboardEvent) => {
	if (ev.key === 'Shift') drawer.ccw = true;
});

window.addEventListener("blur", () => {
	drawer.ccw = true;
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
	drawer.showGrid(true);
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
	drawer.showGrid(rejilla.pressed);
});

grosor.addEventListener("change", () => {
	localStorage.setItem("grosor", grosor.pressed ? "pressed" : "");
	drawer.setStrong(grosor.pressed);
});

imanes.addEventListener("change", () => {
	localStorage.setItem("imanes", imanes.pressed ? "pressed" : "");
});
