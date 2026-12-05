import { createUser } from "./simulacion/usuario-virtual.js";
import { Camera } from "./vista/Camera.js";
import { GridLayer } from "./vista/GridLayer.js";
import { EnablerToggleBar, ExclusiveToggleBar } from "./vista/toggleButtons/toggle-bars.js";
import { SvgDrawer } from "./vista/svg-drawer.js";
import { drawing, grid, draw, test, nuevo } from "./vista/vista.js";
const enablerBar = new EnablerToggleBar(document.getElementById("enabler"));
const exclusiveBar = new ExclusiveToggleBar(document.getElementById("exclusive"));
const names = ["point", "line", "circle", "arc"];
const ZOOM_SENSITIVITY = 0.001;
const MAX_WHEEL_DELTA = 200;
function query(selector, root = document) {
    const el = root.querySelector(selector);
    if (!el)
        throw new Error(`No se encuentra el elemento: ${selector}`);
    return el;
}
const camera = new Camera({ scale: 1, minScale: 0.01, maxScale: 1000 });
new GridLayer(grid, camera);
const drawer = new SvgDrawer(document.querySelector("svg"), {
    onCreate: (shape, tool) => console.log("Creado:", tool, shape),
    layer: draw
});
drawer.tool = "point";
exclusiveBar.bar.addEventListener("change", () => {
    const i = exclusiveBar.buttons.indexOf(exclusiveBar.selected);
    drawer.tool = names[i] ?? null;
});
function syncViewportSize() {
    camera.setViewportSize(drawing.clientWidth, drawing.clientHeight);
}
new ResizeObserver(syncViewportSize).observe(drawing);
window.addEventListener("resize", syncViewportSize);
syncViewportSize();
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
let lastPointer = { x: 0, y: 0 };
function updateStatus() {
    const w = camera.screenToWorld(lastPointer);
}
drawing.addEventListener("pointermove", (e) => {
    const rect = drawing.getBoundingClientRect();
    lastPointer = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    updateStatus();
});
camera.subscribe(updateStatus);
updateStatus();
async function simulacio() {
    const user = createUser({ delay: 400, timeScale: 1 });
    await user
        .moveTo("#nuevo")
        .click()
        .moveTo("#line")
        .click()
        .moveTo({ x: 200, y: 200 })
        .click()
        .moveTo({ x: 350, y: 350 })
        .click()
        .moveTo("#circle")
        .click()
        .moveTo({ x: 350, y: 350 })
        .click()
        .moveTo({ x: 550, y: 350 })
        .click()
        .moveTo("#arc")
        .click()
        .moveTo({ x: 350, y: 450 })
        .click()
        .moveTo({ x: 450, y: 500 })
        .click()
        .moveTo({ x: 250, y: 500 })
        .click()
        .moveTo("#command")
        .click()
        .type("\b\b\b\b\b\b\b\b\b\b\b\b\b\bpepe@mail.es\b\bcom\n");
    user.destroy();
}
test.addEventListener("click", simulacio);
nuevo.addEventListener("click", () => draw.innerHTML = "");
//# sourceMappingURL=dibutec.js.map