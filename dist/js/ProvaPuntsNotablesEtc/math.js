export const TWO_PI = Math.PI * 2;
export const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
export const mul = (a, k) => ({ x: a.x * k, y: a.y * k });
export const dot = (a, b) => a.x * b.x + a.y * b.y;
export const cross = (a, b) => a.x * b.y - a.y * b.x;
export const len = (a) => Math.hypot(a.x, a.y);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const lerp = (a, b, t) => ({
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
});
export const normalizeAngle = (a) => {
    const r = a % TWO_PI;
    return r < 0 ? r + TWO_PI : r;
};
export const pointOnCircle = (c, r, angle) => ({
    x: c.x + r * Math.cos(angle),
    y: c.y + r * Math.sin(angle),
});
//# sourceMappingURL=math.js.map