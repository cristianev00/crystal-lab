/* felixModel.ts  -  a copy of Floor 4's kit/felixModel.ts for Floor 5 (Floor 4 files are never edited). Changed: the
   model comes from ./art.ts (which inlines only art/felix.glb, not all of Floor 4's art and films) and the shader
   cache key says f5. What follows is Floor 4's text.

   Felix's real body: the rigged model (art/felix.glb: the 1936 boy in his wool coat, red-cream scarf
   and flat cap; 38k triangles, 52 joints (a humanoid rig with fingers: Hips, Spine, Spine1, Spine2, Neck, Head,
   LeftShoulder, LeftArm, LeftForeArm, LeftHand, LeftUpLeg, LeftLeg, LeftFoot, ...), no clips, 1.40 m, feet at y = 0,
   facing +z), cloned per room with SkeletonUtils and moved in code. The pose below speaks of the body's parts by
   their own names (Chest, UpperArm.L, ...); JOINT says which of the rig's joints each one is (the fingers and toes
   are not moved: they keep the model's own relaxed hand). kit/felix.ts owns what he does
   (visits, the look-away rule, walking, the ticket); this file only turns its pose numbers into bones and paint.

   The pose (every render, only while he is shown; it costs nothing when he is not):
   - the A-pose of the model is first turned into a plain standing pose (arms down at his sides, elbows a little bent,
     legs together), and every movement below is a turn about the body's own axes from there;
   - idle: a slow breath in the chest and shoulders, a sway of the hips you almost do not see, the head drifting;
   - stare (the scares' cuts, pop()): no breath at all, the head dropped and tilted to one side, the shoulders down:
     a body that is not alive standing still;
   - gaze: the head (and a little the neck and chest) turns towards a point, slowly in idle (you look away and back
     and his head has followed you), at once in stare;
   - walk: legs from the hip with the knee folding in the swing and the foot kept flat, the pelvis turning and rocking,
     the chest against it, the arms swinging against the legs, a slight lean; driven by the phase felix.ts keeps from
     the distance walked, so the feet do not slide;
   - the ticket: the left arm raises it in front of his chest, or carries it at his side while he walks; the card
     itself follows the left hand.
   The paint: his own textures, desaturated and cooled, lit in the shader by one soft light from above (the tubes)
   and a faint cold rim (the dark around him), fading out towards his feet; drawn twice (depth first, then colour on
   that depth) so where he is see-through he stays one even figure. pale(k) washes him towards grey-white for where
   the room is too dark for him to read. */
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { model } from './art.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

/* what felix.ts drives; every number is a target the body eases to, except the gait */
export interface PoseState {
    /* the walk: phase (radians, a full turn every two steps) and how much of it (0 standing … 1 walking) */
    phase: number;
    amp: number;
    /* the ticket: raised in front of him (0 … 1), carried at his side while walking (0 … 1) */
    raise: number;
    carry: number;
    /* the scares' stillness: 0 alive … 1 stare */
    stare: number;
    /* where his head looks (world), and how fast it gets there (1/s); null: ahead */
    gaze: { x: number; y: number; z: number } | null;
    gazeRate: number;
}

export interface ModelBody {
    root: Three;
    /* 0 … 1: how much of him there is (the fade) */
    opacity(v: number): void;
    pale(k: number): void;
    /* move the bones: called by felix.ts once a render while he is shown */
    pose(p: PoseState, dt: number, t: number): void;
    /* where his left hand is, in the figure's own space (the ticket goes there) */
    hand(out: Three): Three;
    /* the side his head tilts to in the next stare (a new one each cut) */
    reroll(): void;
}

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const q = new THREE.Quaternion();
const qa = new THREE.Quaternion();
const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();

/* the body's parts (the names the pose uses) -> the rig's joints (art/felix.glb) */
export const JOINT: Record<string, string> = {
    Hips: 'Hips',
    Spine: 'Spine',
    Chest: 'Spine2',
    Neck: 'Neck',
    Head: 'Head',
    'Shoulder.L': 'LeftShoulder',
    'UpperArm.L': 'LeftArm',
    'LowerArm.L': 'LeftForeArm',
    'Hand.L': 'LeftHand',
    'Shoulder.R': 'RightShoulder',
    'UpperArm.R': 'RightArm',
    'LowerArm.R': 'RightForeArm',
    'Hand.R': 'RightHand',
    'UpperLeg.L': 'LeftUpLeg',
    'LowerLeg.L': 'LeftLeg',
    'Foot.L': 'LeftFoot',
    'UpperLeg.R': 'RightUpLeg',
    'LowerLeg.R': 'RightLeg',
    'Foot.R': 'RightFoot',
};

interface Joint {
    bone: Three;
    /* the standing pose: local rotation, and the bone's rotation in the figure's space (to turn about body axes) */
    q0: Three;
    w: Three;
    wi: Three;
}

