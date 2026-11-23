/* This file is a modified version of
https://github.com/pmndrs/drei/blob/bf6f4addf47467d3885de272d94ca5127f6ef68f/src/web/Select.tsx

It has been modified to fix 2 main issues:
1. Selection could occur outside of the 3D view
2. The internal selection state could not be modified when the visible slices
   changed.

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

import { type ThreeElements, type ThreeEvent, useThree } from "@react-three/fiber";
import * as React from "react";
import * as THREE from "three";
import { SelectionBox } from "three-stdlib";
import { shallow } from "zustand/shallow";

import type { SelectionGesture } from "@/stores/projectHistoryStore";

/**
 * A custom implementation of the Sutherland-Hodgman algorithm because the
 * THREE.js intersectsBox function takes performance shortcuts which mean
 * that at some angles marquee select may include slices that
 * shouldn't be selected.
 * Used https://en.wikipedia.org/wiki/Sutherland%E2%80%93Hodgman_algorithm
 * Returns an empty array if the polygon is outside
 */
function clipPolygon(poly: THREE.Vector3[], planes: THREE.Plane[]): THREE.Vector3[] {
  for (const plane of planes) {
    poly = poly.flatMap((vecA, i) => {
      const vecB = poly[(i + 1) % poly.length];
      const distA = plane.distanceToPoint(vecA);
      const distB = plane.distanceToPoint(vecB);
      const kept = [];
      if (distA >= 0) {
        kept.push(vecA);
      }
      if (distA >= 0 !== distB >= 0) {
        kept.push(vecA.clone().lerp(vecB, distA / (distA - distB)));
      }
      return kept;
    });
  }
  return poly;
}

// how far the pointer can travel between press and release and still count as a click
const CLICK_MAX_DRAG_PX = 3;
const BOX_SIDE_MIN_PX = 2;

export type SelectProps = Omit<ThreeElements["group"], "ref"> & {
  /** Allow multi select, default: false */
  multiple?: boolean;
  /** Allow box select, default: false */
  box?: boolean;
  /** Custom CSS border for the selection box */
  border?: string;
  /** Curom CSS background for the selection box */
  backgroundColor?: string;
  /** Callback for selection changes */
  onChange?: (selected: THREE.Object3D[]) => void;
  /** Callback for selection changes once the pointer is up */
  onChangePointerUp?: (selected: THREE.Object3D[]) => void;
  /** Controlled selection membership, including changes made by undo/redo. */
  isSelected: (object: THREE.Object3D) => boolean;
  beginGesture: (cancel: () => void) => SelectionGesture;
  /** Optional filter for filtering the selection */
  filter?: (selected: THREE.Object3D[]) => THREE.Object3D[];
  /** Custom optional property to allow multiple elements be selected as one */
  selectionKey?: (object: THREE.Object3D) => unknown;
};

