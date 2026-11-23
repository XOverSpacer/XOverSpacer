import {
  Color,
  FloatType,
  HalfFloatType,
  Material,
  NormalBlending,
  Vector2,
  type Camera,
  type Object3D,
  type Scene,
  type WebGLRenderer,
} from "three";
import { WboitPass, WboitUtils } from "three-wboit";

type Renderable = Object3D & { material: Material | Material[] };
function isRenderable(object: Object3D): object is Renderable {
  return "material" in object;
}
const patched = new WeakMap<Material, string>();

export function tryPatchShader(source: string, search: string, replacement: string) {
  if (!source.includes(search)) {
    throw new Error("WBOIT shader patch failed");
  }
  return source.replaceAll(search, replacement);
}

function patchMaterial(material: Material) {
  // check if we need to update the shader code for the material.
  // three-wboit doesn't do this by itself (and just keeps the same patched code)
  const variant = `${material.transparent}:${material.vertexColors}`;
  if (patched.has(material)) {
    if (patched.get(material) !== variant) {
      material.needsUpdate = true;
    }
  } else {
    // WBOIT setup
    const stage = { value: 0 };
    const compile = material.onBeforeCompile.bind(material);
    const key = material.customProgramCacheKey();
    Object.defineProperties(material, {
      wboitEnabled: { value: true },
      renderStage: {
        get: () => stage,
        set: (value: number) => {
          stage.value = value;
        },
      },
    });
    material.onBeforeCompile = (shader, gl) => {
      compile(shader, gl);
      // we need to ...encourage the the library to patch our material again
      // because it normally only patches a material's shader once
      const holder = new Material();
      WboitUtils.patch(holder);
      holder.onBeforeCompile(shader, gl);
      // ignore camera distance when calculating opacity
      shader.fragmentShader = tryPatchShader(
        shader.fragmentShader,
        "gl_FragColor.a * gl_FragCoord.z",
        "gl_FragColor.a",
      );
      shader.uniforms.renderStage = stage;
    };
    material.customProgramCacheKey = () => key + "__wboit";
    // draw back and front faces at the same time for better perf
    material.forceSinglePass = true;
    material.needsUpdate = true;
  }
  patched.set(material, variant);
}

export class TransparencyRenderer {
  private pass: WboitPass | null = null;

  render(gl: WebGLRenderer, scene: Scene, camera: Camera) {
    if (!this.pass) {
      const pass = new WboitPass(gl, scene, camera);
      const context = gl.getContext();
      if (!(context instanceof WebGL2RenderingContext)) {
        throw new Error("Multisample render targets require WebGL2");
      }
      const target = pass.baseTarget;

      // WBOIT bypasses MSAA so we add it back ourself.
      // pick a supported sample count (up to 4)
      const samples = (type: number) => {
        const format =
          type === FloatType
            ? context.RGBA32F
            : type === HalfFloatType
              ? context.RGBA16F
              : context.RGBA8;
        const supported: Int32Array = context.getInternalformatParameter(
          context.RENDERBUFFER,
          format,
          context.SAMPLES,
        );
        return Math.max(0, ...supported.filter((count) => count <= 4));
      };
      target.samples = samples(target.texture.type);

      const opaque = pass.opaquePass.material;
      // keep edge pixels partially transparent
      opaque.fragmentShader = tryPatchShader(
        opaque.fragmentShader,
        "gl_FragColor = vec4(color.rgb, 1.0);",
        "gl_FragColor = color;",
      );
      opaque.blending = NormalBlending;
      opaque.transparent = true;
      const material = pass.compositePass.material;
      // invert alpha to match library convention
      material.fragmentShader = tryPatchShader(
        material.fragmentShader,
        "gl_FragColor = color;",
        "gl_FragColor = vec4(color.rgb, 1.0 - color.a);",
      );
      material.blending = NormalBlending;
      material.depthTest = false;
      material.depthWrite = false;
      this.pass = pass;
    }

    const pass = this.pass;
    pass.scene = scene;
    pass.camera = camera;
    const depths = new Map<Material, [boolean, boolean]>();
    scene.traverseVisible((object) => {
      if (!isRenderable(object)) {
        return;
      }
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        if (material.transparent || patched.has(material)) {
          patchMaterial(material);
        }
        depths.set(material, [material.depthTest, material.depthWrite]);
      }
    });
    const target = gl.getRenderTarget();
    const size = target
      ? new Vector2(target.width, target.height)
      : gl.getDrawingBufferSize(new Vector2());
    pass.setSize(size.x, size.y);
    pass.clearColor = gl.getClearColor(new Color());
    pass.clearAlpha = gl.getClearAlpha();
    try {
      pass.render(gl, target);
    } finally {
      gl.setRenderTarget(target);
      // the library swaps these, swap them back.
      depths.forEach(([test, write], material) => {
        material.depthTest = test;
        material.depthWrite = write;
      });
    }
  }

  dispose() {
    this.pass?.dispose();
  }
}
