export interface Point {
	x: number;
	y: number;
}

export type CameraListener = (camera: Camera) => void;

export interface CameraOptions {
	minZoomLevel?: number;
	maxZoomLevel?: number;
	zoomLevel?: number;
	/** Punto del mundo que se muestra en el centro de la vista. Por defecto (0, 0). */
	center?: Point;
}

const ZOOM_FACTOR = 16;

/**
 * Cámara 2D: única responsable de la proyección mundo <-> pantalla.
 *
 * - Mundo: X positivo a la derecha, Y positivo hacia arriba.
 * - Pantalla: píxeles del SVG (origen arriba a la izquierda, Y hacia abajo).
 * - `scale` = píxeles por unidad del mundo.
 * - `center` = punto del mundo situado en el centro de la vista.
 */
export class Camera {
	private minZoomLevel: number;
	private maxZoomLevel: number;
	private zoomLevel: number;

	private _scale: number;
	private _center: Point;
	private _width = 0;
	private _height = 0;
	private readonly listeners = new Set<CameraListener>();

	constructor(options: CameraOptions = {}) {
		this.minZoomLevel = options.minZoomLevel ?? (-2 * ZOOM_FACTOR);	// 0.01
		this.maxZoomLevel = options.maxZoomLevel ?? (3 * ZOOM_FACTOR);	// 1000
		this.zoomLevel = this.clampZoomLevel(options.zoomLevel ?? 0);
		this._scale = Math.pow(10, this.zoomLevel / ZOOM_FACTOR);
		this._center = { ...(options.center ?? { x: 0, y: 0 }) };
	}

	get scale(): number {
		return this._scale;
	}

	get center(): Point {
		return { ...this._center };
	}

	get width(): number {
		return this._width;
	}

	get height(): number {
		return this._height;
	}

	/** Suscribe un listener a los cambios. Devuelve la función para cancelar la suscripción. */
	subscribe(listener: CameraListener): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	setViewportSize(width: number, height: number): void {
		if (width === this._width && height === this._height) return;
		this._width = width;
		this._height = height;
		this.notify();
	}

	worldToScreen(p: Point): Point {
		return {
			x: this._width / 2 + (p.x - this._center.x) * this._scale,
			y: this._height / 2 - (p.y - this._center.y) * this._scale,
		};
	}

	screenToWorld(p: Point): Point {
		return {
			x: this._center.x + (p.x - this._width / 2) / this._scale,
			y: this._center.y - (p.y - this._height / 2) / this._scale,
		};
	}

	incZoom(screenPoint: Point, inc: number) {
		const newZoomLevel = this.clampZoomLevel(this.zoomLevel + inc);
		if (newZoomLevel === this.zoomLevel) return;

		this.zoomLevel = newZoomLevel;

		const anchorPoint = this.screenToWorld(screenPoint);
		this._scale = Math.pow(10, this.zoomLevel / ZOOM_FACTOR);
		this._center = {
			x: anchorPoint.x - (screenPoint.x - this._width / 2) / this._scale,
			y: anchorPoint.y + (screenPoint.y - this._height / 2) / this._scale,
		};
		this.notify();
		//console.log("Escala: " + this._scale);
		//console.log("Center: " + this._center.x + "," + this._center.x);
	}

	/** Desplaza la vista (para el pan futuro). Los argumentos están en píxeles de pantalla. */
	panBy(dxScreen: number, dyScreen: number): void {
		if (dxScreen === 0 && dyScreen === 0) return;
		this._center = {
			x: this._center.x - dxScreen / this._scale,
			y: this._center.y + dyScreen / this._scale,
		};
		this.notify();
	}

	private clampZoomLevel(zoomLevel: number): number {
		return Math.min(this.maxZoomLevel, Math.max(this.minZoomLevel, zoomLevel));
	}

	private notify(): void {
		for (const listener of this.listeners) listener(this);
	}
}
