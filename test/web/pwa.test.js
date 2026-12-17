// Installable app: the web manifest, its icons and the iOS tags, on every page with the nav
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DOMParser } from 'linkedom';

const web = new URL('../../web/', import.meta.url);
const read = path => readFileSync(new URL(path, web));
const manifest = JSON.parse(read('manifest.webmanifest'));

// Width and height from the PNG header (IHDR)
const pngSize = path => {
    const png = read(path);
    assert.equal(png.toString('ascii', 1, 4), 'PNG', `${path} is a PNG`);
    return [png.readUInt32BE(16), png.readUInt32BE(20)];
};

test('the manifest opens the home page as a standalone app', () => {
    assert.equal(manifest.name, 'Elite Engineering');
    assert.ok(manifest.short_name && manifest.short_name.length <= 12, 'short_name fits under a home screen icon');
    assert.equal(manifest.start_url, './');
    assert.equal(manifest.scope, './');
    assert.equal(manifest.display, 'standalone');
    assert.match(manifest.background_color, /^#[0-9a-f]{6}$/i);
    assert.match(manifest.theme_color, /^#[0-9a-f]{6}$/i);
});

test('the manifest icons exist at their declared sizes, with a maskable one for Android', () => {
    for (const icon of manifest.icons) {
        const [w, h] = pngSize(icon.src);
        assert.equal(icon.sizes, `${w}x${h}`, icon.src);
        assert.equal(icon.type, 'image/png');
    }
    const sizes = manifest.icons.map(i => i.sizes);
    assert.ok(sizes.includes('192x192') && sizes.includes('512x512'), 'Chrome needs 192 and 512');
    assert.ok(manifest.icons.some(i => i.purpose === 'maskable'));
});

for (const page of ['index.html', 'advertise.html']) {
    test(`${page} links the manifest and the iOS home screen tags`, () => {
        const doc = new DOMParser().parseFromString(read(page).toString(), 'text/html');
        assert.equal(doc.querySelector('link[rel="manifest"]')?.getAttribute('href'), 'manifest.webmanifest');

        const touchIcon = doc.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href');
        assert.deepEqual(pngSize(touchIcon), [180, 180]);

        assert.equal(doc.querySelector('meta[name="apple-mobile-web-app-capable"]')?.getAttribute('content'), 'yes');
        assert.equal(doc.querySelector('meta[name="mobile-web-app-capable"]')?.getAttribute('content'), 'yes');
        assert.equal(doc.querySelector('meta[name="apple-mobile-web-app-title"]')?.getAttribute('content'), manifest.short_name);
        // Without viewport-fit=cover the safe-area insets are 0 and the bars sit under the notch
        assert.match(doc.querySelector('meta[name="viewport"]').getAttribute('content'), /viewport-fit=cover/);
    });
}
