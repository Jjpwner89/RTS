// A repeatable march shared by the sandbox and its movement checks.
export const MARCH_DRILL = {
  name: 'March past a barrier', note: 'Forty spearmen, ten files wide. Watch files three through five split around the timber.',
  obstacle: true, blue: [['spear', 0, 25, 40]], red: [],
  setUp(b) {
    b.checkWinner = false;
    const r = b.regs[0];
    r.files = 10;
    for (const s of r.soldiers) {
      const p = b.slotPos(r, s.slot);
      s.x = s.lx = p.x; s.z = s.lz = p.z;
    }
    b.walls.placeLine(1, 0, 5, 0, 1, 'wood', { ready: true });
    b.nav.sync();
    b.orderMove([r], 0, -26, Math.PI);
  },
};
