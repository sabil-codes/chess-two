// The little 8-bit pictures of the puzzles: flowers, jams, pastries, yarn. Drawn with the same few shapes as the hidden pictures
// (puz-pics.js): paintList turns them into dots with light, shade and an outline. Read by puz-ui.js, which keeps each once drawn.
(function (root, make){ if (typeof module === 'object' && module.exports) module.exports = make(require('./puz-pics.js')); else root.ZooPuzArt = make(root.ZooPuzPics); })(typeof self !== 'undefined' ? self : this, function (S){
  'use strict';
  const { E, B, P, L, HUES } = S;
  Object.assign(HUES, { berry: [338, 70, 50], plum: [288, 38, 44], peach: [18, 92, 74], kiwi: [82, 52, 56], grape: [262, 46, 52], lime: [70, 62, 62], cherry: [356, 74, 46], apricot: [34, 94, 62], bluejam: [230, 52, 50], choc: [18, 42, 32], crust: [30, 66, 58], cream2: [44, 80, 86], icing: [340, 80, 84], teal: [178, 44, 50] });
  const ring = (c, n, d, r, x = 50, y = 50, ry = r, turn = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832 - 1.5708 + turn; return E(c, x + Math.cos(a) * d, y + Math.sin(a) * d, r, ry, a + 1.5708); });
  const smile = (x, y, gap, r = 5) => [E('dark', x - gap, y, r, r * 1.3), E('dark', x + gap, y, r, r * 1.3), E('blush', x - gap - r * 1.9, y + r * 1.7, r * 0.95, r * 0.7), E('blush', x + gap + r * 1.9, y + r * 1.7, r * 0.95, r * 0.7)];
  // one flower for each bed: nine shapes as well as nine colours
  const FLOWERS = [
    { name: 'daisy', s: [...ring('white', 8, 27, 15), E('gold', 50, 50, 17)] },
    { name: 'rose', s: [E('red', 50, 50, 40, 38), E('rose', 46, 46, 27, 25), E('red', 52, 50, 17, 16), E('rose', 51, 50, 8, 8), E('leaf', 82, 82, 14, 8, 0.7), E('leaf', 18, 82, 14, 8, -0.7)] },
    { name: 'tulip', s: [L('green', 50, 60, 50, 96, 9), E('leaf', 28, 82, 8, 18, -0.5), E('leaf', 72, 82, 8, 18, 0.5), P('violet', [22, 14, 38, 30, 50, 8, 62, 30, 78, 14, 78, 50, 64, 68, 36, 68, 22, 50])] },
    { name: 'sunflower', s: [...ring('gold', 10, 32, 13, 50, 50, 17), E('brown', 50, 50, 21), E('choc', 50, 50, 12)] },
    { name: 'bluebell', s: [L('green', 30, 96, 30, 22, 7), L('green', 30, 22, 58, 14, 7), P('blue', [40, 22, 78, 22, 84, 52, 92, 66, 74, 60, 60, 70, 46, 60, 28, 66, 36, 52]), E('white', 50, 36, 5, 8, 0.2)] },
    { name: 'poppy', s: [E('orange', 32, 38, 25, 24), E('orange', 68, 38, 25, 24), E('orange', 36, 64, 25, 22), E('orange', 64, 64, 25, 22), E('dark', 50, 50, 12), E('lemon', 50, 50, 5)] },
    { name: 'blossom', s: [...ring('pink', 5, 25, 20), E('lemon', 50, 50, 11), E('rose', 50, 50, 5)] },
    { name: 'clover', s: [L('green', 50, 52, 60, 98, 8), ...ring('leaf', 4, 23, 19, 50, 42, 19, 0.785), E('lime', 50, 42, 7)] },
    { name: 'lily', s: [...ring('sky', 6, 26, 10, 50, 50, 22), E('white', 50, 50, 13), E('gold', 50, 50, 6)] },
  ];
  // what is in each jam, by its own shape: the picture sits in the layer
  const JAMS = [
    { name: 'strawberry', c: 'red', s: [P('red', [10, 32, 90, 32, 50, 96]), E('red', 32, 36, 22, 20), E('red', 68, 36, 22, 20), E('lemon', 34, 46, 5, 6), E('lemon', 62, 46, 5, 6), E('lemon', 48, 68, 5, 6), E('green', 50, 16, 26, 11)] },
    { name: 'blueberry', c: 'bluejam', s: [E('bluejam', 50, 52, 42, 42), P('sky', [50, 14, 60, 28, 76, 28, 64, 40, 50, 36, 36, 40, 24, 28, 40, 28]), E('white', 30, 60, 6, 9, 0.4)] },
    { name: 'apricot', c: 'apricot', s: [E('apricot', 50, 54, 42, 40), L('orange', 50, 20, 44, 88, 6), E('leaf', 66, 12, 22, 10, -0.2), E('white', 26, 46, 6, 9, 0.4)] },
    { name: 'kiwi', c: 'kiwi', s: [E('brown', 50, 50, 46, 44), E('kiwi', 50, 50, 37, 35), E('cream2', 50, 50, 13, 12), ...ring('dark', 7, 23, 4)] },
    { name: 'grape', c: 'grape', s: [L('green', 50, 26, 58, 2, 7), ...[[22, 32], [50, 30], [78, 32], [36, 55], [64, 55], [50, 80]].map(([x, y]) => E('grape', x, y, 17, 16))] },
    { name: 'lemon', c: 'lemon', s: [P('lemon', [2, 52, 20, 38, 20, 66]), P('lemon', [98, 48, 80, 34, 80, 62]), E('lemon', 50, 50, 38, 33), E('white', 34, 40, 8, 6, -0.4), E('leaf', 66, 12, 18, 8, -0.4)] },
    { name: 'plum', c: 'plum', s: [E('plum', 50, 56, 36, 40), L('brown', 50, 22, 56, 2, 8), L('dark', 52, 26, 60, 88, 5), E('icing', 32, 46, 6, 11, 0.3)] },
    { name: 'mint', c: 'mint', s: [E('teal', 28, 44, 20, 32, -0.5), E('teal', 72, 44, 20, 32, 0.5), E('mint', 50, 56, 19, 36), L('teal', 50, 28, 50, 98, 5)] },
    { name: 'cocoa', c: 'choc', s: [E('choc', 50, 50, 40, 28, -0.5), L('brown', 26, 66, 74, 34, 7), L('brown', 20, 48, 50, 26, 5), L('brown', 50, 74, 80, 52, 5)] },
    { name: 'rose', c: 'icing', s: [...ring('rose', 5, 24, 21), E('icing', 50, 50, 17), E('rose', 50, 50, 8)] },
  ];
  // from a sugar cube to a birthday cake
  const PASTRIES = [
    { name: 'sugar cube', bg: 205, s: [B('white', 24, 30, 54, 50, 6), P('grey', [24, 34, 36, 20, 88, 20, 78, 34], 1), P('grey', [78, 32, 88, 20, 88, 66, 78, 78]), ...smile(50, 54, 12, 4)] },
    { name: 'biscuit', bg: 38, s: [E('tan', 50, 52, 42, 40), E('choc', 30, 34, 7), E('choc', 66, 28, 6), E('choc', 76, 62, 7), E('choc', 34, 80, 6), E('choc', 54, 82, 5), ...smile(50, 52, 13, 4.5)] },
    { name: 'macaron', bg: 158, s: [E('mint', 50, 34, 42, 24), B('mint', 8, 34, 84, 10, 3), B('cream2', 12, 46, 76, 13, 4), B('mint', 8, 60, 84, 12, 4), E('mint', 50, 72, 42, 14), ...smile(50, 32, 13, 4.5)] },
    { name: 'doughnut', bg: 330, s: [E('tan', 50, 53, 45, 42), E('pink', 50, 49, 41, 37), E('white', 50, 50, 13, 11, 0, 3), L('gold', 24, 34, 30, 28, 6), L('sky', 46, 20, 54, 22, 6), L('white', 74, 30, 78, 38, 6), L('sky', 20, 60, 24, 66, 6), L('gold', 74, 66, 80, 60, 6), L('white', 44, 78, 52, 76, 6)] },
    { name: 'croissant', bg: 28, s: [E('crust', 16, 66, 14, 16, 0.4), E('crust', 84, 66, 14, 16, -0.4), E('apricot', 30, 48, 18, 24, 0.5), E('apricot', 70, 48, 18, 24, -0.5), E('crust', 50, 44, 20, 28), ...smile(50, 44, 9, 4)] },
    { name: 'muffin', bg: 268, s: [P('sky', [20, 54, 80, 54, 70, 94, 30, 94]), L('white', 38, 60, 42, 90, 5), L('white', 62, 60, 58, 90, 5), E('tan', 50, 40, 40, 26), E('bluejam', 30, 30, 7), E('bluejam', 58, 22, 7), E('bluejam', 76, 40, 6), ...smile(48, 44, 11, 4)] },
    { name: 'pancakes', bg: 48, s: [E('sky', 50, 88, 48, 9), E('crust', 50, 76, 40, 13), E('tan', 50, 64, 40, 13), E('crust', 50, 52, 40, 13), E('tan', 50, 40, 40, 14), P('gold', [20, 38, 80, 38, 78, 54, 72, 66, 66, 52, 54, 52, 48, 74, 40, 52, 28, 50]), B('lemon', 40, 20, 22, 14, 3)] },
    { name: 'swiss roll', bg: 350, s: [B('brown', 40, 22, 56, 60, 8), E('brown', 38, 52, 32, 32), E('icing', 38, 52, 24, 24), E('brown', 38, 52, 17, 17), E('icing', 38, 52, 9, 9), E('red', 82, 16, 9), E('leaf', 68, 18, 9, 5, 0.4), L('icing', 74, 24, 74, 44, 6), L('icing', 88, 24, 88, 38, 6)] },
    { name: 'berry pie', bg: 10, s: [P('grey', [8, 58, 92, 58, 78, 90, 22, 90]), E('berry', 50, 50, 42, 24), L('crust', 24, 32, 46, 72, 9), L('crust', 50, 26, 70, 70, 9), L('crust', 76, 32, 54, 72, 9), L('crust', 50, 26, 30, 70, 9), ...[10, 26, 42, 58, 74, 90].map(x => E('tan', x, 58, 10, 8))] },
    { name: 'ice cream sundae', bg: 190, s: [P('sky', [16, 48, 84, 48, 62, 78, 38, 78]), L('sky', 50, 76, 50, 92, 9), B('sky', 28, 90, 44, 8, 3), E('icing', 32, 36, 19, 18), E('cream2', 68, 36, 19, 18), E('choc', 50, 26, 20, 17), E('red', 50, 6, 8), L('tan', 78, 26, 92, 4, 8), ...smile(50, 58, 10, 3.6)] },
    { name: 'birthday cake', bg: 300, s: [E('gold', 50, 92, 48, 7), B('icing', 10, 58, 80, 32, 5), B('cream2', 22, 32, 56, 28, 5), E('rose', 20, 60, 8), E('rose', 36, 60, 8), E('rose', 52, 60, 8), E('rose', 68, 60, 8), E('rose', 82, 60, 7), L('sky', 34, 16, 34, 32, 6), L('red', 50, 14, 50, 32, 6), L('mint', 66, 16, 66, 32, 6), E('gold', 34, 9, 5, 7), E('gold', 50, 7, 5, 7), E('gold', 66, 9, 5, 7), ...smile(50, 74, 12, 4)] },
  ];
  // the marks on the yarn balls: a shape for each colour
  const YARNS = [['red', 'heart'], ['sky', 'star'], ['gold', 'sun'], ['green', 'leaf'], ['violet', 'moon'], ['orange', 'square'], ['pink', 'flower'], ['teal', 'drop'], ['brown', 'cross'], ['blue', 'ring'], ['lime', 'bolt']];
  const MARK = { heart: c => [E(c, 38, 42, 13), E(c, 62, 42, 13), P(c, [26, 48, 74, 48, 50, 76])], star: c => { const q = []; for (let i = 0; i < 10; i++){ const a = i * 0.62832 - 1.5708, d = i % 2 ? 11 : 27; q.push(50 + Math.cos(a) * d, 52 + Math.sin(a) * d); } return [P(c, q)]; }, sun: c => [E(c, 50, 50, 13), ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * 0.7854; return L(c, 50 + Math.cos(a) * 18, 50 + Math.sin(a) * 18, 50 + Math.cos(a) * 25, 50 + Math.sin(a) * 25, 6); })], leaf: c => [E(c, 52, 48, 13, 25, 0.7), L(c, 32, 72, 40, 62, 6)], moon: c => [E(c, 48, 50, 23), E(c, 60, 44, 20, 20, 0, 3)], square: c => [B(c, 31, 31, 38, 38, 3)], flower: c => [...ring(c, 5, 15, 11), E(c, 50, 50, 7)], drop: c => [E(c, 50, 58, 17), P(c, [50, 22, 65, 52, 35, 52])], cross: c => [L(c, 34, 34, 66, 66, 11), L(c, 66, 34, 34, 66, 11)], ring: c => [E(c, 50, 50, 24), E(c, 50, 50, 12, 12, 0, 3)], bolt: c => [P(c, [58, 20, 32, 54, 48, 54, 42, 80, 68, 44, 52, 44])] };
  const PAW = [E('rose', 50, 66, 25, 21), E('rose', 20, 42, 10, 13, -0.3), E('rose', 40, 24, 10, 14, -0.1), E('rose', 62, 24, 10, 14, 0.1), E('rose', 82, 42, 10, 13, 0.3)];
  // the pictures on the shelf
  const ICONS = {
    pic: S.PICS.cat(() => 0.3).s, bed: [B('leaf', 4, 60, 92, 34, 8), B('brown', 10, 70, 80, 18, 4), L('green', 26, 40, 26, 74, 5), L('green', 50, 30, 50, 74, 5), L('green', 75, 42, 75, 74, 5), ...ring('pink', 5, 10, 8, 26, 34), E('lemon', 26, 34, 5), ...ring('white', 7, 12, 7, 50, 20), E('gold', 50, 20, 7), P('violet', [62, 22, 69, 30, 75, 20, 81, 30, 88, 22, 86, 44, 75, 50, 64, 44])],
    yarn: [E('rose', 42, 52, 36, 35), L('icing', 14, 40, 60, 24, 4), L('icing', 10, 54, 72, 34, 4), L('icing', 16, 70, 76, 48, 4), L('icing', 40, 20, 66, 74, 4), L('icing', 26, 26, 52, 84, 4), L('rose', 66, 80, 86, 88, 7), L('rose', 86, 88, 96, 74, 7), L('tan', 52, 40, 92, 6, 5), L('tan', 30, 34, 12, 4, 5)],
    jam: [B('red', 22, 24, 56, 70, 12), B('cream', 16, 10, 68, 18, 5), L('rose', 28, 12, 28, 26, 5), L('rose', 44, 12, 44, 26, 5), L('rose', 60, 12, 60, 26, 5), L('rose', 75, 12, 75, 26, 5), B('cream2', 30, 44, 40, 34, 4), E('red', 43, 58, 7), E('red', 57, 58, 7), P('red', [36, 61, 64, 61, 50, 74]), E('white', 28, 38, 3, 9)],
    bake: PASTRIES[10].s, paw: PAW,
  };
  return { FLOWERS, JAMS, PASTRIES, YARNS, MARK, ICONS, PAW };
});
