// Regenerates every app icon and splash image from ONE source: assets/source/logo-mark-source.png (the snowflake mark, dark on white).
// The icons carry the mark only, never the "urban club" wordmark. Run `npm run icons` after changing the source or the sizes below,
// then commit the generated files in assets/images. Needs the dev dependency `pngjs`.
const { PNG } = require("pngjs");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..", "assets");
const src = PNG.sync.read(fs.readFileSync(path.join(root, "source", "logo-mark-source.png")));
const dark = (x, y) => 1 - src.data[(y * src.width + x) * 4] / 255;

// Tight box around the mark, so every icon centres the mark itself and not the padding of the source.
let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) if (dark(x, y) > 0.15) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
x0 = Math.max(0, x0 - 3); y0 = Math.max(0, y0 - 3); x1 = Math.min(src.width - 1, x1 + 3); y1 = Math.min(src.height - 1, y1 + 3);
const sw = x1 - x0 + 1, sh = y1 - y0 + 1;
const S = new Float32Array(sw * sh);
for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) S[y * sw + x] = dark(x0 + x, y0 + y);

// Bicubic (Catmull-Rom) upscale, then a smooth threshold on the darkness, so the thin lines stay crisp at any size.
const cr = (t, a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
const px = (x, y) => S[Math.min(sh - 1, Math.max(0, y)) * sw + Math.min(sw - 1, Math.max(0, x))];
const sample = (fx, fy) => {
	const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, r = [];
	for (let j = -1; j <= 2; j++) r.push(cr(tx, px(ix - 1, iy + j), px(ix, iy + j), px(ix + 1, iy + j), px(ix + 2, iy + j)));
	return cr(ty, r[0], r[1], r[2], r[3]);
};
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// mh = height of the mark in pixels, centred on a size x size canvas; bg is RGBA; fg is RGB.
function make(size, mh, bg, fg) {
	const mw = Math.round((mh * sw) / sh);
	const out = new PNG({ width: size, height: size });
	for (let i = 0; i < size * size; i++) out.data.set(bg, i * 4);
	const ox = Math.round((size - mw) / 2), oy = Math.round((size - mh) / 2);
	for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
		const a = smooth(0.22, 0.7, sample((x * (sw - 1)) / (mw - 1), (y * (sh - 1)) / (mh - 1)));
		if (a <= 0) continue;
		const i = ((oy + y) * size + ox + x) * 4;
		if (out.data[i + 3] === 0) { out.data[i] = fg[0]; out.data[i + 1] = fg[1]; out.data[i + 2] = fg[2]; out.data[i + 3] = Math.round(255 * a); continue; }
		for (let k = 0; k < 3; k++) out.data[i + k] = Math.round(fg[k] * a + out.data[i + k] * (1 - a));
	}
	return out;
}

const BLACK = [0, 0, 0], WHITE = [255, 255, 255], CLEAR = [0, 0, 0, 0], PAPER = [255, 255, 255, 255];
const write = (name, png) => fs.writeFileSync(path.join(root, "images", name), PNG.sync.write(png));
write("icon.png", make(1024, 560, PAPER, BLACK)); // iOS and the store listing
write("android-icon-foreground.png", make(512, 276, CLEAR, BLACK)); // inside Android's circular safe zone
write("android-icon-monochrome.png", make(432, 233, CLEAR, BLACK));
write("favicon.png", make(48, 38, PAPER, BLACK));
write("splash-icon.png", make(512, 400, CLEAR, WHITE)); // white on the navy launch screen
write("splash-icon-android.png", make(1024, 480, CLEAR, WHITE));
// The in-app logo (sign-in screen): the mark alone, black on transparent, cut from the same clean source so no part of the wordmark can ride along.
{
	const mh = 330, mw = Math.round((mh * sw) / sh), out = new PNG({ width: mw, height: mh });
	for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
		const a = smooth(0.22, 0.7, sample((x * (sw - 1)) / (mw - 1), (y * (sh - 1)) / (mh - 1)));
		out.data.set([0, 0, 0, Math.round(255 * a)], (y * mw + x) * 4);
	}
	fs.writeFileSync(path.join(root, "images", "logo-mark.png"), PNG.sync.write(out));
	console.log("logo-mark", mw, mh);
}
console.log("icons written");
