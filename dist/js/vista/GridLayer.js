const SVG_NS = "http://www.w3.org/2000/svg";
const MIN_GRID_DIST = 28;
export function computeGridSteps(scale, minSpacingPx) {
    const minWorld = minSpacingPx / scale;
    const base = 10 ** Math.floor(Math.log10(minWorld));
    const tolerance = 1 - 1e-9;
    const candidates = [
        [1, 5],
        [2, 5],
        [5, 2],
        [10, 5],
    ];
    for (const [mantissa, majorFactor] of candidates) {
        const minor = mantissa * base;
        if (minor >= minWorld * tolerance) {
            return { minor, major: minor * majorFactor };
        }
    }
    return { minor: 10 * base, major: 50 * base };
}
let instanceCounter = 0;
function cleanFloat(v) {
    return Number(v.toPrecision(12)) + 0;
}
export class GridLayer {
    layer;
    camera;
    minor;
    major;
    axes;
    unsubscribe;
    options;
    constructor(layer, camera, options = {}) {
        this.layer = layer;
        this.camera = camera;
        this.options = {
            minSpacingPx: options.minSpacingPx ?? MIN_GRID_DIST,
            dotRadius: options.dotRadius ?? 1,
            dotColor: options.dotColor ?? "#a0a0a0",
            majorDotRadius: options.majorDotRadius ?? 1.4,
            majorDotColor: options.majorDotColor ?? "#606060",
            showGrid: options.showGrid ?? false
        };
        const id = `grid-${instanceCounter++}`;
        const defs = document.createElementNS(SVG_NS, "defs");
        this.minor = this.createDotPattern(`${id}-minor`, this.options.dotRadius, this.options.dotColor);
        this.minor.circle.classList.add("grid", "minor");
        this.major = this.createDotPattern(`${id}-major`, this.options.majorDotRadius, this.options.majorDotColor);
        this.major.circle.classList.add("grid", "major");
        this.axes = this.createAxes();
        defs.append(this.minor.pattern, this.major.pattern);
        this.layer.append(defs, this.minor.rect, this.major.rect, this.axes.xAxis, this.axes.yAxis);
        this.unsubscribe = camera.subscribe(() => this.render());
        this.render();
    }
    showGrid(show) {
        this.options.showGrid = show;
        this.render();
    }
    get step() {
        return computeGridSteps(this.camera.scale, this.options.minSpacingPx).minor;
    }
    snap(screenPoint, maxDistancePx = Infinity) {
        const step = this.step;
        const world = this.camera.screenToWorld(screenPoint);
        const snapped = {
            x: cleanFloat(Math.round(world.x / step) * step),
            y: cleanFloat(Math.round(world.y / step) * step),
        };
        const s = this.camera.worldToScreen(snapped);
        const dist = Math.hypot(s.x - screenPoint.x, s.y - screenPoint.y);
        return dist <= maxDistancePx ? snapped : null;
    }
    dispose() {
        this.unsubscribe();
        this.layer.replaceChildren();
    }
    createDotPattern(id, radius, color) {
        const pattern = document.createElementNS(SVG_NS, "pattern");
        pattern.setAttribute("id", id);
        pattern.setAttribute("patternUnits", "userSpaceOnUse");
        const circle = document.createElementNS(SVG_NS, "circle");
        circle.setAttribute("r", String(radius));
        circle.setAttribute("fill", color);
        pattern.append(circle);
        const rect = document.createElementNS(SVG_NS, "rect");
        rect.setAttribute("x", "0");
        rect.setAttribute("y", "0");
        rect.setAttribute("fill", `url(#${id})`);
        rect.setAttribute("pointer-events", "none");
        return { pattern, circle, rect };
    }
    createAxes() {
        const xAxis = document.createElementNS(SVG_NS, "line");
        xAxis.setAttribute("pointer-events", "none");
        xAxis.classList.add("svg-axis");
        const yAxis = document.createElementNS(SVG_NS, "line");
        yAxis.setAttribute("pointer-events", "none");
        yAxis.classList.add("svg-axis");
        return { xAxis, yAxis };
    }
    render() {
        const { camera } = this;
        if (camera.width === 0 || camera.height === 0)
            return;
        const origin = camera.worldToScreen({ x: 0, y: 0 });
        this.updateRectangle(this.minor);
        this.updateRectangle(this.major);
        if (this.options.showGrid) {
            const steps = computeGridSteps(camera.scale, this.options.minSpacingPx);
            this.updatePattern(this.minor, steps.minor * camera.scale, origin.x, origin.y);
            this.updatePattern(this.major, steps.major * camera.scale, origin.x, origin.y);
            this.minor.rect.classList.remove("hide");
            this.major.rect.classList.remove("hide");
        }
        else {
            this.minor.rect.classList.add("hide");
            this.major.rect.classList.add("hide");
        }
        this.updateAxes(origin.x, origin.y);
    }
    updatePattern(dp, stepPx, originX, originY) {
        const mod = (v) => ((v % stepPx) + stepPx) % stepPx;
        dp.pattern.setAttribute("x", String(mod(originX - stepPx / 2)));
        dp.pattern.setAttribute("y", String(mod(originY - stepPx / 2)));
        dp.pattern.setAttribute("width", String(stepPx));
        dp.pattern.setAttribute("height", String(stepPx));
        dp.circle.setAttribute("cx", String(stepPx / 2));
        dp.circle.setAttribute("cy", String(stepPx / 2));
    }
    updateRectangle(dp) {
        dp.rect.setAttribute("width", String(this.camera.width));
        dp.rect.setAttribute("height", String(this.camera.height));
    }
    updateAxes(x0, y0) {
        const width = this.minor.rect.getBoundingClientRect().width;
        const height = this.minor.rect.getBoundingClientRect().height;
        this.axes.xAxis.setAttribute("x1", "0");
        this.axes.xAxis.setAttribute("y1", String(y0));
        this.axes.xAxis.setAttribute("x2", String(width));
        this.axes.xAxis.setAttribute("y2", String(y0));
        this.axes.yAxis.setAttribute("x1", String(x0));
        this.axes.yAxis.setAttribute("y1", "0");
        this.axes.yAxis.setAttribute("x2", String(x0));
        this.axes.yAxis.setAttribute("y2", String(height));
    }
}
//# sourceMappingURL=GridLayer.js.map