const VERT_PARS = 'varying float f4Y;\nvarying vec3 f4P;\n';
const FRAG_PARS = `
varying float f4Y;
varying vec3 f4P;
uniform float f4Hollow;
uniform vec3 f4Key;
uniform vec3 f4KeyColor;
uniform vec3 f4Ambient;
uniform vec3 f4Rim;
uniform vec3 f4Tint;
uniform float f4Desat;
uniform float f4Pale;
uniform float f4Feet;
uniform vec2 f4Fade;
`;
/* after the textures and the normal map; replaces the (absent) scene lighting */
const FRAG_LIGHT = `
{
    vec3 n = normalize( normal );
    vec3 v = normalize( vViewPosition );
    vec3 k = normalize( ( viewMatrix * vec4( f4Key, 0.0 ) ).xyz );
    float lum = dot( diffuseColor.rgb, vec3( 0.299, 0.587, 0.114 ) );
    vec3 albedo = mix( diffuseColor.rgb, vec3( lum ), f4Desat ) * f4Tint;
    float wrap = clamp( dot( n, k ) * 0.6 + 0.4, 0.0, 1.0 );
    float fres = pow( 1.0 - clamp( dot( n, v ), 0.0, 1.0 ), 2.4 );
    outgoingLight = albedo * ( f4Ambient + f4KeyColor * wrap ) + f4Rim * fres;
    vec3 ghost = vec3( 0.55, 0.6, 0.64 ) * ( 0.35 + lum * 1.1 ) * ( 0.55 + 0.45 * wrap ) + f4Rim * fres * 1.6;
    outgoingLight = mix( outgoingLight, ghost, f4Pale );
    diffuseColor.a *= mix( f4Feet, 1.0, smoothstep( f4Fade.x, f4Fade.y, f4Y ) );
    /* the stare: his eyes go dark, two hollows (bind-pose space: the eyes of the model) */
    if ( f4Hollow > 0.0 && f4P.z > 0.035 ) {
        vec3 sc = vec3( 1.0, 1.45, 0.55 );
        float dl = length( ( f4P - vec3( 0.03, 1.281, 0.075 ) ) * sc );
        float dr = length( ( f4P - vec3( -0.03, 1.281, 0.075 ) ) * sc );
        float hole = 1.0 - smoothstep( 0.009, 0.021, min( dl, dr ) );
        outgoingLight *= 1.0 - hole * f4Hollow * 0.94;
    }
}
#include <opaque_fragment>`;

/* Felix's paint, for the figure and for the hollow face (kit/hollow.ts): his own textures, lit in the shader */
export function ghostMaterial(
    src: Three,
    o: { see?: boolean; desat?: number; feet?: number; fade?: [number, number]; name?: string } = {},
): Three {
    const see = o.see !== false;
    const m = new THREE.MeshLambertMaterial({
        color: src.color ? src.color.clone() : new THREE.Color(1, 1, 1),
        map: src.map ?? null,
        normalMap: src.normalMap ?? null,
        normalScale: src.normalScale ? src.normalScale.clone() : new THREE.Vector2(1, 1),
        transparent: see,
        opacity: see ? 0 : 1,
        depthWrite: !see,
        depthFunc: THREE.LessEqualDepth,
        side: THREE.FrontSide,
    });
    m.name = o.name ?? 'felix-ghost';
    const u = {
        f4Key: { value: new THREE.Vector3(0.25, 1, 0.45).normalize() },
        f4KeyColor: { value: new THREE.Color(0.62, 0.64, 0.66) },
        f4Ambient: { value: new THREE.Color(0.1, 0.115, 0.13) },
        f4Rim: { value: new THREE.Color(0.1, 0.15, 0.2) },
        f4Tint: { value: new THREE.Color(0.86, 0.92, 1.0) },
        f4Desat: { value: o.desat ?? 0.55 },
        f4Pale: { value: 0 },
        f4Feet: { value: o.feet ?? 0.25 },
        f4Fade: { value: new THREE.Vector2(...(o.fade ?? [0.02, 0.32])) },
        f4Hollow: { value: 0 },
    };
    m.userData.f4 = u;
    m.onBeforeCompile = (shader: Three) => {
        Object.assign(shader.uniforms, u);
        shader.vertexShader =
            VERT_PARS +
            shader.vertexShader.replace(
                '#include <skinning_vertex>',
                '#include <skinning_vertex>\n f4Y = transformed.y;\n f4P = position;',
            );
        shader.fragmentShader = FRAG_PARS + shader.fragmentShader.replace('#include <opaque_fragment>', FRAG_LIGHT);
    };
    m.customProgramCacheKey = () => `f5-${m.name}-${see ? 'see' : 'solid'}`;
    return m;
}

