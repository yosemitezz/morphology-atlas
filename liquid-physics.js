/* Liquid Glass UI · https://liquidglass.onemorethink.dev/r/liquid-glass.json
   controls/glass/physics.ts · SHA256 bff75e98981989b20adf305e28983ed0adccee2223ef97573b109749f16c62f4

MIT License

Copyright (c) 2026 Bilal Abdullah Gürşen

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
export function stepSpring(s, target, omega, zeta, dt) {
    const d = s.x - target;
    if (zeta > 0.9995) {
        const b = s.v + omega * d;
        const e = Math.exp(-omega * dt);
        s.x = target + (d + b * dt) * e;
        s.v = (s.v - omega * b * dt) * e;
    } else {
        const wd = omega * Math.sqrt(1 - zeta * zeta);
        const b = (s.v + zeta * omega * d) / wd;
        const e = Math.exp(-zeta * omega * dt);
        const cos = Math.cos(wd * dt);
        const sin = Math.sin(wd * dt);
        const x = (d * cos + b * sin) * e;
        s.x = target + x;
        s.v = e * wd * (b * cos - d * sin) - zeta * omega * x;
    }
    const settled = Math.abs(s.x - target) < 5e-4 * Math.max(1, Math.abs(target)) && Math.abs(s.v) < 0.005;
    if (settled) {
        s.x = target;
        s.v = 0;
    }
    return !settled;
}
export const PRESS = {
    omega: 16,
    zeta: 0.6
};
export const HOVER_X = {
    omega: 17,
    zeta: 0.42
};
export const HOVER_Y = {
    omega: 12,
    zeta: 0.34
};
export const lerp = (a, b, t)=>a + (b - a) * t;
export const saturate = (v)=>Math.max(0, Math.min(1, v));
export const sliderOptics = {
    refraction: 37,
    restRefraction: 6,
    bevelWidth: 62,
    cornerRadius: 126,
    magnification: 0,
    dispersion: 0.12,
    blurCenter: 0.35,
    blurEdge: 2.2,
    frostBlur: 4,
    rimIntensity: 0.55,
    topReflection: 0.3,
    innerShading: 0.1,
    causticStrength: 0.08,
    shadowOpacity: 0.12,
    shadowSoftness: 34,
    shadowOffset: 22
};
export function pressedLens(press, rest, lens, frostAtRest, o = sliderOptics) {
    const p = Math.max(-0.12, Math.min(1.15, press));
    const pc = saturate(press);
    const hx = lerp(rest.w / 2, lens.w / 2, p);
    const hy = lerp(rest.h / 2, lens.h / 2, p);
    const frost = frostAtRest * (1 - pc);
    const clear = 1 - frost;
    return {
        hx,
        hy,
        radius: Math.min(lerp(rest.h / 2, o.cornerRadius, pc), Math.min(hx, hy) - 1),
        bevel: Math.max(lerp(rest.h * 0.42, o.bevelWidth, pc), 2),
        refract: lerp(o.restRefraction, o.refraction, pc) * lerp(0.06, 1, clear),
        mag: o.magnification * pc,
        disp: o.dispersion * clear,
        blurCenter: lerp(o.blurCenter, o.frostBlur, frost),
        blurEdge: lerp(o.blurEdge, o.frostBlur, frost),
        frost,
        rim: o.rimIntensity * lerp(0.04, 1, clear),
        caustic: o.causticStrength * clear,
        inner: o.innerShading * clear,
        topRefl: o.topReflection * clear,
        shadowOpacity: o.shadowOpacity * lerp(0.55, 1, pc) * clear,
        shadowSoftness: o.shadowSoftness * lerp(0.6, 1, pc),
        shadowOffset: o.shadowOffset * lerp(0.5, 1, pc)
    };
}
