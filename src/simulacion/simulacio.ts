import { createUser } from "./GhostUser.js";

export async function simulacio() {
	// Modo rápido para CI (sin esperas ni animaciones):
	//const fast = createUser({ timeScale: 0, showCursor: false });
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
		.wheel(100)
		.wait(300)
		.wheel(100)
		.wait(300)
		.wheel(100)
		.wait(300)
		.wheel(-100)
		.wait(300)
		.wheel(-100)
		.wait(300)
		.wheel(-100)
		.wait(300)
		.click("#arc")
		.click({ element: "#workspace", x: 350, y: 450 })
		.clickOffset(100, 50)
		.clickOffset(-200, 0)
		.doubleClick("#command")
		.wait(300)
		// Escriu el mail esborrant 'es' i canviant per 'com'
		.type("pepe@mail.es\b\bcom")   // \t = Tab, \n = Enter, \b = Backspace, \x7f = Delete, \x1b = Escape
		// Posar el cursor de text entre la tercera i la cuarta lletra
		.click({ element: "#command", x: 25, y: 10 })
		.moveOffset(30, -30)
		.wait(300)
		// Esborrar la última 'e' de 'pepe' i substituir-la per 'ito' (pepito)
		.type("\x7fito")
		.moveOffset(-30, 30)
		.doubleClick()
		.moveOffset(30, -30)
		.wait(300)
		.type("prova");
	user.destroy();
}
