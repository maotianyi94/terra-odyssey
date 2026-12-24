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
  private warmupMs = 2400;
  private readonly isSmallDevice: boolean;
  constructor(width: number, device: Device) {
    this.isSmallDevice =
      width < 820 || (device.deviceMemory ?? 8) <= 3 || (device.hardwareConcurrency ?? 8) <= 3;
    this.tier = slowLink(device) ? 0 : this.isSmallDevice ? 1 : 2;
  }
  ratio(width: number, height: number, dpr: number) {
    const area = Math.max(1, width * height);
    // Balanced pixel budgets: sharp on Retina without burning 8-12M MSAA fragments/frame.
    const limit = this.isSmallDevice
      ? [1_050_000, 1_950_000, 3_100_000][this.tier]
      : [1_950_000, 3_600_000, 5_800_000][this.tier];
    const minRatio = this.isSmallDevice ? Math.min(1.0, dpr) : Math.min(1.05, dpr);
    const maxCap =
      this.tier === 0
        ? Math.min(1.2, dpr)
        : this.tier === 1
          ? Math.min(1.45, dpr)
          : Math.min(1.75, dpr);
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
    // Step down promptly when FPS dips below 34 for 2s; step back up cleanly at >= 50 fps for 4s.
    this.streak =
      this.fps < 34
        ? Math.min(0, this.streak) - 1
        : this.fps >= 50
          ? Math.max(0, this.streak) + 1
          : 0;
    if (this.streak <= -2 || this.streak >= 4) {
      this.tier = Math.max(0, Math.min(2, this.tier + Math.sign(this.streak)));
      this.streak = 0;
    }
    return true;
  }
}
