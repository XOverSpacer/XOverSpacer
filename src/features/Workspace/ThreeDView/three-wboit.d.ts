declare module "three-wboit" {
  import type {
    Camera,
    ColorRepresentation,
    Material,
    Scene,
    WebGLRenderer,
    WebGLRenderTarget,
  } from "three";
  import type { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

  export class WboitPass {
    constructor(
      renderer: WebGLRenderer,
      scene: Scene,
      camera: Camera,
      clearColor?: ColorRepresentation,
      clearAlpha?: number,
    );
    scene: Scene;
    camera: Camera;
    clearColor: ColorRepresentation;
    clearAlpha: number;
    baseTarget: WebGLRenderTarget;
    opaquePass: ShaderPass;
    compositePass: ShaderPass;
    setSize(width: number, height: number): void;
    render(renderer: WebGLRenderer, target?: WebGLRenderTarget | null): void;
    dispose(): void;
  }
  export const WboitUtils: { patch(material: Material | Material[]): void };
}
