import { createUser } from "../simulacion/usuario-virtual.js";
export async function simulacio() {
    const user = createUser({ delay: 200, typeDelay: 100, moveDuration: 1000, timeScale: 1 });
    await user
        .click("#nuevo")
        .click("#line")
        .click({ element: document.getElementById("svg"), x: 20, y: 20 })
        .click({ x: 350, y: 350 })
        .click("#circle")
        .click({ x: 350, y: 350 })
        .click({ x: 550, y: 350 })
        .click("#arc")
        .click({ x: 350, y: 450 })
        .click({ x: 450, y: 500 })
        .click({ x: 250, y: 500 })
        .click("#command")
        .type("pepe@mail.es\b\bcom\n")
        .doubleClick({ element: document.getElementById("command"), x: 10, y: 10 });
    user.destroy();
}
//# sourceMappingURL=simulacio.js.map