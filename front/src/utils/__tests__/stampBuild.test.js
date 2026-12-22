const fs = require('fs');
const os = require('os');
const path = require('path');
const {
  computeBuildId, stampHtml, stampServiceWorker, stampDist, PLACEHOLDER,
} = require('../../../scripts/stamp-build');

describe('stamp-build', () => {
  it('l\'identifiant est stable pour un même contenu et change avec lui', () => {
    const a = computeBuildId([['index.html', 'a'], ['sw.js', 'b']]);
    expect(a).toMatch(/^[0-9a-f]{10}$/);
    expect(computeBuildId([['index.html', 'a'], ['sw.js', 'b']])).toBe(a);
    expect(computeBuildId([['index.html', 'a2'], ['sw.js', 'b']])).not.toBe(a);
  });

  it('ajoute la balise du build dans index.html, puis la remplace', () => {
    const once = stampHtml('<html><head><title>x</title></head></html>', 'abc');
    expect(once).toContain('<meta name="athly-build" content="abc" /></head>');
    const twice = stampHtml(once, 'def');
    expect(twice.match(/athly-build/g)).toHaveLength(1);
    expect(twice).toContain('content="def"');
  });

  it('remplace l\'identifiant dans sw.js et refuse un sw.js sans repère', () => {
    const out = stampServiceWorker(`const BUILD = '${PLACEHOLDER}'; // ${PLACEHOLDER}`, 'abc');
    expect(out).not.toContain(PLACEHOLDER);
    expect(out).toContain("const BUILD = 'abc'");
    expect(() => stampServiceWorker('const BUILD = 1;', 'abc')).toThrow();
  });

  it('marque un dossier de build : deux contenus donnent deux sw.js différents', () => {
    const build = (appJs) => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'athly-stamp-'));
      fs.writeFileSync(path.join(dir, 'index.html'), `<html><head></head><body>${appJs}</body></html>`);
      fs.writeFileSync(path.join(dir, 'register-sw.js'), '//r');
      fs.writeFileSync(path.join(dir, 'manifest.webmanifest'), '{}');
      fs.writeFileSync(path.join(dir, 'sw.js'), `const BUILD = '${PLACEHOLDER}';`);
      const id = stampDist(dir, '1.0.0');
      return { dir, id };
    };
    const one = build('app-1');
    const two = build('app-2');
    expect(one.id).not.toBe(two.id);
    const swOne = fs.readFileSync(path.join(one.dir, 'sw.js'), 'utf8');
    const swTwo = fs.readFileSync(path.join(two.dir, 'sw.js'), 'utf8');
    expect(swOne).not.toBe(swTwo);
    expect(JSON.parse(fs.readFileSync(path.join(one.dir, 'version.json'), 'utf8')))
      .toEqual({ version: '1.0.0', build: one.id });
    expect(fs.readFileSync(path.join(one.dir, 'index.html'), 'utf8')).toContain(`content="${one.id}"`);
  });
});
