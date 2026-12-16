// The only parts of three.js the party uses (the 3D die and the pushing elf).
// scripts/vendor-three.mjs bundles them into web/vendor/three.min.js so the app has
// no CDN or npm runtime dependency.
export {
    AnimationMixer, CanvasTexture, Color, DirectionalLight, HemisphereLight, LoopOnce, LoopRepeat, Mesh,
    MeshStandardMaterial, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, PointLight, Quaternion,
    SRGBColorSpace, Scene, ShadowMaterial, Vector3, WebGLRenderer, REVISION,
} from "three";
export {RoundedBoxGeometry} from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
export {GLTFLoader} from "three/examples/jsm/loaders/GLTFLoader.js";
