export const IDENTITY = { a: 1, b: 0, tx: 0, ty: 0 };
export const translation = (dx, dy) => ({ a: 1, b: 0, tx: dx, ty: dy });
export const about = (center, factor, angle) => {
    const a = factor * Math.cos(angle);
    const b = factor * Math.sin(angle);
    return { a, b, tx: center.x - (a * center.x - b * center.y), ty: center.y - (b * center.x + a * center.y) };
};
export const rotation = (center, angle) => about(center, 1, angle);
export const scaling = (center, factor) => about(center, factor, 0);
export const compose = (second, first) => ({
    a: second.a * first.a - second.b * first.b,
    b: second.a * first.b + second.b * first.a,
    tx: second.a * first.tx - second.b * first.ty + second.tx,
    ty: second.b * first.tx + second.a * first.ty + second.ty,
});
export const applyToPoint = (t, p) => ({
    x: t.a * p.x - t.b * p.y + t.tx,
    y: t.b * p.x + t.a * p.y + t.ty,
});
export const scaleOf = (t) => Math.hypot(t.a, t.b);
export const rotationOf = (t) => Math.atan2(t.b, t.a);
//# sourceMappingURL=similarity.js.map