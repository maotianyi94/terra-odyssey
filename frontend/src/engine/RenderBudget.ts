type Device = {
  deviceMemory?: number;
  hardwareConcurrency?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
};

export function slowLink(device: Device = typeof navigator === 'undefined' ? {} : navigator) {
  const net = device.connection;
  return !!net?.saveData || /^(slow-2g|2g|3g)$/.test(net?.effectiveType ?? '');
}

// Sample unclamped frame intervals. A tab switch must not count as GPU pressure.
export class RenderBudget {
  tier: number;
  fps = 0;
  private duration = 0;
  private frames = 0;
  private streak = 0;
  private readonly target: number;
  constructor(width: number, device: Device) {
    const small =
      width < 820 || (device.deviceMemory ?? 8) <= 4 || (device.hardwareConcurrency ?? 8) <= 4;
    this.tier = slowLink(device) ? 0 : small ? 1 : 2;
    this.target = small ? 30 : 60;
  }
  ratio(width: number, height: number, dpr: number) {
    const limit = [950000, 3200000, 8600000][this.tier];
    return Math.max(
      0.5,
      Math.min(
        Math.sqrt(limit / (width * height)),
        this.tier === 0
          ? Math.min(1, dpr * 0.85)
          : this.tier === 1
            ? Math.min(1.65, dpr)
            : Math.min(width < 820 ? 1.75 : 2.0, dpr)
      )
    );
  }
  sample(ms: number, hidden: boolean) {
    if (hidden || ms > 800 || ms <= 0) {
      this.duration = this.frames = this.streak = 0;
      return false;
    }
    this.frames++;
    this.duration += ms;
    if (this.duration < 1000) return false;
    this.fps = Math.round((this.frames * 1000) / this.duration);
    this.frames = this.duration = 0;
    this.streak =
      this.fps < this.target * 0.79
        ? Math.min(0, this.streak) - 1
        : this.fps >= this.target * 0.96
          ? Math.max(0, this.streak) + 1
          : 0;
    if (this.streak <= -2 || this.streak >= 9) {
      this.tier = Math.max(0, Math.min(2, this.tier + Math.sign(this.streak)));
      this.streak = 0;
    }
    return true;
  }
}
