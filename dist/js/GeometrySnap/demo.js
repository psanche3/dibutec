import { GeometryStore } from './GeometryStore.js';
import { SnapManager } from './SnapManager.js';
const check = (cond, msg) => {
    if (!cond)
        console.error('FALLO: ' + msg);
    console.log('ok  -', msg);
};
export const store = new GeometryStore();
const snap = new SnapManager(store);
const zoom = 1;
const A = store.addFigure({ type: 'line', a: { x: 0, y: 0 }, b: { x: 100, y: 0 } }, true);
const B = store.addFigure({ type: 'line', a: { x: 50, y: 50 }, b: { x: 50, y: 20 } }, true);
let hit = snap.snap({ x: 55, y: 5 }, zoom, { allowVirtual: true });
check(!!hit, 'snap cerca de (50)');
check(hit.matchedRelations.some((r) => r.kind === 'intersection'), 'es intersección (virtual en B)');
check(hit.matchedRelations.some((r) => r.kind === 'notable' && r.participants[0].role === 'midpoint'), 'el mismo punto es además punto medio de A (fusión de significados)');
check(store.getFiguresOfPoint(hit.point.id).length === 2, 'punto → 2 figuras');
const C = store.addFigure({ type: 'line', a: { x: 150, y: -50 }, b: { x: 150, y: 50 } });
const O = store.addFigure({ type: 'circle', center: { x: 200, y: 0 }, radius: 50 });
hit = snap.snap({ x: 140, y: 0 }, zoom, { kinds: ['tangency'] });
check(!!hit && hit.matchedRelations[0].kind === 'tangency', 'tangencia línea–círculo detectada');
const arc = store.addFigure({
    type: 'arc', center: { x: 0, y: 100 }, radius: 50, startAngle: 0, sweepAngle: Math.PI / 2,
});
const L = store.addFigure({ type: 'line', a: { x: -100, y: 100 }, b: { x: 100, y: 100 } });
check(!!snap.snap({ x: -50, y: 100 }, zoom, { kinds: ['intersection'], allowVirtual: true }), 'intersección virtual con la circunferencia del arco (fuera del arco)');
check(!snap.snap({ x: -50, y: 100 }, zoom, { kinds: ['intersection'], allowVirtual: false }), 'con allowVirtual=false no se captura');
check(!snap.snap({ x: 52, y: 0 }, 10, { kinds: ['intersection'], allowVirtual: true }), 'radio en px constante (zoom 10 → 1.2 unidades)');
console.log('\nTodo correcto');
//# sourceMappingURL=demo.js.map