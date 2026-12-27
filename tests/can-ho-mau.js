// Căn hộ mẫu (số tự đặt) dùng cho bo-tri.test.js và ca Playwright bo-tri
module.exports = C => {
  const room = (id, name, x, y, w, h, t, openings = [], segs = {}) => ({...C.rectRoom(x, y, w, h, name), id, openings: openings.map((o, i) => ({id: id + 'o' + i, hinge: 'l', swing: 'in', ...o})), segs: [0, 1, 2, 3].map(i => ({t: t[i], ...segs[i]}))});
  const p = C.newPlan({name: 'Căn hộ mẫu', address: 'Hà Nội', wall: 200, partition: 100}), f = p.floors[0];
  f.rooms = [
    room('khach', 'Phòng khách + bếp', 0, 0, 4200, 7800, [200, 100, 200, 200], [{seg: 0, at: 600, w: 950, type: 'door'}, {seg: 2, at: 900, w: 2400, type: 'window'}, {seg: 1, at: 3300, w: 1000, type: 'open'}]),
    room('ngu2', 'P. ngủ 2', 4300, 0, 3600, 3200, [200, 200, 100, 100], [{seg: 1, at: 900, w: 1500, type: 'window'}]),
    room('sanh', 'Sảnh', 4300, 3300, 1800, 1000, [100, 100, 100, 100], [{seg: 0, at: 700, w: 800, type: 'door', swing: 'out'}, {seg: 1, at: 150, w: 700, type: 'door', swing: 'out', hinge: 'r'}, {seg: 2, at: 700, w: 850, type: 'door', swing: 'out'}]),
    room('wc', 'WC', 6200, 3300, 1700, 2000, [100, 200, 100, 100]),
    room('master', 'P. ngủ master', 4300, 5400, 3600, 2400, [100, 200, 200, 100], [{seg: 1, at: 500, w: 1400, type: 'window'}]),
    room('dem', 'Lối vào', 4300, 4400, 1800, 900, [100, 100, 100, 100], [], {2: {k: 'open'}})
  ];
  f.columns = [{id: 'c1', kind: 'col', x: 150, y: 7650, w: 500, h: 500}, {id: 'c2', kind: 'box', x: 7650, y: 3550, w: 500, h: 500}];
  return p;
};
