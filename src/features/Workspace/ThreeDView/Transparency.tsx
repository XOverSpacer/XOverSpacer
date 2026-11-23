import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";

import { TransparencyRenderer } from "./TransparencyRenderer";

export function Transparency() {
  const renderer = useMemo(() => new TransparencyRenderer(), []);
  useEffect(() => () => renderer.dispose(), [renderer]);
  useFrame(({ gl, scene, camera }) => renderer.render(gl, scene, camera), 1);
  return null;
}
