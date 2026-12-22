const fs = require('fs');
const path = require('path');

let mockOS;
let mockWindow;
let mockScreen;

jest.mock('react-native', () => ({
  get Platform() { return { OS: mockOS }; },
  useWindowDimensions: () => mockWindow,
  Dimensions: { get: (dim) => (dim === 'screen' ? mockScreen : mockWindow) },
}), { virtual: true });

const { useFullScreenBox } = require('../useFullScreenBox');

const SRC = path.join(__dirname, '..', '..');

function sources(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : sources(p);
    return e.name.endsWith('.js') ? [p] : [];
  });
}

describe('useFullScreenBox', () => {
  beforeEach(() => {
    mockWindow = { width: 360, height: 640 };
    mockScreen = { width: 360, height: 800 };
  });

  test('web : la zone visible, même si l\'écran physique est plus grand', () => {
    mockOS = 'web';
    expect(useFullScreenBox()).toEqual({ width: 360, height: 640 });
  });

  test('Android natif : la hauteur de l\'écran, pour passer sous la barre de navigation', () => {
    mockOS = 'android';
    expect(useFullScreenBox()).toEqual({ width: 360, height: 800 });
  });

  test('iOS natif : même règle qu\'Android', () => {
    mockOS = 'ios';
    mockScreen = { width: 360, height: 640 };
    expect(useFullScreenBox()).toEqual({ width: 360, height: 640 });
  });
});

test('aucun autre fichier ne lit la taille de l\'écran physique', () => {
  const readers = sources(SRC)
    .filter((f) => /Dimensions\.get\(\s*['"]screen['"]\s*\)/.test(fs.readFileSync(f, 'utf8')))
    .map((f) => path.relative(SRC, f));
  expect(readers).toEqual([path.join('hooks', 'useFullScreenBox.js')]);
});
