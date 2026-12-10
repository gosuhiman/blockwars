// Silnik: scena, kamera, obraz i swiatlo. Tu nie ma zadnych zasad gry.
import * as THREE from 'three';

export const scene = new THREE.Scene();

export const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 500);

export const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- Swiatlo ----------
scene.add(new THREE.HemisphereLight(0xffffff, 0x557755, 1.2));
export const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(10, 20, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -30;
sun.shadow.camera.right = 30;
sun.shadow.camera.top = 30;
sun.shadow.camera.bottom = -30;
scene.add(sun);
scene.add(sun.target);

// Slonce i kamera ida za podanym miejscem (za bohaterem)
export function followWithCamera(position) {
  // Slonce idzie za bohaterem, zeby cien byl wszedzie
  sun.position.set(position.x + 10, 20, position.z + 8);
  sun.target.position.set(position.x, 0, position.z);
  camera.position.set(position.x, position.y + 8, position.z + 12);
  camera.lookAt(position.x, position.y + 1, position.z);
}
