export class Input {
  constructor() {
    this.keys = new Set();
    this.steer = 0;
    this.throttle = 0;
    this.brake = 0;
    this.nitro = false;
    this.pausePressed = false;
    this.mutePressed = false;
    this.touchSteer = 0;
    this.touchThrottle = 0;
    this.touchBrake = 0;
    this.touchNitro = false;
    this.usingTouch = matchMedia('(pointer: coarse)').matches
      || navigator.maxTouchPoints > 0
      || window.innerWidth < 820
      || Math.min(window.innerWidth, window.innerHeight) < 500;
    this.bind();
  }

  bind() {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (e.code === 'Escape' || e.code === 'KeyP') this.pausePressed = true;
      if (e.code === 'KeyM') this.mutePressed = true;
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  bindTouch(root) {
    const hold = (el, on, off) => {
      if (!el) return;
      const start = (e) => {
        e.preventDefault();
        this.usingTouch = true;
        on();
      };
      const end = (e) => {
        e.preventDefault();
        off();
      };
      el.addEventListener('pointerdown', start);
      el.addEventListener('pointerup', end);
      el.addEventListener('pointerleave', end);
      el.addEventListener('pointercancel', end);
    };
    hold(root.querySelector('[data-ctrl="left"]'), () => { this.touchSteer = -1; }, () => { if (this.touchSteer < 0) this.touchSteer = 0; });
    hold(root.querySelector('[data-ctrl="right"]'), () => { this.touchSteer = 1; }, () => { if (this.touchSteer > 0) this.touchSteer = 0; });
    hold(root.querySelector('[data-ctrl="gas"]'), () => { this.touchThrottle = 1; }, () => { this.touchThrottle = 0; });
    hold(root.querySelector('[data-ctrl="brake"]'), () => { this.touchBrake = 1; }, () => { this.touchBrake = 0; });
    hold(root.querySelector('[data-ctrl="nitro"]'), () => { this.touchNitro = true; }, () => { this.touchNitro = false; });
  }

  sample() {
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const keySteer = (right ? 1 : 0) - (left ? 1 : 0);
    this.steer = keySteer !== 0 ? keySteer : this.touchSteer;
    this.throttle = this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : this.touchThrottle;
    this.brake = this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : this.touchBrake;
    this.nitro = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('Space') || this.touchNitro;
    const pause = this.pausePressed;
    const mute = this.mutePressed;
    this.pausePressed = false;
    this.mutePressed = false;
    return { steer: this.steer, throttle: this.throttle, brake: this.brake, nitro: this.nitro, pause, mute };
  }
}
