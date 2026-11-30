import { ImageToggleButton } from "./image-toggle-button.js";

/**
 * Base: da acceso a los <image-toggle-button> de una barra.
 *
 * Los botones se consultan al DOM cada vez, así que los que se añadan o
 * quiten después de crear el objeto también se ven.
 */
export class ToggleBar {
	readonly bar: HTMLElement;
	readonly #abort = new AbortController();

	constructor(bar: HTMLElement) {
		this.bar = bar;
	}

	/** Botones de la barra, en orden de documento. */
	get buttons(): ImageToggleButton[] {
		return Array.from(this.bar.querySelectorAll("image-toggle-button"));
	}

	/** Botones apretados, en orden de documento. */
	get pressedButtons(): ImageToggleButton[] {
		return this.buttons.filter((b) => b.pressed);
	}
	
	/** Signal para registrar listeners que se retiran con dispose(). */
	protected get signal(): AbortSignal {
		return this.#abort.signal;
	}

	/** Retira los listeners registrados por esta clase. */
	dispose(): void {
		this.#abort.abort();
	}
}

/**
 * El primer botón habilita/deshabilita el resto:
 *   apretado → resto habilitado · suelto → resto deshabilitado.
 *
 * Si añades botones a la barra más tarde, llama a refresh().
 */
export class EnablerToggleBar extends ToggleBar {
	constructor(bar: HTMLElement) {
		super(bar);
		this.bar.addEventListener(
			"change",
			(e) => {
				if (e.target === this.master) this.refresh();
			},
			{ signal: this.signal }
		);
		this.refresh();
	}

	/** El botón que controla a los demás. */
	get master(): ImageToggleButton | undefined {
		return this.buttons[0];
	}

	/** Los botones controlados. */
	get others(): ImageToggleButton[] {
		return this.buttons.slice(1);
	}

	/** true si el resto de botones está habilitado. */
	get active(): boolean {
		return this.master?.pressed ?? false;
	}
	set active(value: boolean) {
		if (this.master) this.master.pressed = value;
		this.refresh();
	}

	/** Aplica el estado del primer botón al resto. */
	refresh(): void {
		const on = this.active;
		for (const button of this.others) button.enabled = on;
	}
}

/*
export interface ExclusiveToggleBarOptions {
	// Si es true, se puede soltar el botón activo y dejar la barra sin selección. Por defecto false.
	allowNone?: boolean;
}
*/

/**
 * Solo un botón puede estar apretado a la vez (como un grupo de radio).
 *
 * Al apretar uno se sueltan los demás. Con allowNone=false (por defecto),
 * volver a pulsar el activo no lo suelta y ese clic no emite "change".
 * Al crearla, si había varios apretados, solo se conserva el primero.
 */
export class ExclusiveToggleBar extends ToggleBar {
	//readonly #allowNone: boolean;

	constructor(bar: HTMLElement/*, { allowNone = false }: ExclusiveToggleBarOptions = {}*/) {
		super(bar);
		//this.#allowNone = allowNone;

		// Captura: se ejecuta antes que los listeners del propio botón, para
		// poder cancelar el "change" cuando se revierte un clic.
		this.bar.addEventListener("change", this.#onChange, {
			capture: true,
			signal: this.signal,
		});

		this.buttons.filter((b) => b.pressed).slice(1).forEach((b) => (b.pressed = false));
		if (!this.selected && this.buttons[0]) this.buttons[0].pressed = true;
	}

	/** Botón apretado, o null si no hay ninguno. */
	get selected(): ImageToggleButton | null {
		return this.buttons.find((b) => b.pressed) ?? null;
	}

	/** Aprieta un botón por código (y suelta los demás). null suelta todos si allowNone. */
	select(button: ImageToggleButton/* | null*/): void {
		//if (button === null && !this.#allowNone) return;
		for (const b of this.buttons) b.pressed = b === button;
	}

	#onChange = (e: Event): void => {
		const target = e.target;
		if (!(target instanceof ImageToggleButton)) return;

		if (target.pressed) {
			for (const b of this.buttons) if (b !== target) b.pressed = false;
		} else /*if (!this.#allowNone)*/ {
			target.pressed = true; // revertir: no puede quedar vacía
			e.stopImmediatePropagation();
		}
	};
}
