import { SvgDrawer } from "./SVG/SvgDrawer.js";
import { drawing, grid, draw, test, nuevo, command, toolBar, posicion, rejilla, imanes, invertir, grosor, workspace, distancia, snapBar, virtual } from "./vista/vista.js";
import { simulacio } from "./simulacion/simulacio.js";
import { dist, angle } from "./SVG/SvgAuxiliar.js";
import { GeometryStore } from "./GeometrySnap/GeometryStore.js";
import { SnapManager } from "./GeometrySnap/SnapManager.js";
const store = new GeometryStore();
const snap = new SnapManager(store);
const drawer = new SvgDrawer(drawing, grid, draw, store, snap, updatePosition);
drawer.tool = "select";
function syncViewportSize() { drawer.redraw(); }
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
function actualizarImanesActivos() {
    const is = Array.from((document.querySelectorAll(".iman.real"))).filter(b => b.pressed).map(b => b.dataset.type);
    drawer.setSnaps(is, virtual.pressed);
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
document.querySelectorAll(".iman").forEach(b => {
    b.addEventListener("change", () => {
        localStorage.setItem(String(b.dataset.type), b.pressed ? "pressed" : "");
        actualizarImanesActivos();
    });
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
document.querySelectorAll(".iman").forEach(i => {
    i.pressed = localStorage.getItem(String(i.dataset.type)) == "pressed";
});
actualizarImanesActivos();
//# sourceMappingURL=dibutec.js.map