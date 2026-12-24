type Device = {
  deviceMemory?: number;
  hardwareConcurrency?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
};

export function slowLink(device: Device = typeof navigator === 'undefined' ? {} : navigator) {
  const net = device.connection;
  return !!net?.saveData || /^(slow-2g|2g|3g)$/.test(net?.effectiveType ?? '');
}

// Sample unclamped frame intervals. A tab switch or initial asset streaming must not trigger blurry DPR drops.
export class RenderBudget {
  tier: number;
  fps = 0;
  private duration = 0;
  private frames = 0;
  private streak = 0;
  private warmupMs = 6500;
  private readonly isSmallDevice: boolean;
  constructor(width: number, device: Device) {
    this.isSmallDevice =
      width < 820 || (device.deviceMemory ?? 8) <= 3 || (device.hardwareConcurrency ?? 8) <= 3;
    this.tier = slowLink(device) ? 1 : this.isSmallDevice ? 1 : 2;
  }
  ratio(width: number, height: number, dpr: number) {
    const area = Math.max(1, width * height);
    // High pixel budgets so Retina desktops (e.g. 1728x1117 @ 2x = 7.7M px) always render at crisp 2.0x native DPR,
    // and even under extreme GPU load never drop below 1.4x CSS DPR (eliminating <1x blurry pixel blocks!).
    const limit = this.isSmallDevice
      ? [1800000, 3600000, 5600000][this.tier]
      : [4200000, 7200000, 11500000][this.tier];
    const minRatio = this.isSmallDevice ? Math.min(1.15, dpr) : Math.min(1.45, dpr);
    const maxCap =
      this.tier === 0
        ? Math.min(this.isSmallDevice ? 1.25 : 1.5, dpr)
        : this.tier === 1
          ? Math.min(1.75, dpr)
          : Math.min(2.0, dpr);
    return Math.max(minRatio, Math.min(Math.sqrt(limit / area), maxCap));
  }
  sample(ms: number, hidden: boolean) {
    if (hidden || ms > 800 || ms <= 0) {
      this.duration = this.frames = this.streak = 0;
      return false;
    }
    if (this.warmupMs > 0) {
      this.warmupMs -= ms;
      return false;
    }
    this.frames++;
    this.duration += ms;
    if (this.duration < 1000) return false;
    this.fps = Math.round((this.frames * 1000) / this.duration);
    this.frames = this.duration = 0;
    // Only step down on genuine GPU struggle (< 23 fps for 4s), so 30Hz/45Hz laptop battery-saver caps
    // never falsely degrade Retina crispness; step back up quickly once smooth (>= 29 fps for 3s).
    this.streak =
      this.fps < 23
        ? Math.min(0, this.streak) - 1
        : this.fps >= 29
          ? Math.max(0, this.streak) + 1
          : 0;
    if (this.streak <= -4 || this.streak >= 3) {
      this.tier = Math.max(0, Math.min(2, this.tier + Math.sign(this.streak)));
      this.streak = 0;
    }
    return true;
  }
}
