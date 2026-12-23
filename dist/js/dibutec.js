import { SvgDrawer } from "./SVG/SvgDrawer.js";
import { drawing, grid, draw, test, nuevo, command, toolBar, posicion, rejilla, imanes, invertir, grosor, workspace, distancia, snapBar } from "./vista/vista.js";
import { simulacio } from "./simulacion/simulacio.js";
import { dist, angle } from "./SVG/SvgAuxiliar.js";
import './ProvaPuntsNotablesEtc/demo.js';
import { store } from './ProvaPuntsNotablesEtc/demo.js';
const drawer = new SvgDrawer(drawing, grid, draw, updatePosition);
drawer.tool = "select";
function syncViewportSize() { drawer.draw(); }
new ResizeObserver(syncViewportSize).observe(drawing);
syncViewportSize();
function updatePosition(prev, last) {
    posicion.textContent = `${formatearNumero(last.x, 4)}, ${formatearNumero(last.y, 4)}`;
    const d = dist(prev, last);
    const a = angle(prev, last);
    distancia.innerHTML = `D ${formatearNumero(d, 4)} &nbsp; A ${formatearNumero(a, 4)}`;
}
function formatearNumero(num, precision = 4) {
    if (Math.abs(num) < 1e-9)
        return "0";
    if (Math.abs(num) < 1e-2)
        return num.toExponential(precision - 1);
    return num.toPrecision(precision);
}
nuevo.addEventListener("click", () => {
    command.value = "";
    drawer.clean();
});
toolBar.bar.addEventListener("change", () => {
    drawer.tool = toolBar.selected.id;
});
test.addEventListener("click", simulacio);
window.addEventListener("resize", syncViewportSize);
window.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && drawer.drawing)
        drawer.cancel();
    if (ev.key === 'Shift')
        drawer.ccw = false;
});
window.addEventListener("keyup", (ev) => {
    if (ev.key === 'Shift')
        drawer.ccw = true;
});
window.addEventListener("blur", () => {
    drawer.ccw = true;
});
workspace.addEventListener("keydown", (ev) => {
    if (ev.key != "+" && ev.key != "-")
        return;
    drawer.changeZoom(ev.key == "+" ? 1 : -1);
});
invertir.addEventListener("change", () => {
    localStorage.setItem("invertir", invertir.pressed ? "pressed" : "");
    if (invertir.pressed)
        drawing.classList.add("invertir");
    else
        drawing.classList.remove("invertir");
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
if (localStorage.getItem("imanes"))
    snapBar.active = true;
for (let f of store.getFigures()) {
    console.log(f.geometry);
    if (f.geometry.type == 'line')
        drawer.addFigure(f.geometry.type, f.strong, [f.geometry.a, f.geometry.b]);
    else if (f.geometry.type == 'circle')
        drawer.addFigure(f.geometry.type, f.strong, [f.geometry.center, { x: f.geometry.center.x + f.geometry.radius, y: f.geometry.center.y }]);
    else if (f.geometry.type == 'arc') {
        const center = f.geometry.center;
        const radius = f.geometry.radius;
        const startAngle = f.geometry.startAngle;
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
drawer.draw();
//# sourceMappingURL=dibutec.js.map