export function modelBody(height = 1.4): ModelBody | null {
    const src = model('felix');
    if (!src) return null;
    const root = SkeletonUtils.clone(src);
    root.name = 'felix-model';
    const k = height / 1.4;
    root.scale.setScalar(k);
    let skinned: Three = null;
    root.traverse((o: Three) => {
        if (o.isSkinnedMesh && !skinned) skinned = o;
    });
    if (!skinned) return null;
    const mat = ghostMaterial(skinned.material);
    skinned.material = mat;
    skinned.frustumCulled = false; /* the bind-pose box does not follow the bones */
    skinned.renderOrder = 21;
    /* the depth pass: the same skin on the same skeleton, depth only */
    const pre = new THREE.SkinnedMesh(skinned.geometry, new THREE.MeshBasicMaterial({ colorWrite: false }));
    pre.bind(skinned.skeleton, skinned.bindMatrix);
    pre.bindMode = skinned.bindMode;
    pre.frustumCulled = false;
    pre.renderOrder = 20;
    pre.position.copy(skinned.position);
    pre.quaternion.copy(skinned.quaternion);
    pre.scale.copy(skinned.scale);
    skinned.parent.add(pre);

    const bone = (n: string): Three => root.getObjectByName(JOINT[n] ?? n);
    const names = [
        'Hips',
        'Spine',
        'Chest',
        'Neck',
        'Head',
        'Shoulder.L',
        'UpperArm.L',
        'LowerArm.L',
        'Hand.L',
        'Shoulder.R',
        'UpperArm.R',
        'LowerArm.R',
        'Hand.R',
        'UpperLeg.L',
        'LowerLeg.L',
        'Foot.L',
        'UpperLeg.R',
        'LowerLeg.R',
        'Foot.R',
    ];
    if (names.some((n) => !bone(n))) return null;

    /* figure-space rotation of a bone (the root is at the origin, unscaled for this) */
    const figureQ = (b: Three, out: Three) => {
        b.getWorldQuaternion(out);
        return out.premultiply(qa.copy(root.quaternion).invert());
    };
    const joints = new Map<string, Joint>();
    const refresh = () => {
        root.updateMatrixWorld(true);
        for (const n of names) {
            const b = bone(n);
            const w = figureQ(b, new THREE.Quaternion());
            joints.set(n, { bone: b, q0: b.quaternion.clone(), w, wi: w.clone().invert() });
        }
    };
    /* turn a joint by `d`, a rotation in the figure's space, about the joint (its parents as in the standing pose) */
    const turn = (n: string, d: Three) => {
        const j = joints.get(n) as Joint;
        q.copy(j.wi).multiply(d).multiply(j.w);
        j.bone.quaternion.multiply(q);
    };
    const axis = (n: string, ax: Three, a: number) => {
        if (Math.abs(a) < 1e-5) return;
        turn(n, qa.setFromAxisAngle(ax, a));
    };
    /* aim a limb (from joint `a` to joint `b`) along `dir`, figure space */
    const aim = (a: string, b: string, dir: [number, number, number]) => {
        root.updateMatrixWorld(true);
        bone(a).getWorldPosition(v1);
        bone(b).getWorldPosition(v2);
        v2.sub(v1).normalize();
        refresh();
        turn(a, new THREE.Quaternion().setFromUnitVectors(v2, new THREE.Vector3(...dir).normalize()));
    };

    /* the A-pose → standing: arms down at his sides (a little out, hands a little forward), legs together */
    const saved = root.scale.clone();
    root.scale.setScalar(1);
    aim('UpperArm.L', 'LowerArm.L', [0.16, -1, 0.02]);
    aim('UpperArm.R', 'LowerArm.R', [-0.16, -1, 0.02]);
    aim('LowerArm.L', 'Hand.L', [0.08, -1, 0.14]);
    aim('LowerArm.R', 'Hand.R', [-0.08, -1, 0.14]);
    aim('UpperLeg.L', 'LowerLeg.L', [0.03, -1, 0]);
    aim('UpperLeg.R', 'LowerLeg.R', [-0.03, -1, 0]);
    refresh();
    const head0 = new THREE.Vector3();
    bone('Head').getWorldPosition(head0);
    root.scale.copy(saved);
    const hips0 = (bone('Hips') as Three).position.clone();

    let tiltSide = Math.random() < 0.5 ? -1 : 1;
    let tiltAmount = 0.3 + Math.random() * 0.12;
    /* the head's gaze, eased: yaw and pitch relative to the body */
    const look = { yaw: 0, pitch: 0 };
    const local = new THREE.Vector3();

    const body: ModelBody = {
        root,
        opacity(v) {
            mat.opacity = v;
        },
        pale(kk) {
            mat.userData.f4.f4Pale.value = Math.max(0, Math.min(1, kk));
        },
        reroll() {
            tiltSide = Math.random() < 0.5 ? -1 : 1;
            tiltAmount = 0.28 + Math.random() * 0.14;
        },
        hand(out) {
            root.updateMatrixWorld(true);
            bone('Hand.L').getWorldPosition(out);
            return root.parent ? root.parent.worldToLocal(out) : out;
        },
        pose(p, dt, t) {
            for (const j of joints.values()) j.bone.quaternion.copy(j.q0);
            const hips = bone('Hips') as Three;
            hips.position.copy(hips0);
            const a = p.amp;
            const alive = 1 - p.stare;
            const s = Math.sin(p.phase);
            const c = Math.cos(p.phase);

            /* --- the breath and the sway (gone in a stare) */
            const breath = Math.sin((t * Math.PI * 2) / 4.6) * alive * (1 - a * 0.6);
            axis('Chest', X, -0.018 * breath);
            axis('Shoulder.L', Z, 0.02 * breath);
            axis('Shoulder.R', Z, -0.02 * breath);
            axis('Hips', Z, Math.sin(t * 0.37) * 0.012 * alive * (1 - a));
            hips.position.x += Math.sin(t * 0.37) * 0.008 * alive * (1 - a);

            /* --- the walk */
            hips.position.y += 0.016 * a * Math.cos(2 * p.phase) - 0.01 * a;
            axis('Hips', Y, -0.08 * a * s);
            axis('Hips', Z, 0.03 * a * s);
            axis('Spine', X, 0.05 * a);
            axis('Chest', Y, 0.1 * a * s);
            const hipL = -0.42 * a * s;
            const hipR = 0.42 * a * s;
            const kneeL = a * (0.06 + 0.72 * Math.max(0, c));
            const kneeR = a * (0.06 + 0.72 * Math.max(0, -c));
            axis('UpperLeg.L', X, hipL);
            axis('UpperLeg.R', X, hipR);
            axis('LowerLeg.L', X, kneeL);
            axis('LowerLeg.R', X, kneeR);
            axis('Foot.L', X, -(hipL + kneeL) * 0.75);
            axis('Foot.R', X, -(hipR + kneeR) * 0.75);
            const free = 1 - Math.max(p.raise, p.carry);
            axis('UpperArm.L', X, 0.32 * a * s * free);
            axis('UpperArm.R', X, -0.32 * a * s);
            axis('LowerArm.L', X, -a * (0.08 + 0.25 * Math.max(0, -s)) * free);
            axis('LowerArm.R', X, -a * (0.08 + 0.25 * Math.max(0, s)));

            /* --- the stare: head down and to one side, shoulders dropped, arms dead straight, the eyes dark */
            mat.userData.f4.f4Hollow.value = p.stare;
            if (p.stare > 0) {
                axis('Shoulder.L', Z, -0.06 * p.stare);
                axis('Shoulder.R', Z, 0.06 * p.stare);
                axis('Neck', X, 0.12 * p.stare);
                axis('Head', Z, tiltSide * tiltAmount * p.stare);
                axis('Head', X, 0.1 * p.stare);
            }

            /* --- the ticket: raised in front of his chest, or carried at his side */
            if (p.raise > 0 || p.carry > 0) {
                const up = p.raise * (1 - p.carry);
                axis('UpperArm.L', Z, -0.32 * up);
                axis('UpperArm.L', X, -1.05 * up - 0.22 * p.carry);
                axis('LowerArm.L', X, -0.95 * up - 0.45 * p.carry);
            }

            /* --- the gaze: eased, the neck and chest share the turn */
            let yaw = 0;
            let pitch = 0;
            if (p.gaze && root.parent) {
                local.set(p.gaze.x, p.gaze.y, p.gaze.z);
                root.parent.worldToLocal(local);
                const dx = local.x;
                const dz = local.z;
                const dy = local.y - head0.y * root.scale.y;
                yaw = Math.atan2(dx, dz);
                /* behind him: the head goes as far as it can over the near shoulder */
                yaw = Math.max(-1.25, Math.min(1.25, yaw));
                pitch = Math.max(-0.5, Math.min(0.45, -Math.atan2(dy, Math.hypot(dx, dz))));
            }
            const ease = 1 - Math.exp(-dt * Math.max(0.05, p.gazeRate));
            look.yaw += (yaw - look.yaw) * ease;
            look.pitch += (pitch - look.pitch) * ease;
            axis('Chest', Y, look.yaw * 0.18);
            axis('Neck', Y, look.yaw * 0.32);
            axis('Head', Y, look.yaw * 0.5);
            axis('Neck', X, look.pitch * 0.35);
            axis('Head', X, look.pitch * 0.65);
        },
    };
    body.pose({ phase: 0, amp: 0, raise: 0, carry: 0, stare: 0, gaze: null, gazeRate: 1 }, 0, 0);
    return body;
}
