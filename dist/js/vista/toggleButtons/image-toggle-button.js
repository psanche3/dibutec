export class ImageToggleButton extends HTMLElement {
    static observedAttributes = ["src", "alt", "pressed", "disabled"];
    #img;
    #spaceDown = false;
    constructor() {
        super();
        this.#img = document.createElement("img");
        this.#img.draggable = false;
        this.addEventListener("click", this.#onClick);
        this.addEventListener("keydown", this.#onKeyDown);
        this.addEventListener("keyup", this.#onKeyUp);
        this.addEventListener("blur", () => (this.#spaceDown = false));
    }
    connectedCallback() {
        if (!this.#img.parentNode)
            this.appendChild(this.#img);
        this.#render();
    }
    attributeChangedCallback() {
        this.#render();
    }
    get pressed() {
        return this.hasAttribute("pressed");
    }
    set pressed(value) {
        this.toggleAttribute("pressed", value);
    }
    get disabled() {
        return this.hasAttribute("disabled");
    }
    set disabled(value) {
        this.toggleAttribute("disabled", value);
    }
    get enabled() {
        return !this.disabled;
    }
    set enabled(value) {
        this.disabled = !value;
    }
    get src() {
        return this.getAttribute("src") ?? "";
    }
    set src(value) {
        this.setAttribute("src", value);
    }
    get alt() {
        return this.getAttribute("alt") ?? "";
    }
    set alt(value) {
        this.setAttribute("alt", value);
    }
    #onClick = (e) => {
        if (this.disabled) {
            e.preventDefault();
            e.stopImmediatePropagation();
            return;
        }
        this.pressed = !this.pressed;
        this.dispatchEvent(new Event("change", { bubbles: true }));
    };
    #onKeyDown = (e) => {
        if (this.disabled)
            return;
        if (e.key === "Enter") {
            e.preventDefault();
            if (!e.repeat)
                this.click();
        }
        else if (e.key === " ") {
            e.preventDefault();
            this.#spaceDown = true;
        }
    };
    #onKeyUp = (e) => {
        if (e.key === " " && this.#spaceDown) {
            this.#spaceDown = false;
            if (!this.disabled)
                this.click();
        }
    };
    #render() {
        this.#img.src = this.src;
        this.#img.alt = this.alt;
        if (!this.hasAttribute("role"))
            this.setAttribute("role", "button");
        this.setAttribute("aria-pressed", String(this.pressed));
        if (this.disabled) {
            this.setAttribute("aria-disabled", "true");
            this.removeAttribute("tabindex");
            this.#spaceDown = false;
        }
        else {
            this.removeAttribute("aria-disabled");
            if (!this.hasAttribute("tabindex"))
                this.setAttribute("tabindex", "0");
        }
    }
}
if (!customElements.get("image-toggle-button"))
    customElements.define("image-toggle-button", ImageToggleButton);
//# sourceMappingURL=image-toggle-button.js.map