export function Select({
  box,
  multiple,
  children,
  onChange,
  onChangePointerUp,
  isSelected,
  beginGesture,
  border = "1px solid var(--mantine-primary-color-7)",
  backgroundColor = "color-mix(in srgb, var(--mantine-primary-color-7) 10%, transparent)",
  filter: customFilter = (item) => item,
  selectionKey = (object: THREE.Object3D) => object,
  ...props
}: SelectProps) {
  const { setEvents, camera, gl, controls: defaultControls, get, scene } = useThree();
  const controls =
    defaultControls && "enabled" in defaultControls && typeof defaultControls.enabled === "boolean"
      ? defaultControls
      : null;
  const [hovered, hover] = React.useState(false);
  const clickStart = React.useRef<{ object?: THREE.Object3D; x: number; y: number } | null>(null);
  React.useEffect(() => {
    function pointerDown(event: PointerEvent) {
      // track mouse down anywhere so we can detect drags
      if (event.button === 0 && event.target === gl.domElement) {
        clickStart.current = { x: event.clientX, y: event.clientY };
      } else {
        clickStart.current = null;
      }
    }

    function pointerMove(event: PointerEvent) {
      // ignore click if pointer moved too much (drag)
      const start = clickStart.current;
      if (
        start &&
        Math.hypot(event.clientX - start.x, event.clientY - start.y) > CLICK_MAX_DRAG_PX
      ) {
        clickStart.current = null;
      }
    }

    function pointerCancel() {
      clickStart.current = null;
    }
    document.addEventListener("pointerdown", pointerDown, true);
    document.addEventListener("pointermove", pointerMove, true);
    document.addEventListener("pointercancel", pointerCancel);
    return () => {
      document.removeEventListener("pointerdown", pointerDown, true);
      document.removeEventListener("pointermove", pointerMove, true);
      document.removeEventListener("pointercancel", pointerCancel);
    };
  }, [gl]);
  const ref = React.useRef<THREE.Group>(null);
  const getSelection = React.useCallback(() => {
    const selected: THREE.Object3D[] = [];
    ref.current?.traverse((object) => {
      if (isSelected(object)) selected.push(object);
    });
    return selected;
  }, [isSelected]);
  const onClick = React.useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      const start = clickStart.current;
      clickStart.current = null;
      if (start?.object !== e.object || e.delta > CLICK_MAX_DRAG_PX) {
        return;
      }
      const active = getSelection();
      const object = customFilter([e.object])[0];
      const key = object && selectionKey(object);
      const next = !object
        ? []
        : multiple && e.shiftKey
          ? active.some((item) => selectionKey(item) === key)
            ? active.filter((item) => selectionKey(item) !== key)
            : [object, ...active]
          : // only toggle off when the clicked object is the sole selection
            active.length > 0 && active.every((item) => selectionKey(item) === key)
            ? []
            : [object];
      onChangePointerUp?.(next);
    },
    [getSelection, customFilter, multiple, onChangePointerUp, selectionKey],
  );
  const onPointerMissed = React.useCallback(
    (e: MouseEvent) => {
      if (e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
      if (clickStart.current && !hovered) onChangePointerUp?.([]);
    },
    [hovered, onChangePointerUp],
  );
  const filterSelection = React.useEffectEvent(customFilter);
  const readSelection = React.useEffectEvent(getSelection);
  const previewSelection = React.useEffectEvent((selected: THREE.Object3D[]) =>
    onChange?.(selected),
  );
  const startGesture = React.useEffectEvent(beginGesture);

  React.useEffect(() => {
    const root = ref.current;
    if (!box || !multiple || !root) {
      return undefined;
    }

    const selBox = new SelectionBox(camera, scene);
    selBox.searchChildInFrustum = (frustum) => {
      root.traverse((child) => {
        // Only consider slice planes, not the borders
        if (!(child instanceof THREE.Mesh) || !(child.geometry instanceof THREE.PlaneGeometry)) {
          return;
        }

        const pos = child.geometry.attributes.position;
        // From the order of the vertices internally within PlaneGeometry
        const quad = [0, 1, 3, 2].map((i) =>
          new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(child.matrixWorld),
        );

        const planes = frustum.planes.filter((plane) => Number.isFinite(plane.constant));
        if (clipPolygon(quad, planes).length > 0) {
          selBox.collection.push(child);
        }
      });
    };

    const element = document.createElement("div");
    element.style.pointerEvents = "none";
    element.style.border = border;
    element.style.backgroundColor = backgroundColor;
    element.style.position = "fixed";

    const startPoint = new THREE.Vector2();
    const pointTopLeft = new THREE.Vector2();
    const pointBottomRight = new THREE.Vector2();

    const oldRaycasterEnabled = get().events.enabled;
    const oldControlsEnabled = controls?.enabled;

    let isDown = false;
    let transaction: SelectionGesture | undefined;
    let initialSelection: THREE.Object3D[] = [];

    function prepareRay(event: PointerEvent, vec: THREE.Vector3) {
      const rect = gl.domElement.getBoundingClientRect();
      vec.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
    }

    function onSelectStart(event: PointerEvent) {
      transaction = startGesture(() => {
        clickStart.current = null;
        onSelectOver();
      });
      initialSelection = readSelection();
      previous = [];
      if (controls) {
        controls.enabled = false;
      }
      setEvents({ enabled: false });
      isDown = true;
      gl.domElement.parentElement?.appendChild(element);
      element.style.left = `${event.clientX}px`;
      element.style.top = `${event.clientY}px`;
      element.style.width = "0px";
      element.style.height = "0px";
      startPoint.x = event.clientX;
      startPoint.y = event.clientY;
    }

    function onSelectMove(event: PointerEvent) {
      pointBottomRight.x = Math.max(startPoint.x, event.clientX);
      pointBottomRight.y = Math.max(startPoint.y, event.clientY);
      pointTopLeft.x = Math.min(startPoint.x, event.clientX);
      pointTopLeft.y = Math.min(startPoint.y, event.clientY);
      element.style.left = `${pointTopLeft.x}px`;
      element.style.top = `${pointTopLeft.y}px`;
      element.style.width = `${pointBottomRight.x - pointTopLeft.x}px`;
      element.style.height = `${pointBottomRight.y - pointTopLeft.y}px`;
    }

    function onSelectOver() {
      if (isDown) {
        if (controls) {
          controls.enabled = oldControlsEnabled;
        }
        setEvents({ enabled: oldRaycasterEnabled });
        isDown = false;
        element.parentElement?.removeChild(element);
      }
    }

    function pointerDown(event: PointerEvent) {
      if (event.button === 0 && event.shiftKey && event.target === gl.domElement) {
        onSelectStart(event);
        prepareRay(event, selBox.startPoint);
      }
    }

    let previous: THREE.Mesh[] = [];
    function pointerMove(event: PointerEvent) {
      if (isDown) {
        onSelectMove(event);
        prepareRay(event, selBox.endPoint);
        // the intersection check misbehaves if either side has length 0
        const hasArea =
          pointBottomRight.x - pointTopLeft.x >= BOX_SIDE_MIN_PX &&
          pointBottomRight.y - pointTopLeft.y >= BOX_SIDE_MIN_PX;
        const allSelected = (hasArea ? selBox.select() : [])
          .toSorted((a, b) => (a.uuid < b.uuid ? -1 : a.uuid > b.uuid ? 1 : 0))
          .filter((o) => o.isMesh && root?.getObjectById(o.id) === o);
        if (!shallow(allSelected, previous)) {
          previous = allSelected;
          previewSelection(filterSelection([...new Set([...initialSelection, ...allSelected])]));
        }
      }
    }

    function pointerUp() {
      if (isDown) {
        onSelectOver();
        transaction?.commit();
        transaction = undefined;
      }
    }

    function pointerCancel() {
      transaction?.cancel();
      transaction = undefined;
    }

    document.addEventListener("pointerdown", pointerDown, { passive: true });
    document.addEventListener("pointermove", pointerMove, { passive: true, capture: true });
    document.addEventListener("pointerup", pointerUp, { passive: true });
    document.addEventListener("pointercancel", pointerCancel);

    return () => {
      pointerCancel();
      onSelectOver();
      document.removeEventListener("pointerdown", pointerDown);
      document.removeEventListener("pointermove", pointerMove, true);
      document.removeEventListener("pointerup", pointerUp);
      document.removeEventListener("pointercancel", pointerCancel);
    };
  }, [camera, controls, gl, scene, box, multiple, border, backgroundColor, get, setEvents]);

  return (
    <group
      ref={ref}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.button === 0) {
          clickStart.current = { object: e.object, x: e.clientX, y: e.clientY };
        } else {
          clickStart.current = null;
        }
      }}
      onClick={onClick}
      onPointerOver={() => hover(true)}
      onPointerOut={() => hover(false)}
      onPointerMissed={onPointerMissed}
      {...props}
    >
      {children}
    </group>
  );
}
