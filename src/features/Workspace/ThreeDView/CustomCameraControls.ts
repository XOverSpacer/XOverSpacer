import CameraControlsImpl from "camera-controls";
import { OrthographicCamera } from "three";

export class CustomCameraControls extends CameraControlsImpl {
  zoomAtCursor(delta: number, x: number, y: number) {
    if (this.camera instanceof OrthographicCamera) {
      this._zoomInternal(delta, x, y);
      this._isUserControllingZoom = true;
    } else {
      this._dollyInternal(delta, x, y);
      this._isUserControllingDolly = true;
    }
  }

  // Wraps moveTo, but disables user controlling truck afterwards to
  // improve transition animation time
  dollyMoveTo(x: number, y: number, z: number) {
    const originalOutput = this.moveTo(x, y, z, true);
    this._isUserControllingTruck = true;
    return originalOutput;
  }
}
