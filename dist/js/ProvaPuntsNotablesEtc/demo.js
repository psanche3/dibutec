import { GeometryStore, SnapManager, translation, rotation, scaling, compose } from './index.js';
const check = (cond, msg) => {
    if (!cond)
        throw new Error('FALLO: ' + msg);
    console.log('ok  -', msg);
};
const store = new GeometryStore();
const snap = new SnapManager(store);
const zoom = 10;
const A = store.addFigure({ type: 'line', a: { x: 0, y: 0 }, b: { x: 10, y: 0 } });
const B = store.addFigure({ type: 'line', a: { x: 5, y: 5 }, b: { x: 5, y: 2 } });
let hit = snap.snap({ x: 5.1, y: 0.1 }, zoom, { allowVirtual: true });
check(!!hit, 'snap cerca de (5,0)');
check(hit.matchedRelations.some((r) => r.kind === 'intersection'), 'es intersección (virtual en B)');
check(hit.matchedRelations.some((r) => r.kind === 'notable' && r.participants[0].role === 'midpoint'), 'el mismo punto es además punto medio de A (fusión de significados)');
check(store.getFiguresOfPoint(hit.point.id).length === 2, 'punto → 2 figuras');
const C = store.addFigure({ type: 'line', a: { x: 15, y: -5 }, b: { x: 15, y: 5 } });
const O = store.addFigure({ type: 'circle', center: { x: 20, y: 0 }, radius: 5 });
hit = snap.snap({ x: 15, y: 0.2 }, zoom, { kinds: ['tangency'] });
check(!!hit && hit.matchedRelations[0].kind === 'tangency', 'tangencia línea–círculo detectada');
const arc = store.addFigure({
    type: 'arc', center: { x: 0, y: 0 }, radius: 5, startAngle: 0, sweepAngle: Math.PI / 2,
});
const L = store.addFigure({ type: 'line', a: { x: -10, y: 0 }, b: { x: 10, y: 0 } });
check(!!snap.snap({ x: -5, y: 0 }, zoom, { kinds: ['intersection'], allowVirtual: true }), 'intersección virtual con la circunferencia del arco (fuera del arco)');
check(!snap.snap({ x: -5, y: 0 }, zoom, { kinds: ['intersection'], allowVirtual: false }), 'con allowVirtual=false no se captura');
check(!snap.snap({ x: 5.5, y: 0 }, 100, { kinds: ['intersection'], allowVirtual: true }), 'radio en px constante (zoom 100 → 0.12 unidades)');
store.transformFigures([A.id], translation(0, 10));
check(!snap.snap({ x: 5, y: 0 }, zoom, { kinds: ['intersection'] }) ||
    snap.snap({ x: 5, y: 0 }, zoom, { kinds: ['intersection'] }).matchedRelations.every((r) => !r.participants.some((p) => p.figureId === A.id)), 'tras mover A, ya no hay intersección A×B en (5,0)');
check(!!snap.snap({ x: 5, y: 10 }, zoom, { kinds: ['intersection'], allowVirtual: true }), 'nueva intersección en (5,10)');
store.transformFigures([B.id, C.id], compose(scaling({ x: 0, y: 0 }, 2), rotation({ x: 0, y: 0 }, Math.PI / 2)));
check(Math.abs(store.getFigure(C.id).geometry.a.x - 10) < 1e-9, 'rotación+escala de grupo correcta');
const before = store.getPoints().length;
const copies = store.copyFigures([O.id], translation(100, 0));
check(store.getPoints().length > before, 'copia añade puntos');
store.removeFigures(copies.map((c) => c.id));
check(store.getPoints().length === before, 'eliminar la copia restaura el nº de puntos');
store.removeFigures(store.getFigures().map((f) => f.id));
check(store.getPoints().length === 0, 'sin figuras → sin puntos ni relaciones');
console.log('\nTodo correcto');
//# sourceMappingURL=demo.js.map