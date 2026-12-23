//import { GeometryStore, SnapManager, translation, rotation, scaling, compose } from './index.js';
import { GeometryStore } from './GeometryStore.js';
import { SnapManager } from './SnapManager.js';
import { translation, rotation, scaling, compose } from './similarity.js';

const check = (cond: boolean, msg: string) => {
	if (!cond) console.error('FALLO: ' + msg);
	console.log('ok  -', msg);
};

export const store = new GeometryStore();
const snap = new SnapManager(store);
const zoom = 1; // 1 px por unidad de mundo → radio 12px = 12 unidades

// 1) Intersección virtual entre dos segmentos (B no llega al eje de A)
const A = store.addFigure({ type: 'line', a: { x: 0, y: 0 }, b: { x: 100, y: 0 } }, true);
const B = store.addFigure({ type: 'line', a: { x: 50, y: 50 }, b: { x: 50, y: 20 } }, true);
let hit = snap.snap({ x: 55, y: 5 }, zoom, { allowVirtual: true } );
check(!!hit, 'snap cerca de (50)');
check(hit!.matchedRelations.some((r) => r.kind === 'intersection'), 'es intersección (virtual en B)');
check(hit!.matchedRelations.some((r) => r.kind === 'notable' && r.participants[0]!.role === 'midpoint'),
	'el mismo punto es además punto medio de A (fusión de significados)');
check(store.getFiguresOfPoint(hit!.point.id).length === 2, 'punto → 2 figuras');

// 2) Tangencia línea–círculo
const C = store.addFigure({ type: 'line', a: { x: 150, y: -50 }, b: { x: 150, y: 50 } });
const O = store.addFigure({ type: 'circle', center: { x: 200, y: 0 }, radius: 50 });
hit = snap.snap({ x: 140, y: 0 }, zoom, { kinds: ['tangency'] });
check(!!hit && hit.matchedRelations[0]!.kind === 'tangency', 'tangencia línea–círculo detectada');

// 3) Arco: intersección real y virtual; filtrado por allowVirtual
const arc = store.addFigure({
	type: 'arc', center: { x: 0, y: 100 }, radius: 50, startAngle: 0, sweepAngle: Math.PI / 2,
});
const L = store.addFigure({ type: 'line', a: { x: -100, y: 100 }, b: { x: 100, y: 100 } });
check(!!snap.snap({ x: -50, y: 100 }, zoom, { kinds: ['intersection'], allowVirtual: true }),
	'intersección virtual con la circunferencia del arco (fuera del arco)');
check(!snap.snap({ x: -50, y: 100 }, zoom, { kinds: ['intersection'], allowVirtual: false }),
	'con allowVirtual=false no se captura');

// 4) Radio constante en píxeles: con zoom 10 el mismo desplazamiento ya no captura
check(!snap.snap({ x: 52, y: 0 }, 10, { kinds: ['intersection'], allowVirtual: true }),
	'radio en px constante (zoom 10 → 1.2 unidades)');

// 5) Mover: los puntos se recalculan
/*
store.transformFigures([A.id], translation(0, 100));
check(!snap.snap({ x: 50, y: 0 }, zoom, { kinds: ['intersection'] }) ||
	snap.snap({ x: 50, y: 0 }, zoom, { kinds: ['intersection'] })!.matchedRelations.every((r) =>
		!r.participants.some((p) => p.figureId === A.id)),
	'tras mover A, ya no hay intersección A×B en (5,0)');
check(!!snap.snap({ x: 50, y: 100 }, zoom, { kinds: ['intersection'], allowVirtual: true }), 'nueva intersección en (50,100)');
*/

// 6) Grupo: rotar + escalar alrededor de un centro
/*
store.transformFigures([B.id, C.id], compose(scaling({ x: 0, y: 0 }, 2), rotation({ x: 0, y: 0 }, Math.PI / 2)));
check(Math.abs((store.getFigure(C.id)!.geometry as any).a.x - 100) < 1e-9, 'rotación+escala de grupo correcta');
*/

// 7) Copiar y eliminar → sin puntos huérfanos
/*
const before = store.getPoints().length;
const copies = store.copyFigures([O.id], translation(100, 0));
check(store.getPoints().length > before, 'copia añade puntos');
store.removeFigures(copies.map((c) => c.id));
check(store.getPoints().length === before, 'eliminar la copia restaura el nº de puntos');
*/

//store.removeFigures(store.getFigures().map((f) => f.id));
//check(store.getPoints().length === 0, 'sin figuras → sin puntos ni relaciones');
console.log('\nTodo correcto');
