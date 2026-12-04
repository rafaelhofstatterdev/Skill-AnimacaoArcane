import * as THREE from "three";
import { CameraSpec } from "../core/types";
import { smoothNoise1D } from "./timeline";

export class ArcaneCameraRig {
  public readonly camera: THREE.PerspectiveCamera;

  constructor(aspect = 1280 / 720) {
    this.camera = new THREE.PerspectiveCamera(35, aspect, 0.1, 220);
  }

  public static focalToVerticalFov(focalLengthMm: number): number {
    // Altura efetiva de sensor 24mm (full-frame 35mm) para FOV vertical cinematográfico
    const fovRad = 2 * Math.atan(24 / (2 * focalLengthMm));
    return THREE.MathUtils.radToDeg(fovRad);
  }

  public update(
    spec: CameraSpec,
    localTimeSec: number,
    seedOffset: number,
    trauma = 0,
    extraOffset: [number, number, number] = [0, 0, 0],
    extraLookAtOffset: [number, number, number] = [0, 0, 0]
  ): void {
    this.camera.fov = ArcaneCameraRig.focalToVerticalFov(spec.focalLengthMm);
    this.camera.updateProjectionMatrix();

    const basePos = new THREE.Vector3(...spec.basePos);
    const target = new THREE.Vector3(...spec.lookAt).add(new THREE.Vector3(...extraLookAtOffset));
    const forward = new THREE.Vector3().subVectors(target, basePos).normalize();

    // Push-in / recuo contínuo em 1s
    basePos.addScaledVector(forward, spec.pushInRate * localTimeSec);

    if (spec.craneUpRate) {
      basePos.y += spec.craneUpRate * localTimeSec;
      target.y += spec.craneUpRate * 0.35 * localTimeSec;
    }

    // Deriva de handheld orgânico bifrequência (respiração 0.23-0.47 Hz + micro-tremor 3.2-3.7 Hz)
    const amp = spec.handheldAmp;
    const t = localTimeSec + seedOffset * 13.7;
    const breathYaw = 0.0055 * amp * Math.sin(2 * Math.PI * 0.31 * t + 1.1);
    const breathPitch = 0.0045 * amp * Math.sin(2 * Math.PI * 0.47 * t + 2.4);
    const breathRoll = 0.003 * amp * Math.sin(2 * Math.PI * 0.23 * t + 0.7);

    const microYaw = 0.0012 * amp * smoothNoise1D(3.2 * t + 11.7);
    const microPitch = 0.0012 * amp * smoothNoise1D(3.7 * t + 29.3);
    const driftX = 0.024 * amp * smoothNoise1D(0.41 * t + 5.1);
    const driftY = 0.018 * amp * smoothNoise1D(0.53 * t + 17.9);

    // Trauma shake (impacto / explosão)
    const shake = trauma * trauma;
    const shakeX = 0.14 * shake * smoothNoise1D(21.0 * t + 3.1);
    const shakeY = 0.12 * shake * smoothNoise1D(23.5 * t + 7.9);
    const shakeRoll = THREE.MathUtils.degToRad(4.8) * shake * smoothNoise1D(19.0 * t + 15.2);

    this.camera.position.set(
      basePos.x + driftX + shakeX + extraOffset[0],
      basePos.y + driftY + shakeY + extraOffset[1],
      basePos.z + extraOffset[2]
    );

    // Aplicar yaw/pitch sutil sobre o alvo
    const dist = this.camera.position.distanceTo(target);
    const adjustedTarget = target.clone();
    adjustedTarget.x += Math.tan(breathYaw + microYaw) * dist;
    adjustedTarget.y += Math.tan(breathPitch + microPitch) * dist;

    this.camera.lookAt(adjustedTarget);

    // Dutch angle + roll orgânico + shake roll
    const dutchRad = THREE.MathUtils.degToRad(spec.dutchDeg);
    this.camera.rotateZ(dutchRad + breathRoll + shakeRoll);
  }
}
