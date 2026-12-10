import { Camera } from "./vista/Camera.js";
import { GridLayer } from "./vista/GridLayer.js";
import { SvgDrawer } from "./SVG/SvgDrawer.js";
import { drawing, grid, draw, test, nuevo, command, exclusiveBar, posicion, rejilla, imanes, invertir, grosor, workspace, distancia } from "./vista/vista.js";
import { simulacio } from "./simulacion/simulacio.js";
import { dist, angle } from "./SVG/SvgAuxiliar.js";
const DIST_IMAN = 12;
const camara = new Camera({ zoomLevel: 0, minZoomLevel: -32, maxZoomLevel: 48 });
const gridLayer = new GridLayer(grid, camara);
const drawer = new SvgDrawer(document.querySelector("svg"), {
    onCreate: (shape, tool) => console.log("Creado:", tool, shape),
    layer: draw,
    snap
});
function snap(p) {
    if (rejilla.pressed && imanes.pressed) {
        const snapped = gridLayer.snap(p, DIST_IMAN);
        if (snapped)
            return snapped;
    }
    return p;
}
drawer.tool = "select";
function syncViewportSize() {
    camara.setViewportSize(drawing.clientWidth, drawing.clientHeight);
}
new ResizeObserver(syncViewportSize).observe(drawing);
syncViewportSize();
let prevWorldPointer = { x: 0, y: 0 };
let lastWorldPointer = { x: 0, y: 0 };
let lastDrawingPointer = { x: 0, y: 0 };
function updateStatus() {
    const w = lastWorldPointer;
    posicion.textContent = `${formatearNumero(w.x, 4)}, ${formatearNumero(w.y, 4)}`;
    const d = dist(prevWorldPointer, lastWorldPointer);
    const a = angle(prevWorldPointer, lastWorldPointer);
    distancia.innerHTML = `D ${formatearNumero(d, 4)} &nbsp; A ${formatearNumero(a, 4)}`;
}
function formatearNumero(num, precision = 4) {
    if (Math.abs(num) < 1e-9)
        return "0";
    if (Math.abs(num) < 1e-2)
        return num.toExponential(precision - 1);
    return num.toPrecision(precision);
}
camara.subscribe(updateStatus);
updateStatus();
nuevo.addEventListener("click", () => {
    draw.innerHTML = "";
    command.value = "";
    drawer.cancel();
});
exclusiveBar.bar.addEventListener("change", () => {
    drawer.tool = exclusiveBar.selected.id;
});
drawing.addEventListener("pointermove", (e) => {
    const rect = drawing.getBoundingClientRect();
    lastDrawingPointer = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    lastWorldPointer = camara.screenToWorld(lastDrawingPointer);
    if (rejilla.pressed && imanes.pressed) {
        const snapped = gridLayer.snap(lastDrawingPointer, DIST_IMAN);
        if (snapped) {
            lastDrawingPointer = snapped;
            lastWorldPointer = camara.screenToWorld(snapped);
        }
    }
    updateStatus();
});
drawing.addEventListener("pointerdown", (e) => {
    if (drawer.tool === "arc" && drawer.points.length == 1)
        return;
    prevWorldPointer = lastWorldPointer;
    updateStatus();
});
drawing.addEventListener("wheel", (e) => {
    e.preventDefault();
    camara.incZoom(lastDrawingPointer, e.deltaY < 0 ? 1 : -1);
}, { passive: false });
workspace.addEventListener("keydown", (ev) => {
    if (ev.key != "+" && ev.key != "-")
        return;
    const delta = ev.key == "+" ? 1 : -1;
    camara.incZoom({ x: camara.width / 2, y: camara.height / 2 }, delta);
});
window.addEventListener("resize", syncViewportSize);
window.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && drawer.drawing)
        drawer.cancel();
});
test.addEventListener("click", simulacio);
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
if (localStorage.getItem("imanes"))
    imanes.pressed = true;
invertir.addEventListener("change", () => {
    localStorage.setItem("invertir", invertir.pressed ? "pressed" : "");
    if (invertir.pressed)
        drawing.classList.add("invertir");
    else
        drawing.classList.remove("invertir");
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
//# sourceMappingURL=dibutec.js.map