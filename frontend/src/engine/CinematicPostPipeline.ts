import * as THREE from 'three';

/**
 * Clean Native 2x Retina + Hardware WebGL2 Multisample Rendering Pipeline:
 * - Renders directly through WebGL2's hardware-antialiased canvas backbuffer at full 2.0x Retina pixelRatio
 *   (from `RenderBudget`), avoiding `OutputPass` double-ACES-tonemapping sky desaturation (which turned
 *   rosy sunset skies gray) and avoiding unsharp-mask dither dots on hair/foliage edges.
 */
export class CinematicPostPipeline {
  private renderer: THREE.WebGLRenderer;

  constructor(
    renderer: THREE.WebGLRenderer,
    _scene: THREE.Scene,
    _camera: THREE.Camera,
    _cssWidth: number,
    _cssHeight: number
  ) {
    this.renderer = renderer;
  }

  public setSize(_cssWidth: number, _cssHeight: number): void {
    // Native WebGL2 MSAA backbuffer resizes directly with `renderer.setSize`
  }

  public render(scene: THREE.Scene, camera: THREE.Camera, _enabled = true): void {
    this.renderer.render(scene, camera);
  }

  public dispose(): void {
    // Nothing extra to dispose
  }
}
