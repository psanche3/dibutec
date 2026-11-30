/**
 * <image-toggle-button>
 *
 * Botón con una imagen que alterna entre "apretado" y "suelto" al hacer clic
 * (o con Enter / Espacio). Puede deshabilitarse: no responde y la imagen queda
 * semitransparente.
 *
 * Sin shadow DOM y sin <button> interno: el propio elemento actúa como botón
 * (role="button") y contiene solo un <img>. Estilos por defecto en
 * image-toggle-button.css.
 *
 * Atributos (todos reflejados como propiedades):
 *   src       URL de la imagen
 *   alt       texto alternativo (y nombre accesible del botón)
 *   pressed   presente = apretado
 *   disabled  presente = deshabilitado
 *
 * Evento:
 *   "change"  (Event estándar, con bubbles) cuando el usuario cambia el
 *             estado. No se emite al cambiar `pressed` por código.
 */
export class ImageToggleButton extends HTMLElement {
	static readonly observedAttributes = ["src", "alt", "pressed", "disabled"];

	readonly #img: HTMLImageElement;
	#spaceDown = false;

	constructor() {
		super();

		// En el constructor no se pueden añadir atributos ni hijos al host:
		// solo se prepara el <img> y se registran los listeners (una única vez).
		this.#img = document.createElement("img");
		this.#img.draggable = false;

		this.addEventListener("click", this.#onClick);
		this.addEventListener("keydown", this.#onKeyDown);
		this.addEventListener("keyup", this.#onKeyUp);
		this.addEventListener("blur", () => (this.#spaceDown = false));
	}

	connectedCallback(): void {
		if (!this.#img.parentNode) this.appendChild(this.#img);
		this.#render();
	}

	attributeChangedCallback(): void {
		this.#render();
	}

	// ---------- API pública ----------

	/** true si el botón está apretado. */
	get pressed(): boolean {
		return this.hasAttribute("pressed");
	}
	set pressed(value: boolean) {
		this.toggleAttribute("pressed", value);
	}

	/** true si el botón está deshabilitado. */
	get disabled(): boolean {
		return this.hasAttribute("disabled");
	}
	set disabled(value: boolean) {
		this.toggleAttribute("disabled", value);
	}

	/** true si el botón está habilitado (inverso de `disabled`). */
	get enabled(): boolean {
		return !this.disabled;
	}
	set enabled(value: boolean) {
		this.disabled = !value;
	}

	get src(): string {
		return this.getAttribute("src") ?? "";
	}
	set src(value: string) {
		this.setAttribute("src", value);
	}

	get alt(): string {
		return this.getAttribute("alt") ?? "";
	}
	set alt(value: string) {
		this.setAttribute("alt", value);
	}

	// ---------- Internos ----------

	#onClick = (e: MouseEvent): void => {
		if (this.disabled) {
			// Como un <button> deshabilitado: el clic no llega a nadie más.
			e.preventDefault();
			e.stopImmediatePropagation();
			return;
		}
		this.pressed = !this.pressed;
		this.dispatchEvent(new Event("change", { bubbles: true }));
	};

	// Enter actúa al pulsar; Espacio al soltar (igual que un <button> nativo).
	#onKeyDown = (e: KeyboardEvent): void => {
		if (this.disabled) return;
		if (e.key === "Enter") {
			e.preventDefault();
			if (!e.repeat) this.click();
		} else if (e.key === " ") {
			e.preventDefault(); // evita el scroll de la página
			this.#spaceDown = true;
		}
	};

	#onKeyUp = (e: KeyboardEvent): void => {
		if (e.key === " " && this.#spaceDown) {
			this.#spaceDown = false;
			if (!this.disabled) this.click();
		}
	};

	/** Sincroniza imagen, ARIA y foco con los atributos actuales. */
	#render(): void {
		this.#img.src = this.src;
		this.#img.alt = this.alt;

		if (!this.hasAttribute("role")) this.setAttribute("role", "button");
		this.setAttribute("aria-pressed", String(this.pressed));

		if (this.disabled) {
			this.setAttribute("aria-disabled", "true");
			this.removeAttribute("tabindex"); // no se puede enfocar
			this.#spaceDown = false;
		} else {
			this.removeAttribute("aria-disabled");
			if (!this.hasAttribute("tabindex")) this.setAttribute("tabindex", "0");
		}
	}
}

if (!customElements.get("image-toggle-button")) customElements.define("image-toggle-button", ImageToggleButton);
