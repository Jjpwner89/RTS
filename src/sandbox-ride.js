// Two identical cavalry commands, one into bows and one into presented spears.
export const RIDE_DRILL = {
  name: 'Ride through the line',
  note: 'Two lanes. Give the horsemen a point beyond the bows or the braced spears.',
  blue: [['cav', -18, 22, 16], ['cav', 18, 22, 16]],
  red: [['archer', -18, 3, 24], ['spear', 18, 3, 24]],
  setUp(b) {
    b.checkWinner = false;
    for (const r of b.regs) {
      r.files = 8;
      for (const s of r.soldiers) {
        const p = b.slotPos(r, s.slot);
        s.x = s.lx = p.x; s.z = s.lz = p.z;
      }
      if (r.side) b.setHold([r], true);
      else {
        b.orderMove([r], r.x, -32, Math.PI);
        r.runOnce = true;
      }
    }
  },
};

export function ridePanel(el, b) {
  const line = (horse, enemy) => {
    const through = horse.soldiers.filter(s => s.alive && !s.gone && s.z < -11).length;
    const hurt = enemy.soldiers.filter(s => s.hp < enemy.T.hp).length;
    const brace = horse.braced ? '<br><strong>Charge checked by braced spears</strong><br>' + horse.braced + ' brace impacts' : '';
    return '<p><b>' + enemy.T.name + '</b><br>' + through + ' riders through · ' + hurt + ' foes hit' + brace + '</p>';
  };
  el.innerHTML = '<h4>Ride through the line</h4><p>Press Resume for both passes. Right-click ground beyond a line to ride through it again. Click an enemy with the attack order to stay and fight.</p>' +
    line(b.regs[0], b.regs[2]) + line(b.regs[1], b.regs[3]);
}
