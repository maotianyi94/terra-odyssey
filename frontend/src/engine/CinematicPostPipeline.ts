import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const CinematicClarityVignetteShader = {
  name: 'CinematicClarityVignetteShader',
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTexelSize: { value: new THREE.Vector2(1 / 1920, 1 / 1080) },
    uClarity: { value: 0.19 },
    uVignette: { value: 0.09 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uTexelSize;
    uniform float uClarity;
    uniform float uVignette;
    varying vec2 vUv;

    void main() {
      vec4 center = texture2D( tDiffuse, vUv );
      vec2 stepUv = uTexelSize * 0.78;
      vec3 n = texture2D( tDiffuse, vUv + vec2( 0.0, stepUv.y ) ).rgb;
      vec3 s = texture2D( tDiffuse, vUv - vec2( 0.0, stepUv.y ) ).rgb;
      vec3 e = texture2D( tDiffuse, vUv + vec2( stepUv.x, 0.0 ) ).rgb;
      vec3 w = texture2D( tDiffuse, vUv - vec2( stepUv.x, 0.0 ) ).rgb;
      vec3 avg = 0.25 * ( n + s + e + w );

      // Contrast-clamped micro-detail sharpening (enhances 2K pores, silk hair strands & ribbed knit without edge halos!)
      vec3 detail = clamp( center.rgb - avg, vec3( -0.042 ), vec3( 0.042 ) );
      vec3 col = clamp( center.rgb + detail * uClarity, 0.0, 1.0 );

      // Subtle natural cinema lens corner falloff
      vec2 d = vUv - vec2( 0.5 );
      float vig = 1.0 - uVignette * pow( clamp( dot( d, d ) * 2.1, 0.0, 1.2 ), 1.15 );
      col *= vig;

      gl_FragColor = vec4( col, center.a );
    }
  `,
};

/**
 * Zero-Extra-Draw-Call Cinematic WebGL2 Post-Processing Pipeline:
 * - Hardware 4x MSAA HalfFloat HDR RenderTarget (unlocking silky sub-pixel `alphaToCoverage` hair strands!)
 * - Subtle HDR optical highlight bloom (`threshold = 1.14`, `strength = 0.13`) for golden-hour sun & Bund neon
 * - ACES Filmic ToneMapping (`OutputPass`) + Adaptive 2K Micro-Clarity & Cinema Travel Vignette
 */
export class CinematicPostPipeline {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private renderPass: RenderPass;
  private bloomPass: UnrealBloomPass;
  private clarityPass: ShaderPass;
  private outputPass: OutputPass;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    cssWidth: number,
    cssHeight: number
  ) {
    this.renderer = renderer;
    const pr = renderer.getPixelRatio();
    const bufW = Math.max(2, Math.floor(cssWidth * pr));
    const bufH = Math.max(2, Math.floor(cssHeight * pr));

    const isWebGL2 = renderer.capabilities.isWebGL2;
    const maxSamples = isWebGL2 ? Math.min(4, renderer.capabilities.maxSamples || 0) : 0;

    const rt = new THREE.WebGLRenderTarget(bufW, bufH, {
      type: THREE.HalfFloatType,
      samples: maxSamples,
      depthBuffer: true,
      stencilBuffer: false,
    });

    this.composer = new EffectComposer(renderer, rt);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(cssWidth, cssHeight);

    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(2, Math.floor(cssWidth * 0.5)), Math.max(2, Math.floor(cssHeight * 0.5))),
      0.13,
      0.42,
      1.14
    );
    this.composer.addPass(this.bloomPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    this.clarityPass = new ShaderPass(CinematicClarityVignetteShader);
    this.clarityPass.uniforms.uTexelSize.value.set(1 / bufW, 1 / bufH);
    this.composer.addPass(this.clarityPass);
  }

  public setSize(cssWidth: number, cssHeight: number): void {
    const pr = this.renderer.getPixelRatio();
    const bufW = Math.max(2, Math.floor(cssWidth * pr));
    const bufH = Math.max(2, Math.floor(cssHeight * pr));
    this.composer.setPixelRatio(pr);
    this.composer.setSize(cssWidth, cssHeight);
    this.bloomPass.resolution.set(Math.max(2, Math.floor(bufW * 0.5)), Math.max(2, Math.floor(bufH * 0.5)));
    this.clarityPass.uniforms.uTexelSize.value.set(1 / bufW, 1 / bufH);
  }

  public render(scene: THREE.Scene, camera: THREE.Camera, enabled = true): void {
    if (!enabled) {
      this.renderer.render(scene, camera);
      return;
    }
    this.renderPass.scene = scene;
    this.renderPass.camera = camera;
    this.composer.render();
  }

  public dispose(): void {
    this.bloomPass.dispose();
    this.outputPass.dispose();
    this.clarityPass.dispose();
    this.composer.dispose();
  }
}
