import * as THREE from 'three';

/**
 * Pure F1 Simulator: arcade item boxes, missiles, shields, and oil puddles are disabled.
 * Kept as a lightweight empty group for scene lifecycle compatibility.
 */
export class ItemSystem {
  public group: THREE.Group;

  constructor() {
    this.group = new THREE.Group();
  }

  public update(_deltaTime: number) {
    // No arcade track items in pure F1 simulation mode
  }

  public dispose() {
    // Nothing allocated
  }
}
