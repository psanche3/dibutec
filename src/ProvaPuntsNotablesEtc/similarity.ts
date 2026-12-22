import type { Vec2 } from './types.js';

/**
 * Transformación de similitud (traslación + rotación + escala uniforme):
 *   x' = a·x − b·y + tx
 *   y' = b·x + a·y + ty
 * escala = hypot(a,b), rotación = atan2(b,a).
 * Cubre mover, escalar y rotar (individual o en grupo) y su composición.
 */
export interface Similarity {
  readonly a: number;
  readonly b: number;
  readonly tx: number;
  readonly ty: number;
}

export const IDENTITY: Similarity = { a: 1, b: 0, tx: 0, ty: 0 };

export const translation = (dx: number, dy: number): Similarity => ({ a: 1, b: 0, tx: dx, ty: dy });

/** Escala `factor` y rota `angle` (rad, antihorario) alrededor de `center`. */
export const about = (center: Vec2, factor: number, angle: number): Similarity => {
  const a = factor * Math.cos(angle);
  const b = factor * Math.sin(angle);
  return { a, b, tx: center.x - (a * center.x - b * center.y), ty: center.y - (b * center.x + a * center.y) };
};

export const rotation = (center: Vec2, angle: number): Similarity => about(center, 1, angle);
export const scaling = (center: Vec2, factor: number): Similarity => about(center, factor, 0);

/** Aplica primero `first` y después `second`. */
export const compose = (second: Similarity, first: Similarity): Similarity => ({
  a: second.a * first.a - second.b * first.b,
  b: second.a * first.b + second.b * first.a,
  tx: second.a * first.tx - second.b * first.ty + second.tx,
  ty: second.b * first.tx + second.a * first.ty + second.ty,
});

export const applyToPoint = (t: Similarity, p: Vec2): Vec2 => ({
  x: t.a * p.x - t.b * p.y + t.tx,
  y: t.b * p.x + t.a * p.y + t.ty,
});

export const scaleOf = (t: Similarity): number => Math.hypot(t.a, t.b);
export const rotationOf = (t: Similarity): number => Math.atan2(t.b, t.a);
