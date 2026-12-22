const ZOOM_FACTOR = 16;
export class Camera {
    #minZoomLevel;
    #maxZoomLevel;
    #zoomLevel;
    #_scale;
    #_center;
    #_width = 0;
    #_height = 0;
    constructor(options = {}) {
        this.#minZoomLevel = options.minZoomLevel ?? (-2 * ZOOM_FACTOR);
        this.#maxZoomLevel = options.maxZoomLevel ?? (3 * ZOOM_FACTOR);
        this.#zoomLevel = this.#clampZoomLevel(options.zoomLevel ?? 0);
        this.#_scale = Math.pow(10, this.#zoomLevel / ZOOM_FACTOR);
        this.#_center = options.center ?? { x: 0, y: 0 };
    }
    get scale() {
        return this.#_scale;
    }
    get center() {
        return this.#_center;
    }
    get width() {
        return this.#_width;
    }
    get height() {
        return this.#_height;
    }
    setViewportSize(width, height) {
        if (width === this.#_width && height === this.#_height)
            return;
        this.#_width = width;
        this.#_height = height;
    }
    worldToScreen(p) {
        return {
            x: this.#_width / 2 + (p.x - this.#_center.x) * this.#_scale,
            y: this.#_height / 2 - (p.y - this.#_center.y) * this.#_scale,
        };
    }
    screenToWorld(p) {
        return {
            x: this.#_center.x + (p.x - this.#_width / 2) / this.#_scale,
            y: this.#_center.y - (p.y - this.#_height / 2) / this.#_scale,
        };
    }
    pointsToScreen(points) {
        return points.map(p => this.worldToScreen(p));
    }
    pointsToWorld(points) {
        return points.map(p => this.screenToWorld(p));
    }
    reset() {
        this.#zoomLevel = 0;
        this.#_center = { x: 0, y: 0 };
        this.#_scale = 1;
    }
    incZoom(screenPoint, inc) {
        const newZoomLevel = this.#clampZoomLevel(this.#zoomLevel + inc);
        if (newZoomLevel === this.#zoomLevel)
            return;
        this.#zoomLevel = newZoomLevel;
        const anchorPoint = this.screenToWorld(screenPoint);
        this.#_scale = Math.pow(10, this.#zoomLevel / ZOOM_FACTOR);
        this.#_center = {
            x: anchorPoint.x - (screenPoint.x - this.#_width / 2) / this.#_scale,
            y: anchorPoint.y + (screenPoint.y - this.#_height / 2) / this.#_scale,
        };
    }
    offsetBy(offset) {
        if (offset.x === 0 && offset.y === 0)
            return;
        this.#_center = {
            x: this.#_center.x - offset.x / this.#_scale,
            y: this.#_center.y + offset.y / this.#_scale,
        };
    }
    #clampZoomLevel(zoomLevel) {
        return Math.min(this.#maxZoomLevel, Math.max(this.#minZoomLevel, zoomLevel));
    }
}
//# sourceMappingURL=Camera.js.map