// three.js for the tests: the real library, but with a renderer that draws nothing.
export * from '../vendor/three.module.js';
export class WebGLRenderer {
  constructor() { this.domElement = {}; this.shadowMap = {}; }
  setPixelRatio() {} setSize() {} render() {} setAnimationLoop() {}
}
