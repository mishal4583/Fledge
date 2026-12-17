// Moving between a screen's buttons with the arrow keys. The ring appears with the first arrow press;
// until then Enter and Space do the screen's main action (the first item).
// Each item: { box: () => [centreX, centreY, width, height], act, on?: () => boolean }
export default class KeyFocus {
  constructor(scene, items) {
    this.items = items;
    this.at = -1;
    this.ring = scene.add.graphics().setDepth(60);
    scene.tweens.add({ targets: this.ring, alpha: 0.55, duration: 500, yoyo: true, repeat: -1 });
  }
  live() { return this.items.filter((i) => !i.on || i.on()); }
  move(dir) {
    const list = this.live();
    if (!list.length) return;
    this.at = this.at < 0 ? (dir > 0 ? Math.min(1, list.length - 1) : list.length - 1) : (this.at + dir + list.length) % list.length;
    this.draw();
  }
  press() {
    const list = this.live();
    const item = list[this.at < 0 ? 0 : Math.min(this.at, list.length - 1)];
    if (item) item.act();
  }
  draw() {
    this.ring.clear();
    const list = this.live();
    if (this.at < 0 || !list.length) return;
    const [x, y, w, h] = list[Math.min(this.at, list.length - 1)].box();
    this.ring.lineStyle(10, 0x1f3318, 0.8).strokeRoundedRect(x - w / 2, y - h / 2, w, h, Math.min(h / 2, 34));
    this.ring.lineStyle(5, 0xffe9a8, 1).strokeRoundedRect(x - w / 2, y - h / 2, w, h, Math.min(h / 2, 34));
  }
  clear() {
    this.at = -1;
    this.ring.clear();
  }
}
