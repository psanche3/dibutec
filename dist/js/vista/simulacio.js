import { createUser } from "../simulacion/usuario-virtual.js";
export async function simulacio() {
    const user = createUser({ delay: 200, typeDelay: 100, moveDuration: 1000, timeScale: 1 });
    await user
        .click("#nuevo")
        .click("#line")
        .click({ element: "#workspace", x: 50, y: 50 })
        .clickOffset(300, 300)
        .click("#circle")
        .click({ element: "#workspace", x: 350, y: 350 })
        .clickOffset(200, 0)
        .click("#arc")
        .click({ element: "#workspace", x: 350, y: 450 })
        .clickOffset(100, 50)
        .clickOffset(-200, 0)
        .click("#command")
        .type("pepe@mail.es\b\bcom")
        .click({ element: "#command", x: 25, y: 10 })
        .type("\x7fito")
        .doubleClick();
    user.destroy();
}
//# sourceMappingURL=simulacio.js.map