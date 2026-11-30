import { ImageToggleButton } from "./image-toggle-button.js";
export class ToggleBar {
    bar;
    #abort = new AbortController();
    constructor(bar) {
        this.bar = bar;
    }
    get buttons() {
        return Array.from(this.bar.querySelectorAll("image-toggle-button"));
    }
    get pressedButtons() {
        return this.buttons.filter((b) => b.pressed);
    }
    get signal() {
        return this.#abort.signal;
    }
    dispose() {
        this.#abort.abort();
    }
}
export class EnablerToggleBar extends ToggleBar {
    constructor(bar) {
        super(bar);
        this.bar.addEventListener("change", (e) => {
            if (e.target === this.master)
                this.refresh();
        }, { signal: this.signal });
        this.refresh();
    }
    get master() {
        return this.buttons[0];
    }
    get others() {
        return this.buttons.slice(1);
    }
    get active() {
        return this.master?.pressed ?? false;
    }
    set active(value) {
        if (this.master)
            this.master.pressed = value;
        this.refresh();
    }
    refresh() {
        const on = this.active;
        for (const button of this.others)
            button.enabled = on;
    }
}
export class ExclusiveToggleBar extends ToggleBar {
    constructor(bar) {
        super(bar);
        this.bar.addEventListener("change", this.#onChange, {
            capture: true,
            signal: this.signal,
        });
        this.buttons.filter((b) => b.pressed).slice(1).forEach((b) => (b.pressed = false));
        if (!this.selected && this.buttons[0])
            this.buttons[0].pressed = true;
    }
    get selected() {
        return this.buttons.find((b) => b.pressed) ?? null;
    }
    select(button) {
        for (const b of this.buttons)
            b.pressed = b === button;
    }
    #onChange = (e) => {
        const target = e.target;
        if (!(target instanceof ImageToggleButton))
            return;
        if (target.pressed) {
            for (const b of this.buttons)
                if (b !== target)
                    b.pressed = false;
        }
        else {
            target.pressed = true;
            e.stopImmediatePropagation();
        }
    };
}
//# sourceMappingURL=toggle-bars.js.map