/* light.js  -  cheap "visible light" for Floor 2: soft beams through the dusty air and round glows around bulbs.
   Both are additive and write no depth, so they cost almost nothing on weak lab PCs. */
import * as THREE from 'three';

const beamVert = `
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
varying vec3 vW;
void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    vW = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * mv;
}`;
const beamFrag = `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uTime;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
varying vec3 vW;
void main() {
    float edge = pow(clamp(abs(dot(normalize(vN), normalize(vV))), 1e-4, 1.0), 1.6);   /* soft sides: brightest where we look through most air */
    float along = pow(clamp(vUv.y, 1e-4, 1.0), 1.5);   /* fades from the source; clamped: pow(0, x) gives NaN on some GPUs, and NaN blacks out the bloom */
    float motes = 0.85 + 0.15 * sin(vW.y * 7.0 + uTime * 0.7) * sin(vW.x * 9.0 - uTime * 0.5);   /* slow drifting dust */
    float a = clamp(uOpacity * edge * along * motes, 0.0, 1.0);
    gl_FragColor = vec4(uColor * a, a);
}`;

/* A cone of light from `from` towards `to`. radius = width at the far end. Returns the mesh;
   set mesh.material.uniforms.uOpacity.value to fade it, mesh.userData.tick(t) to animate the dust. */
export function beam(from, to, { radius = 0.8, top = 0.06, color = '#ffc98a', opacity = 0.12 } = {}) {
    const f = new THREE.Vector3(...from);
    const dir = new THREE.Vector3(...to).sub(f);
    const len = dir.length();
    const geo = new THREE.CylinderGeometry(top, radius, len, 40, 1, true);
    geo.translate(0, -len / 2, 0);                                  /* the narrow end sits at the origin */
    const material = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity }, uTime: { value: 0 } },
        vertexShader: beamVert,
        fragmentShader: beamFrag,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.copy(f);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize());
    mesh.renderOrder = 8;
    mesh.raycast = () => {};                                        /* never catches a click */
    mesh.onBeforeRender = () => { material.uniforms.uTime.value = performance.now() / 1000; };
    return mesh;
}

/* A round soft glow (a sprite) for a bulb or a lamp: size in metres. */
let glowTex = null;
export function glow(size = 0.4, color = '#ffc070', opacity = 1) {
    if (!glowTex) {
        const c = document.createElement('canvas');
        c.width = c.height = 128;
        const ctx = c.getContext('2d');
        const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.18, 'rgba(255,255,255,0.55)');
        g.addColorStop(0.5, 'rgba(255,255,255,0.12)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
        glowTex = new THREE.CanvasTexture(c);
        glowTex.colorSpace = THREE.SRGBColorSpace;
        glowTex.userData.shared = true;                             /* shared by every room: never disposed */
    }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.setScalar(size);
    s.renderOrder = 9;
    s.raycast = () => {};
    return s;
}
