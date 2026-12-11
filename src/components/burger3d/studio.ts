/** The shared "photo studio": renderer settings, lights, ground and shadow. */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { softShadow } from "./textures";

export function setupRenderer(renderer: THREE.WebGLRenderer) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);
}

const envCache = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();

function environment(renderer: THREE.WebGLRenderer): THREE.Texture {
  let env = envCache.get(renderer);
  if (!env) {
    const pm = new THREE.PMREMGenerator(renderer);
    env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    envCache.set(renderer, env);
  }
  return env;
}

export interface Studio {
  scene: THREE.Scene;
  key: THREE.DirectionalLight;
  ground: THREE.Group;
}

/**
 * `cheap` (phones): no baked reflections (the PMREM bake is the single most
 * expensive step at start-up), so the lights carry a little more instead.
 */
export function createStudio(renderer: THREE.WebGLRenderer, shadowSize = 1024, cheap = false): Studio {
  const scene = new THREE.Scene();
  if (!cheap) {
    scene.environment = environment(renderer);
    scene.environmentIntensity = 0.55;
  }

  const hemi = new THREE.HemisphereLight(0xfff6e8, 0x8a5a3a, cheap ? 1.35 : 0.7);
  scene.add(hemi);
  if (cheap) {
    // Soft front light standing in for the reflections of the room.
    const front = new THREE.DirectionalLight(0xfff4e6, 0.9);
    front.position.set(-2, 6, 14);
    scene.add(front);
  }

  // Key light from the top-left, like the old 2D pack.
  const key = new THREE.DirectionalLight(0xfff0d8, 2.4);
  key.position.set(-7, 16, 9);
  key.castShadow = true;
  key.shadow.mapSize.set(shadowSize, shadowSize);
  key.shadow.camera.left = -12;
  key.shadow.camera.right = 12;
  key.shadow.camera.top = 20;
  key.shadow.camera.bottom = -6;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 50;
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 4;
  scene.add(key);
  scene.add(key.target);

  // Warm rim light from behind makes the edges glow.
  const rim = new THREE.DirectionalLight(0xffc98f, 1.5);
  rim.position.set(6, 7, -10);
  scene.add(rim);

  const fill = new THREE.DirectionalLight(0xffffff, 0.45);
  fill.position.set(8, 3, 8);
  scene.add(fill);

  const ground = new THREE.Group();
  const soft = new THREE.Mesh(
    new THREE.PlaneGeometry(17, 17),
    new THREE.MeshBasicMaterial({ map: softShadow(), transparent: true, depthWrite: false }),
  );
  soft.rotation.x = -Math.PI / 2;
  soft.position.y = 0.005;
  soft.renderOrder = -1;
  ground.add(soft);
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.18 }));
  catcher.rotation.x = -Math.PI / 2;
  catcher.receiveShadow = true;
  ground.add(catcher);
  scene.add(ground);

  return { scene, key, ground };
}
