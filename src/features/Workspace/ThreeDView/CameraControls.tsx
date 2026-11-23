/* This file is a modified version of
https://github.com/pmndrs/drei/blob/4ae523a507ca57d7f419e6cdbccb2e39efa22820/src/core/CameraControls.tsx

It has been vendored to enforce that it depends on the
correct version of camera-controls.

I have changed the code style so that it lints for this project.


This is the license of the original file:
--------------------------------------------------------------------------------
MIT License

Copyright (c) 2020 react-spring

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
--------------------------------------------------------------------------------
*/

import type { ThreeElement } from "@react-three/fiber";
import { extend, useFrame, useThree } from "@react-three/fiber";
import CameraControlsImpl from "camera-controls";
import {
  forwardRef,
  useMemo,
  useEffect,
  type ForwardRefExoticComponent,
  type PropsWithoutRef,
  type RefAttributes,
} from "react";
// /* eslint react-hooks/exhaustive-deps: 1 */
import type { EventDispatcher, OrthographicCamera, PerspectiveCamera } from "three";
import {
  Box3,
  MathUtils,
  Matrix4,
  Quaternion,
  Raycaster,
  Sphere,
  Spherical,
  Vector2,
  Vector3,
  Vector4,
} from "three";

// Types inlined from ../helpers/ts-utils
type ForwardRefComponent<P, T> = ForwardRefExoticComponent<PropsWithoutRef<P> & RefAttributes<T>>;
type NonFunctionKeys<T> = {
  [K in keyof T]-?: T[K] extends (...args: never[]) => unknown ? never : K;
}[keyof T];
type Overwrite<T, O> = Omit<T, NonFunctionKeys<O>> & O;
// Back to CameraControls.tsx

export type CameraControlsProps = Omit<
  Overwrite<
    ThreeElement<typeof CameraControlsImpl>,
    {
      impl?: typeof CameraControlsImpl;
      camera?: PerspectiveCamera | OrthographicCamera;
      domElement?: HTMLElement;
      makeDefault?: boolean;

      onControlStart?: (e?: { type: "controlstart" }) => void;
      onControl?: (e?: { type: "control" }) => void;
      onControlEnd?: (e?: { type: "controlend" }) => void;
      onTransitionStart?: (e?: { type: "transitionstart" }) => void;
      onUpdate?: (e?: { type: "update" }) => void;
      onWake?: (e?: { type: "wake" }) => void;
      onRest?: (e?: { type: "rest" }) => void;
      onSleep?: (e?: { type: "sleep" }) => void;

      /** @deprecated for OrbitControls compatibility: use `onControlStart` instead */
      onStart?: (e?: { type: "controlstart" }) => void;
      /** @deprecated for OrbitControls compatibility: use `onControlEnd` instead */
      onEnd?: (e?: { type: "controlend" }) => void;
      /** @deprecated for OrbitControls compatibility */
      onChange?: (e?: { type: string }) => void;

      events?: boolean; // Wether to enable events during controls interaction
      regress?: boolean;
    }
  >,
  "ref" | "args" | keyof EventDispatcher
>;

