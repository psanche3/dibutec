import { createUser } from "../simulacion/GhostUser.js";
export async function simulacio() {
    const user = createUser({ delay: 200, typeDelay: 100, moveDuration: 1000, timeScale: 1 });
    await user
        .click("#nuevo")
        .click("#line")
        .click({ element: "#workspace", x: 50, y: 50 })
        .moveOffset(300, 300)
        .type("\x1b")
        .clickOffset(0, 0)
        .clickOffset(0, -200)
        .clickOffset(200, 200)
        .clickOffset(-400, 0)
        .clickOffset(200, -200)
        .type("\x1b\thola")
        .click("#circle")
        .click({ element: "#workspace", x: 350, y: 350 })
        .clickOffset(200, 0)
        .click("#arc")
        .click({ element: "#workspace", x: 350, y: 450 })
        .clickOffset(100, 50)
        .clickOffset(-200, 0)
        .doubleClick("#command")
        .wait(300)
        .type("pepe@mail.es\b\bcom")
        .click({ element: "#command", x: 25, y: 10 })
        .moveOffset(30, -30)
        .wait(300)
        .type("\x7fito")
        .moveOffset(-30, 30)
        .doubleClick()
        .moveOffset(30, -30)
        .wait(300)
        .type("prova");
    user.destroy();
}
//# sourceMappingURL=simulacio.js.map