import { createUser } from "../simulacion/usuario-virtual.js";

export async function simulacio() {
	// Modo rápido para CI (sin esperas ni animaciones):
	//const fast = createUser({ timeScale: 0, showCursor: false });
	const user = createUser({ delay: 200, typeDelay: 100, moveDuration: 1000, timeScale: 1 });
	await user
		.click("#nuevo")
		.click("#line")
		//.click({x: 200, y: 200})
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
		// Escriu el mail esborrant 'es' i canviant per 'com'
		.type("pepe@mail.es\b\bcom")   // \t = Tab, \n = Enter, \b = Backspace, \x7f = Delete, \x1b = Escape
		// Posar el cursor de text entre la tercera i la cuarta lletra
		.click({ element: "#command", x: 25, y: 10 })
		// Esborrar la última 'e' de 'pepe' i substituir-la per 'ito' (pepito)
		.type("\x7fito")
		.doubleClick();
	user.destroy();
}