export const CameraControls: ForwardRefComponent<CameraControlsProps, CameraControlsImpl> =
  /* @__PURE__ */ forwardRef<CameraControlsImpl, CameraControlsProps>((props, ref) => {
    const {
      impl: SubclassImpl,
      camera,
      domElement,
      makeDefault,
      onControlStart,
      onControl,
      onControlEnd,
      onTransitionStart,
      onUpdate,
      onWake,
      onRest,
      onSleep,
      onStart,
      onEnd,
      onChange,
      regress,
      ...restProps
    } = props;

    const Impl = SubclassImpl ?? CameraControlsImpl;

    // useMemo is used here instead of useEffect, otherwise the useMemo below runs first and throws
    useMemo(() => {
      // to allow for tree shaking, we only import the subset of THREE that is used by camera-controls
      // see https://github.com/yomotsu/camera-controls#important
      const subsetOfTHREE = {
        Box3,
        MathUtils: {
          clamp: MathUtils.clamp,
        },
        Matrix4,
        Quaternion,
        Raycaster,
        Sphere,
        Spherical,
        Vector2,
        Vector3,
        Vector4,
      };

      Impl.install({ THREE: subsetOfTHREE });
      extend({ CameraControlsImpl: Impl });
    }, [Impl]);

    const defaultCamera = useThree((state) => state.camera);
    const gl = useThree((state) => state.gl);
    const invalidate = useThree((state) => state.invalidate);
    const events = useThree((state) => state.events);
    const setEvents = useThree((state) => state.setEvents);
    const set = useThree((state) => state.set);
    const get = useThree((state) => state.get);
    const performance = useThree((state) => state.performance);

    const explCamera = camera ?? defaultCamera;
    const connected: unknown = events.connected;
    const explDomElement =
      domElement ?? (connected instanceof HTMLElement ? connected : gl.domElement);

    const controls = useMemo(() => new Impl(explCamera), [Impl, explCamera]);

    useFrame((_, delta) => {
      controls.update(Math.min(delta, 1 / 30));
    }, -1);

    useEffect(() => {
      controls.connect(explDomElement);
      return () => controls.disconnect();
    }, [explDomElement, controls]);

    useEffect(() => {
      function invalidateAndRegress() {
        invalidate();
        if (regress) performance.regress();
      }

      const handleControlStart = (e: { type: "controlstart" }) => {
        invalidateAndRegress();
        onControlStart?.(e);
        onStart?.(e); // backwards compatibility
      };

      const handleControl = (e: { type: "control" }) => {
        invalidateAndRegress();
        onControl?.(e);
        onChange?.(e); // backwards compatibility
      };

      const handleControlEnd = (e: { type: "controlend" }) => {
        onControlEnd?.(e);
        onEnd?.(e); // backwards compatibility
      };

      const handleTransitionStart = (e: { type: "transitionstart" }) => {
        invalidateAndRegress();
        onTransitionStart?.(e);
        onChange?.(e); // backwards compatibility
      };

      const handleUpdate = (e: { type: "update" }) => {
        invalidateAndRegress();
        onUpdate?.(e);
        onChange?.(e); // backwards compatibility
      };

      const handleWake = (e: { type: "wake" }) => {
        invalidateAndRegress();
        onWake?.(e);
        onChange?.(e); // backwards compatibility
      };

      const handleRest = (e: { type: "rest" }) => {
        onRest?.(e);
      };

      const handleSleep = (e: { type: "sleep" }) => {
        onSleep?.(e);
      };

      controls.addEventListener("controlstart", handleControlStart);
      controls.addEventListener("control", handleControl);
      controls.addEventListener("controlend", handleControlEnd);
      controls.addEventListener("transitionstart", handleTransitionStart);
      controls.addEventListener("update", handleUpdate);
      controls.addEventListener("wake", handleWake);
      controls.addEventListener("rest", handleRest);
      controls.addEventListener("sleep", handleSleep);

      return () => {
        controls.removeEventListener("controlstart", handleControlStart);
        controls.removeEventListener("control", handleControl);
        controls.removeEventListener("controlend", handleControlEnd);
        controls.removeEventListener("transitionstart", handleTransitionStart);
        controls.removeEventListener("update", handleUpdate);
        controls.removeEventListener("wake", handleWake);
        controls.removeEventListener("rest", handleRest);
        controls.removeEventListener("sleep", handleSleep);
      };
    }, [
      controls,

      invalidate,
      setEvents,
      regress,

      performance,

      onControlStart,
      onControl,
      onControlEnd,
      onTransitionStart,
      onUpdate,
      onWake,
      onRest,
      onSleep,

      onChange,
      onStart,
      onEnd,
    ]);

    useEffect(() => {
      if (makeDefault) {
        const old = get().controls;
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion
        set({ controls: controls as unknown as EventDispatcher });
        return () => set({ controls: old });
      }
      return undefined;
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [makeDefault, controls]);

    return <primitive ref={ref} object={controls} {...restProps} />;
  });

export type CameraControls = CameraControlsImpl;

// class reference (useful to access static-props like ACTION)
export { CameraControlsImpl };
