import { Camera } from "./vista/Camera.js";
import { GridLayer } from "./vista/GridLayer.js";
import { SvgDrawer } from "./vista/svg-drawer.js";
import { drawing, grid, draw, test, nuevo, command, exclusiveBar, posicion, rejilla, imanes } from "./vista/vista.js";
import { simulacio } from "./vista/simulacio.js";
const names = ["point", "line", "circle", "arc"];
const ZOOM_SENSITIVITY = 0.001;
const MAX_WHEEL_DELTA = 200;
const camera = new Camera({ scale: 1, minScale: 0.01, maxScale: 1000 });
const gridLayer = new GridLayer(grid, camera);
const drawer = new SvgDrawer(document.querySelector("svg"), {
    onCreate: (shape, tool) => console.log("Creado:", tool, shape),
    layer: draw
});
drawer.tool = "point";
function syncViewportSize() {
    camera.setViewportSize(drawing.clientWidth, drawing.clientHeight);
}
new ResizeObserver(syncViewportSize).observe(drawing);
syncViewportSize();
let lastPointer = { x: 0, y: 0 };
function updateStatus() {
    const w = camera.screenToWorld(lastPointer);
    posicion.textContent = `${formatearNumero(w.x, 4)}, ${formatearNumero(w.y, 4)}`;
}
function formatearNumero(num, precision = 4) {
    if (num === 0)
        return "0";
    if (Math.abs(num) < 1e-2)
        return num.toExponential(precision - 1);
    return num.toPrecision(precision);
}
camera.subscribe(updateStatus);
updateStatus();
nuevo.addEventListener("click", () => {
    draw.innerHTML = "";
    command.value = "";
});
exclusiveBar.bar.addEventListener("change", () => {
    const i = exclusiveBar.buttons.indexOf(exclusiveBar.selected);
    drawer.tool = names[i] ?? null;
});
drawing.addEventListener("pointermove", (e) => {
    const rect = drawing.getBoundingClientRect();
    lastPointer = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    if (rejilla.pressed && imanes.pressed) {
        const snapped = gridLayer.snap(lastPointer, 8);
        if (snapped) {
            lastPointer = camera.worldToScreen({ x: snapped.x, y: snapped.y });
        }
    }
    updateStatus();
});
drawing.addEventListener("wheel", (e) => {
    e.preventDefault();
    let delta = e.deltaY;
    if (e.deltaMode === WheelEvent.DOM_DELTA_LINE)
        delta *= 16;
    else if (e.deltaMode === WheelEvent.DOM_DELTA_PAGE)
        delta *= camera.height;
    delta = Math.max(-MAX_WHEEL_DELTA, Math.min(MAX_WHEEL_DELTA, delta));
    const rect = drawing.getBoundingClientRect();
    camera.zoomAt({ x: e.clientX - rect.left, y: e.clientY - rect.top }, Math.exp(-delta * ZOOM_SENSITIVITY));
}, { passive: false });
window.addEventListener("resize", syncViewportSize);
test.addEventListener("click", simulacio);
//# sourceMappingURL=dibutec.js.map