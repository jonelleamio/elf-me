// The only parts of three.js the party die uses. scripts/vendor-three.mjs bundles
// them into web/vendor/three.min.js so the app has no CDN or npm runtime dependency.
export {
    CanvasTexture, Color, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, PCFSoftShadowMap,
    PerspectiveCamera, PlaneGeometry, PointLight, Quaternion, SRGBColorSpace, Scene, ShadowMaterial, Vector3,
    WebGLRenderer, REVISION,
} from "three";
export {RoundedBoxGeometry} from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
