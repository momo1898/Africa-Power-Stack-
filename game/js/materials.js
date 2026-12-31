// Surfaces: shared shader pieces, the ground, building fronts, foliage, water and the sky.
'use strict';
THREE.ColorManagement.enabled = true;

// Collects many small shapes into one mesh, so a whole city draws in a few calls.
class Batch {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
  geo(g, m, color, uv) {
    const src = g.index ? g.toNonIndexed() : g, P = src.attributes.position, N = src.attributes.normal, U = src.attributes.uv, v = Batch.v, nm = Batch.nm.getNormalMatrix(m), col = Batch.col.set(color);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(col.r, col.g, col.b); if (uv) this.u.push(uv[0] + U.getX(i) * uv[2], uv[1] + U.getY(i) * uv[3]); else this.u.push(0, 0); }
    return this;
  }
  at(g, color, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0, uv) { Batch.e.set(rx, ry, rz); Batch.q.setFromEuler(Batch.e); return this.geo(g, Batch.m.compose(Batch.a.set(x, y, z), Batch.q, Batch.b.set(sx, sy, sz)), color, uv); }
  box(color, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) { return this.at(G.box, color, x, y, z, w, h, d, ry, rx, rz); }
  cyl(color, x, y, z, r, h, ry = 0, rx = 0, rz = 0) { return this.at(G.cyl, color, x, y, z, r, h, r, ry, rx, rz); }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); return g; }
  mesh(mat, cast = true, recv = true) { const m = new THREE.Mesh(this.geometry(), mat); m.castShadow = cast; m.receiveShadow = recv; this.p = this.n = this.c = this.u = null; return m; }
}
Batch.v = new THREE.Vector3(); Batch.a = new THREE.Vector3(); Batch.b = new THREE.Vector3(); Batch.nm = new THREE.Matrix3(); Batch.m = new THREE.Matrix4(); Batch.q = new THREE.Quaternion(); Batch.e = new THREE.Euler(0, 0, 0, 'YXZ'); Batch.col = new THREE.Color(); Batch.col2 = new THREE.Color();

const G = {
  box: new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), cyl: new THREE.CylinderGeometry(1, 1, 1, 14).toNonIndexed(), taper: new THREE.CylinderGeometry(.55, 1, 1, 8).toNonIndexed(), cone: new THREE.ConeGeometry(1, 1, 10).toNonIndexed(), ball: new THREE.IcosahedronGeometry(1, 1), quad: new THREE.PlaneGeometry(1, 1).toNonIndexed(),
  // a plastic roof tank with ribs, a market umbrella, washing and a sagging tarp. uv.y says how freely the cloth moves.
  tank: new THREE.LatheGeometry([[0, 0], [.98, 0], [1, .06], [.95, .1], [1, .15], [1, .28], [.95, .32], [1, .37], [1, .5], [.95, .54], [1, .59], [1, .74], [.84, .86], [.36, .93], [.34, 1], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 14).toNonIndexed(),
  brolly: (() => { const P = [], U = [], n = 8, V = (a, r, y) => { P.push(Math.sin(a) * r, y, Math.cos(a) * r); U.push(0, 0); }; for (let i = 0; i < n; i++) { const a = i / n * 6.283, b = (i + 1) / n * 6.283, m = (a + b) / 2, R = [[.0, .5, .5], [.42, .3, .27], [.8, -.12, -.17], [1, -.42, -.48]]; for (let k = 0; k < 3; k++) { const [r0, y0, m0] = R[k], [r1, y1, m1] = R[k + 1], q = (e, r, y, w) => V([a, m, b][e], e === 1 ? r * .95 : r, e === 1 ? w : y); for (const [e, f] of [[0, 1], [1, 2]]) { q(e, r1, y1, m1); q(f, r1, y1, m1); q(f, r0, y0, m0); q(e, r1, y1, m1); q(f, r0, y0, m0); q(e, r0, y0, m0); } } for (const [e, f] of [[0, 1], [1, 2]]) { const q = (e, d) => V([a, m, b][e], e === 1 ? .95 : 1, (e === 1 ? -.48 : -.42) - d); q(e, .16); q(f, .16); q(f, 0); q(e, .16); q(f, 0); q(e, 0); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); return g; })(),
  wash: (() => { const g = new THREE.PlaneGeometry(1, 1, 6, 5), u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) + .5, .5 - p.getY(i)); return g.toNonIndexed(); })(),
  tarp: (() => { const g = new THREE.PlaneGeometry(1, 1, 8, 8).rotateX(-Math.PI / 2), u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) { const x = p.getX(i) * 2, z = p.getZ(i) * 2, k = (1 - x * x) * (1 - z * z); p.setY(i, -k * 1.1 - Math.pow(Math.abs(x * z), 3) * .6); u.setXY(i, x * .5 + .5, k * .5); } const h = g.toNonIndexed(); h.computeVertexNormals(); return h; })(),
  dome: new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed(), gable: (() => { const s = new THREE.Shape(); s.moveTo(-.5, 0); s.lineTo(.5, 0); s.lineTo(0, 1); const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -.5); return g; })()
};
function canvasTex(w, h, draw, repeat = true, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; }

// Values every surface shares: the lamp map, the ground height, and which feeders have power.
const WU = { uLamp: { value: null }, uDem: { value: null }, uFar: { value: 1500 }, uDn: { value: 151 }, uSpan: { value: 2040 }, uPower: { value: new THREE.Vector4(1, 1, 1, 1) }, uNight: { value: 0 }, uTime: { value: 0 }, uWet: { value: 0 }, uPud: { value: 0 }, uRain: { value: 0 }, uFlash: { value: 0 }, uWind: { value: new THREE.Vector3(1, .4, 1.3) }, uMir: { value: null }, uMirM: { value: new THREE.Matrix4() }, uMirOn: { value: new THREE.Vector2() }, uSoil: { value: new THREE.Color('#a88a63') }, uHdP: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uHdD: { value: [0, 1, 2].map(() => new THREE.Vector3(0, 0, 1)) } }; // uHd: the nearest three cars with their headlights on
const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.03+7.1)*.27+vn(p*4.1+3.7)*.15+vn(p*8.3)*.08;}`;
function worldMat(mat, o = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, WU, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;\n' + (o.vpars || '')).replace('#include <project_vertex>', `${o.vpre || ''}vec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvWp=(modelMatrix*wq).xyz;\n${o.vmain || ''}\n#include <project_vertex>`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;uniform sampler2D uLamp,uDem;uniform float uFar,uDn,uSpan,uNight,uTime,uWet;uniform vec4 uPower;uniform vec3 uSoil;uniform vec4 uHdP[3];uniform vec3 uHdD[3];\n${NOISE}\nfloat groundY(vec2 p){return texture2D(uDem,((p+uFar)/(2.*uFar)*(uDn-1.)+.5)/uDn).r;}\n${o.fpars || ''}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (o.color || '')).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (o.rough || '')).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + (o.metal || '')).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (o.normal || ''))
      .replace('#include <aomap_fragment>', (o.spec || '') + '\n#include <aomap_fragment>').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${o.wet === false ? '' : 'if(uWet>.01){vec3 wn=inverseTransformDirection(normal,viewMatrix);float up=smoothstep(.35,.9,wn.y),wk=uWet*mix(.42,1.,up);diffuseColor.rgb*=1.-wk*.34;roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.2),wk*mix(.35,.95,up));}'}\n${o.emit || ''}\nif(uNight>.01){float lh=max(vWp.y-groundY(vWp.xz),0.);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.7,.4)*dot(texture2D(uLamp,vWp.xz/uSpan+.5).rgb,uPower.rgb)*uNight*exp(-lh*lh/34.)*2.7;
for(int i=0;i<3;i++){vec4 hp=uHdP[i];if(hp.w<.01)break;vec3 hr=vWp-hp.xyz;float hz=dot(hr,uHdD[i]);if(hz<.05||hz>60.)continue;float hx=dot(hr,vec3(uHdD[i].z,0.,-uHdD[i].x)),hw=.9+hz*.34,h1=(abs(hx)-.55)/hw,hy=hr.y+hz*.012;float hl=exp(-h1*h1*1.6)*smoothstep(.25+hz*.045,-.25,hy-.35)*smoothstep(60.,24.,hz)/(1.+hz*hz*.006)*smoothstep(0.,1.6,hz);vec3 hn=inverseTransformDirection(normal,viewMatrix);totalEmissiveRadiance+=(diffuseColor.rgb+.022)*vec3(1.,.93,.78)*hl*hp.w*(.30+.70*max(dot(hn,-normalize(hr)),0.))*7.5;}}`);
  };
  mat.customProgramCacheKey = () => 'w' + (o.key || ''); return mat;
}

// ---- ground: a mask says how far each point is from a road, a path, a park or water, and tiled surfaces fill it in ----
const TILES = {};
function groundTiles() {
  if (TILES.a) return TILES; const N = 512, make = (seed, f) => canvasTex(N, N, g => { const im = g.createImageData(N, N), d = im.data, r = rng(seed); f(d, r); g.putImageData(im, 0, 0); f.over && f.over(g, r); });
  const field = (r, n) => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = r(); return (x, y) => { const u = x / N * n, v = y / N * n, i = u | 0, j = v | 0, fx = u - i, fy = v - j, s = fx * fx * (3 - 2 * fx), t = fy * fy * (3 - 2 * fy), q = (a, b) => (b % n) * n + a % n; return lerp(lerp(a[q(i, j)], a[q(i + 1, j)], s), lerp(a[q(i, j + 1)], a[q(i + 1, j + 1)], s), t); }; };
  const fill = (d, f) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const [a, b, c] = f(x, y), i = (y * N + x) * 4; d[i] = a; d[i + 1] = b; d[i + 2] = c; d[i + 3] = 255; } };
  TILES.a = make(1, (d, r) => { const f = field(r, 16), g = field(r, 128); fill(d, (x, y) => { const s = r(), v = 70 + f(x, y) * 16 + g(x, y) * 26 + (s > .93 ? 46 * r() : s < .1 ? -22 : 0); return [v, v * .99, v * .965]; }); });
  TILES.p = make(2, (d, r) => { const f = field(r, 8), g = field(r, 90), tint = Array.from({ length: 64 }, () => r()); fill(d, (x, y) => { const row = y >> 6, X = (x + (row % 2) * 32) % N, col = X >> 6, ex = Math.min(X & 63, 63 - (X & 63)), ey = Math.min(y & 63, 63 - (y & 63)), e = Math.min(ex, ey), v = 150 + tint[(row * 8 + col) & 63] * 26 + f(x, y) * 26 + g(x, y) * 20 - (e < 2 ? 62 : e < 4 ? 14 : 0); return [v, v * .965, v * .9]; }); });
  TILES.g = make(3, (d, r) => { const f = field(r, 10), g = field(r, 150), k = field(r, 40); fill(d, (x, y) => { const v = .45 + g(x, y) * .5 + r() * .22, q = f(x, y) * .6 + k(x, y) * .4; return [lerp(72, 142, q) * v, lerp(104, 134, q) * v, lerp(40, 70, q) * v]; }); });
  TILES.d = make(4, (d, r) => { const f = field(r, 9), g = field(r, 70), k = field(r, 200); fill(d, (x, y) => { const s = r(), v = 158 + f(x, y) * 34 + g(x, y) * 26 + k(x, y) * 20 + (s > .985 ? 40 : s < .02 ? -50 : 0); return [v, v, v]; }); });
  return TILES;
}
// rings from raindrops, and small ripples from the wind
const WAVES = `
vec2 ring(vec2 p,float t,float s){vec2 c=floor(p*s),f=fract(p*s);float r=h21(c+s),q=t*(1.1+.5*r)+r*7.,id=floor(q);q=fract(q);vec2 o=vec2(h21(c+id*1.3+1.),h21(c+id*2.1+5.))*.5+.25,d=f-o;float l=length(d)+1e-4,w=l-q*.42;return d/l*sin(w*46.)*exp(-w*w*420.)*(1.-q)*(1.-q);}
vec2 drops(vec2 p,float t,float k){vec2 a=ring(p,t,3.1)+ring(p+4.7,t+.4,4.3);if(k>.4)a+=ring(p*1.07+2.3,t+.8,5.7)+ring(p+8.1,t+.2,2.3);return a*.11;}`;
function groundMat(mask, cfg, low) {
  const T = groundTiles(); return worldMat(new THREE.MeshStandardMaterial({ roughness: .95 }), {
    key: 'ground' + (low ? 1 : 0), wet: false, uniforms: { tA: { value: T.a }, tP: { value: T.p }, tG: { value: T.g }, tD: { value: T.d }, uMask: { value: mask }, uGrass: { value: new THREE.Color(cfg.grass) }, uDirt: { value: cfg.dirty }, uWear: { value: cfg.wear } },
    fpars: `uniform sampler2D tA,tP,tG,tD,uMask;uniform vec3 uGrass;uniform float uDirt,uWear;uniform float uPud,uRain,uFlash;uniform vec3 uWind;uniform sampler2D uMir;uniform mat4 uMirM;uniform vec2 uMirOn;float gR=.95,gB=0.,gP=0.,gW=0.;vec2 gN=vec2(0.);${WAVES}
vec3 two(sampler2D t,vec2 p,float s){return mix(texture2D(t,p/s).rgb,texture2D(t,p.yx/(s*2.7)+.37).rgb,.42);}`,
    color: `{vec2 p=vWp.xz;vec2 mu=p/uSpan+.5;vec4 M=texture2D(uMask,mu);if(any(greaterThan(abs(mu-.5),vec2(.499))))M=vec4(0.);float big=fbm(p*.021),mid=fbm(p*.13),fine=vn(p*1.7);
if(M.a>.72)discard;
float R=(M.r-.5)*16.,Q=(M.g-.5)*16.,wob=(mid-.5)*.22;
vec3 soil=two(tD,p,5.)*uSoil*1.45;vec3 conc=two(tP,p,4.1);vec3 slab=mix(vec3(dot(conc,vec3(.33)))*vec3(1.02,.98,.9),conc,.5)*.8*(.72+.5*mid);
float yard=smoothstep(.36,.62,mid*.6+big*.7-uDirt*.42+.12);vec3 c=mix(soil,slab,yard);gR=.96;
float gr=smoothstep(.42,.6,M.b+wob);vec3 grass=two(tG,p,3.3)*uGrass*1.8;grass=mix(grass,soil,smoothstep(.56,.78,mid)*.7);c=mix(c,grass,gr);
float pv=smoothstep(-.12,.12,Q)*(1.-smoothstep(.3,.5,M.b)*0.);c=mix(c,conc*vec3(.86,.83,.77)*(.7+.5*mid),pv);
float rd=smoothstep(-.03,.03,R),wk=smoothstep(-2.45,-2.3,R)*(1.-rd);
vec3 walk=conc*vec3(.9,.87,.8)*(.62+.55*mid);walk=mix(walk,soil,smoothstep(.52,.7,mid+uDirt*.18-.08)*.8);c=mix(c,walk,wk);
vec3 as=two(tA,p,2.6);float patchN=vn(floor(p*.21+vec2(vn(p*.05)*3.))*1.7);as*=.74+.42*big+.16*step(.8,patchN);
float crack=1.-smoothstep(.0,.035,abs(fbm(p*.62)-.5));as*=1.-.45*crack*uWear;
float hole=smoothstep(.735,.77,fbm(p*.31+9.))*uWear*smoothstep(.2,1.4,R);as=mix(as,soil*.72,hole);
float dust=exp(-max(R,0.)*1.35)*(.35+.65*mid);as=mix(as,soil*.8,dust*(.3+.6*uDirt));as=mix(as,as*1.18,smoothstep(.55,.8,fine)*.3);
c=mix(c,as,rd);
float kerb=smoothstep(-.3,-.26,R)*(1.-smoothstep(-.02,.02,R)),gut=smoothstep(0.,.02,R)*(1.-smoothstep(.05,.42,R));c=mix(c,vec3(.44,.43,.4)*(.7+.5*fine),kerb*.85);c*=1.-.42*gut;
gR=mix(.96,.86,rd);float wet=smoothstep(.15,.4,M.a);c=mix(c,vec3(.045,.055,.045),wet);gR=mix(gR,.12,wet);
c*=mix(.66,.9,rd);gB=dot(c,vec3(.33));
if(uWet>.01){ // water darkens the surface, then stands in the low places: gutters, potholes and dips
 float hard=max(rd,max(wk,pv)),flat_=smoothstep(.93,.99,abs(normalize(cross(dFdx(vWp),dFdy(vWp))).y)),low_=fbm(p*.115+4.)*.6+vn(p*.52+2.)*.24+mid*.16;low_-=.13*exp(-abs(R-.35)*2.2)+hole*.16+.05*rd;low_+=.12*gr+.05*wk;low_+=(vn(p*5.)-.5)*.03;
 gW=uWet*(1.-wet);float lv=mix(.2,.485,uPud);gP=smoothstep(lv+.012,lv-.02,low_)*flat_*smoothstep(.02,.2,uPud)*(1.-wet)*(1.-.8*gr);float edge=smoothstep(lv+.1,lv,low_);
 c*=1.-gW*mix(.36,.5,hard)*(.7+.3*edge);c=mix(c,c*vec3(.62,.6,.56)+soil*.035*(1.-hard),gP);gB*=1.-gP;gR=mix(gR,mix(.62,mix(.34,.24,rd),hard)+.12*fine,gW*(.65+.35*edge));gR=mix(gR,.03,gP);
 float dist=length(cameraPosition-vWp);if(gP>.01){float k=1./(1.+dist*.12);gN=(vec2(vn(p*7.+uTime*vec2(1.1,.7)),vn(p*7.-uTime*vec2(.8,1.2)+9.))-.5)*(.012+.006*uWind.z)*k;if(uRain>.02&&dist<24.)gN+=drops(p,uTime,uRain)*k;gN*=gP;}}
diffuseColor.rgb=c;}`,
    rough: 'roughnessFactor=gR;',
    emit: 'if(gP>.01){vec3 up=(viewMatrix*vec4(gN.x,1.,gN.y,0.)).xyz;normal=normalize(mix(normal,up,gP));}',
    spec: `if(uMirOn.x>.5&&gW>.02){vec4 m=uMirM*vec4(vWp,1.);if(m.w>0.){vec3 V=normalize(cameraPosition-vWp);float nv=clamp(V.y,.02,1.);vec2 mu=m.xy/m.w,sl=gN*vec2(.9,1.6);float F=.02+.98*pow(1.-nv,5.);vec3 sharp=textureLod(uMir,clamp(mu+sl,.002,.998),0.).rgb;
 vec3 soft=vec3(0.);float j=h21(gl_FragCoord.xy+fract(uTime))-.5,sp=gR*mix(.16,.42,smoothstep(3.,40.,length(vViewPosition)))*.55,tw=0.;for(int i=0;i<7;i++){float o=(float(i)-3.+j)/3.,w=exp(-o*o*1.6);vec2 g=vec2((vn(vWp.xz*9.+float(i)*3.)-.5)*.02*gR,o*sp);soft+=min(textureLod(uMir,clamp(mu+g,.002,.998),2.2).rgb,vec3(14.))*w;tw+=w;}soft/=tw;
 float in_=smoothstep(0.,.03,mu.x)*smoothstep(1.,.97,mu.x)*smoothstep(1.02,.9,mu.y);float Fw=(.02+.6*pow(1.-nv,4.))*gW*(1.-smoothstep(.3,.62,gR));vec3 dif=reflectedLight.indirectSpecular;dif=mix(dif,soft*Fw,in_*step(.001,Fw)*gW*.85);reflectedLight.indirectSpecular=mix(dif,sharp*F,gP*in_);}}`,
    normal: low ? '' : `{float fd=length(vViewPosition);if(fd<70.){vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);float bs=.05*(1.-fd/70.);vec2 dH=vec2(dFdx(gB),dFdy(gB))*bs;vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);normal=normalize(abs(dt)*normal-sign(dt)*(dH.x*r1+dH.y*r2));}}`
  });
}

// ---- building fronts: windows with real depth, shops, stains, and rooms that light up when their feeder has power ----
const STYLE = { flat: 0, glass: 1, office: 2, house: 3, shed: 4, civic: 5, worship: 6, hut: 7, plain: 8, roof: 9, metal: 10 };
function facadeMat(low) {
  return worldMat(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .92 }), {
    key: 'facade', uniforms: { uRooms: { value: Glow.rooms(low) }, uFlash: WU.uFlash }, vpars: 'attribute vec4 aB;attribute vec2 aD;flat varying vec4 vB;flat varying vec2 vD;varying vec2 vF;varying vec3 vNw;', vmain: 'vB=aB;vD=aD;vF=uv;vNw=normalize(mat3(modelMatrix)*normal);',
    fpars: `uniform mediump sampler2DArray uRooms;flat varying vec4 vB;flat varying vec2 vD;varying vec2 vF;varying vec3 vNw;float fR=.92,fM=0.,fG=0.;vec3 fE=vec3(0.);vec2 fT=vec2(0.);
float pw(float z){return z<.5?uPower.x:z<1.5?uPower.y:z<2.5?uPower.z:uPower.w;}
vec3 hue(float h){return h<.16?vec3(.52,.07,.04):h<.32?vec3(.03,.13,.34):h<.46?vec3(.66,.42,.04):h<.6?vec3(.05,.26,.14):h<.74?vec3(.6,.56,.48):h<.87?vec3(.55,.2,.05):vec3(.2,.07,.22);}
float bx(vec2 p,vec2 hs,vec2 a){vec2 e=smoothstep(-a,a,hs-abs(p));return e.x*e.y;}
// look into a room behind the opening: a ray from the eye meets the back wall, a side wall, the ceiling or the floor
vec3 room(vec3 o,vec3 d,vec3 lo,vec3 hi,float layer,vec3 paint,float lod,bool shop){d=sign(d)*max(abs(d),vec3(1e-3));vec3 t3=(mix(lo,hi,step(vec3(0.),d))-o)/d;float t=min(t3.x,min(t3.y,t3.z));vec3 h=o+d*t,q=(h-lo)/(hi-lo),c;
 if(t==t3.z)c=textureLod(uRooms,vec3(q.xy,layer),lod).rgb;else if(t==t3.x)c=shop?textureLod(uRooms,vec3(q.z*.8+.1,q.y,layer),lod).rgb*.8:paint*.7;else c=d.y>0.?vec3(.72,.69,.62):shop?mix(vec3(.34,.3,.26),vec3(.24,.21,.18),step(.5,fract((floor(h.x*2.5)+floor(h.z*2.5))*.5))):vec3(.24,.15,.09);
 c*=c;vec3 l=vec3((lo.x+hi.x)*.5,hi.y-.12,hi.z*.45)-h;float r=dot(l,l);c*=.3+1.9/(1.+r*.5);if(t==t3.y&&d.y>0.)c+=vec3(3.2,2.9,2.4)*smoothstep(.16,.04,abs(h.z-hi.z*.45))*smoothstep(.75,.6,abs(h.x-(lo.x+hi.x)*.5));return c;}
vec3 facade(vec3 base){
 int st=int(vB.x+.5);float sd=vB.y,u=vF.x,v=vF.y,len=vD.x,H=vD.y;vec3 toC=cameraPosition-vWp;float dist=length(toC);
 if(st==9){float n=fbm(vWp.xz*.35+sd*40.),m=vn(vWp.xz*2.3);vec3 c=base*(.26+.5*n)*(.92+.14*m);c=mix(c,uSoil*.6,.3*smoothstep(.55,.75,fbm(vWp.xz*.17+3.)));return c;}
 if(st==10){float w=.5+.5*sin(u*20.9);float fd=1.-smoothstep(25.,90.,dist);vec3 c=base*mix(.86,.7+.32*w,fd);float r=fbm(vec2(u*.4+sd*30.,v*.7));c=mix(c,vec3(.26,.1,.045),smoothstep(.5,.78,r)*.75);c*=.8+.35*vn(vec2(floor(u/.9),floor(v/2.4)+sd*20.));fR=.6;fM=.25;return c;}
 vec3 V=toC/dist,T=vec3(vNw.z,0.,-vNw.x);float vnn=max(dot(V,vNw),.14);vec2 par=vec2(dot(V,T),V.y)/vnn;vec2 a=fwidth(vec2(u,v))*.75+.002;
 float n1=fbm(vec2(u*.21+sd*91.,v*.17+sd*13.)),n2=vn(vec2(u*1.9+sd*37.,v*.22));vec3 c=pow(base,vec3(1.22))*(.6+.44*n1);
 c*=1.-.24*smoothstep(.52,.9,n2)*smoothstep(H,H*.3,v);c=mix(c,uSoil*.42,.55*exp(-max(v,0.)*1.7)*(.35+n1));c*=1.-.3*smoothstep(H-.5,H,v)*n1;
 if(!gl_FrontFacing||v>H-.05||st==8||len<1.7)return c*.92;
 float pwr=pw(vB.z)*uNight;bool shop=vB.w>.5&&(st==0||st==2||st==3)&&H>3.4;float gH=shop?3.7:st==1?4.2:0.;if(H<5.4&&shop)gH=H;
 if(v<gH){ // ground floor
  if(st==1){float bw=len/max(1.,floor(len/2.2+.5));vec2 p=vec2(mod(u,bw)-bw*.5,v-2.);float g=bx(p,vec2(bw*.5-.05,1.95),a);fR=mix(.5,.06,g);fM=.5*g;float lb=len/max(1.,floor(len/8.8+.5)),li=floor(u/lb);vec3 rl=room(vec3(mod(u,lb)-lb*.5,v,0.),vec3(-dot(V,T),-V.y,vnn),vec3(-lb*.5,.03,0.),vec3(lb*.5,4.05,6.5),3.+floor(h21(vec2(li+2.,sd*19.))*2.99),vec3(.62,.58,.5),clamp(log2(dist*.06),0.,6.),true);fG=g*.8;fE=g*rl*vec3(1.,.86,.68)*pwr*.8;return mix(vec3(.3),vec3(.03,.045,.05)+rl*.10*(1.-uNight),g);}
  float bw=len/max(1.,floor(len/4.1+.5)),id=floor(u/bw);vec2 p=vec2(mod(u,bw)-bw*.5,v);float k=fract((id+3.)*.7548777+sd*13.),k2=fract(id*.5698403+sd*17.+.37);vec3 paint=hue(k2);
  if(st==3||k<.5)c=mix(c,mix(c,paint*1.25,.6),step(v,3.3)*step(k2,.62));
  vec2 hs=vec2(min(bw*.5-.32,1.7),1.32),o=vec2(0.,1.36);if(k>.86){hs=vec2(.52,1.08);o.y=1.1;}float op=bx(p-o,hs,a);vec2 q=p-o-par*(k<.42?.16:.5);float ins=bx(q,hs,a);
  vec3 inner;float cl=k<.42||k>.86?1.:0.;float late=cl;if(cl<.5&&uNight>.6)late=step(.55,k2);
  if(cl>.5){float sl=.5+.5*sin(v*46.);inner=(k>.86?vec3(.16,.08,.04):mix(paint*.8+.06,vec3(.36,.38,.38),step(.5,k2)))*mix(.85,.62+.5*sl,1.-smoothstep(14.,45.,dist));fR=mix(fR,.5,op*ins);}
  else{float cd=mix(4.2,3.2,k2);vec3 d=vec3(-dot(V,T),-V.y,vnn);inner=room(vec3(p.x,v,0.),d,vec3(-bw*.5+.12,.02,0.),vec3(bw*.5-.12,3.05,cd),8.+floor(h21(vec2(id*2.3+1.,sd*37.))*11.99),vec3(.5),clamp(log2(dist*.075),0.,6.),true);fE+=op*ins*inner*vec3(1.,.9,.74)*pwr*late*1.05;inner*=.42*(1.-.6*uNight);}
  c=mix(c,mix(c*.38,inner,ins),op);c*=1.-.35*op*smoothstep(hs.y-.35,hs.y,p.y-o.y);
  float fs=step(2.86,v)*step(v,3.5)*step(k,.86)*step(abs(p.x),bw*.5-.12);c=mix(c,paint*(.8+.3*n1),fs*.92);return c;}
 float bay,fh,ww,wh,dep;if(st==1){bay=1.7+sd;fh=3.5;ww=.955;wh=.74+.14*fract(sd*7.);dep=.05;}else if(st==2){bay=1.5+2.2*fract(sd*5.);fh=3.4;ww=.74+.12*fract(sd*11.);wh=.5+.12*sd;dep=.42;}else if(st==5){bay=3.3+sd;fh=3.9;ww=.4;wh=.6;dep=.3;}else if(st==6){bay=4.2;fh=max(H,4.);ww=.26;wh=.56;dep=.35;}else if(st==4){bay=5.5+sd*2.;fh=max(H,4.);ww=.36;wh=.13;dep=.12;}else if(st==7){bay=3.;fh=H;ww=.3;wh=.34;dep=.1;}else{bay=3.+1.6*sd;fh=3.2;ww=.38+.22*fract(sd*9.);wh=.42+.14*fract(sd*17.);dep=.2;}
 float nf=max(1.,floor((H-gH)/fh+.35));fh=(H-gH)/nf;float bw=len/max(1.,floor(len/bay+.5));vec2 id=vec2(floor(u/bw),floor((v-gH)/fh));vec2 p=vec2(u-(id.x+.5)*bw,v-gH-(id.y+(st==4?.78:.53))*fh);vec2 hs=vec2(ww*bw,wh*fh)*.5;
 float k=h21(id+sd*71.),k2=h21(id.yx*1.31+sd*29.),kw=fract(id.x*.7548777+id.y*.5698403+sd*7.);
 if(st==4){float w=.5+.5*sin(u*16.);c*=mix(.9,.74+.3*w,1.-smoothstep(20.,70.,dist));}
 if(st==0||st==3){float slab=smoothstep(.12+a.y,.12-a.y,v-gH-id.y*fh);c*=1.+.13*slab;c*=1.-.3*smoothstep(.0,.16,v-gH-id.y*fh)*smoothstep(.34,.16,v-gH-id.y*fh);if(sd>.62&&mod(id.x,2.)<.5)c=mix(c,c*vec3(.8,.72,.62),.5);if(kw>.9)hs*=vec2(1.,.6);}
 if(st==2&&sd>.4){float fin=smoothstep(.13+a.x,.13-a.x,abs(abs(p.x)-bw*.5));c=mix(c,c*1.16,fin);}
 if(st==5){float sur=bx(p,hs+vec2(.18,.2),a);c=mix(c,vec3(.6,.57,.5),sur*.8);}
 vec2 pe=st==6?vec2(p.x,p.y+max(0.,p.y-hs.y*.4)*pow(abs(p.x)/hs.x,2.)*.9):p;float op=bx(pe,hs,a);vec2 q=p-par*dep;float ins=bx(q,hs,a);float blur=clamp(max(a.x/bw,a.y/fh)*2.2-.35,0.,1.);op=mix(op,ww*wh,blur);ins=mix(ins,1.,blur);
 float stain=smoothstep(hs.x+.12,hs.x-.1,abs(p.x))*smoothstep(-hs.y-1.1,-hs.y,p.y)*step(p.y,-hs.y);c*=1.-.2*stain*(.4+n2);
 vec3 reveal=c*(q.y>hs.y?.3:.52);
 float pane=st==1?0.:max(smoothstep(.035+a.x,.035-a.x,abs(q.x)),smoothstep(.04+a.x*.5,.03,abs(hs.x-abs(q.x))));if(st==2)pane=smoothstep(.03+a.x,.03-a.x,abs(mod(q.x+hs.x,.9)-.45));pane*=1.-blur;
 float far_=smoothstep(60.,95.,dist)+blur;vec3 rmC=mix(vec3(.5,.36,.2),vec3(.42,.46,.5),step(.7,k2));if(far_<1.&&op*ins>.01){vec3 d=vec3(-dot(V,T),-V.y,vnn);float ly=st==1||st==2?3.+floor(k*2.99):floor(k*13.7);ly=mod(ly,8.);vec3 pc=mix(vec3(.8,.72,.55),mix(vec3(.6,.72,.62),vec3(.72,.55,.5),step(.6,k2)),step(.4,k2));rmC=mix(room(vec3(p,dep*.6),d,vec3(-bw*.5,-fh*.52,0.),vec3(bw*.5,fh*.46,st==1||st==2?5.5:3.4),ly,pc,clamp(log2(dist*.07),0.,6.),false),rmC,min(far_,1.));}
 vec3 gl=st==1?mix(vec3(.055,.1,.115),vec3(.1,.11,.09),step(.5,fract(sd*3.))):vec3(.028,.036,.04);gl+=rmC*(st==1?.02:.06)*(1.-uNight);float cur=step(.5,k2)*(st==1?.25:.75);float fold=.8+.2*sin(q.x*30.);
 vec3 cloth=mix(vec3(.5,.46,.38),hue(fract(k*7.))*.8,.35)*fold;float hang=cur*step(hs.x*(.15+.7*k),abs(q.x));gl=mix(gl,cloth*.34,hang*(1.-blur));gl=mix(gl,vec3(.42,.4,.36),pane*.8);
 if(st!=1&&kw>.955&&sd>.3){gl=c;op=0.;}
 float litP=st==1||st==2?.34:st==5||st==4?.16:st==6?.6:.52;float on=step(k,litP)*pwr;fE+=op*ins*(1.-pane*.7)*on*mix(rmC,cloth*vec3(1.1,.8,.5),hang*.8)*mix(vec3(1.,.78,.5),vec3(.82,.93,1.),step(.62,k2))*mix(1.25,1.45,min(far_,1.));
 if((st==1||st==2)&&H>38.&&sd>.35){vec3 cr=sd>.8?vec3(.2,.55,1.):sd>.55?vec3(1.,.72,.35):vec3(.35,1.,.6);fE+=cr*pwr*(smoothstep(H-1.4,H-.7,v)*2.2+smoothstep(.16,.02,abs(abs(u-len*.5)-len*.5+.12))*1.1*step(gH,v));}
 if(st==5||st==6)fE+=c*vec3(1.,.72,.42)*pwr*1.5*exp(-v*.16)*(1.-op*ins);
 float g=op*ins*(1.-pane)*(1.-hang*.55);fG=g*(1.-blur*.7);fT=(vec2(h21(id+5.),h21(id+9.))-.5)*(st==1?.022:.05);fR=mix(.92,.07,g);fM=(st==1?.62:.34)*g;
 c=mix(c,mix(reveal,gl,ins),op);c*=1.-.45*op*ins*smoothstep(hs.y-dep*1.3,hs.y,q.y)*(1.-blur);return c;}`,
    color: 'diffuseColor.rgb=facade(diffuseColor.rgb);', rough: 'roughnessFactor=fR;', metal: 'metalnessFactor=fM;', normal: (low ? '' : '{float fd=length(vViewPosition);if(fd<34.&&fG<.3&&vB.x<8.5){float hb=vn(vF*23.)*.35+vn(vF*61.)*.2+fbm(vF*2.7)*.9;hb-=.5*(1.-smoothstep(.0,.02,abs(fbm(vF*.9+vB.y*30.)-.5)))*step(.55,vB.y);vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1),bs=.016*(1.-fd/34.);normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(hb)*r1+dFdy(hb)*r2)*bs);}}') + '{vec3 tv=normalize((viewMatrix*vec4(vNw.z+1e-4,0.,-vNw.x,0.)).xyz);normal=normalize(normal+(tv*fT.x+(viewMatrix*vec4(0.,1.,0.,0.)).xyz*fT.y)*fG);}', emit: 'totalEmissiveRadiance+=fE;'
  });
}
// cloth outdoors: washing on balconies, tarps over stalls and flags, all moved by the wind
const clothMat = () => worldMat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, side: THREE.DoubleSide }), { key: 'cloth', vpars: 'uniform float uTime;uniform vec3 uWind;', vpre: `{vec3 at=vec3(0.);
#ifdef USE_INSTANCING
at=instanceMatrix[3].xyz;
#endif
float g=clamp(uWind.z,.4,8.),ph=uTime*(1.4+g*.55)+at.x*.7+at.z*.9,fl=uv.y,wv=sin(ph+position.x*5.-uv.x*7.+position.y*3.)*.6+sin(ph*1.7+uv.x*13.+1.)*.3+sin(ph*2.9-uv.x*19.)*.12;transformed+=normal*wv*fl*(.03+.028*g);transformed.y-=fl*fl*max(0.,.10-.02*g)*step(1.5,uv.x+uv.y+1.);}`, color: 'diffuseColor.rgb*=.85+.2*vn(vWp.xy*40.+vWp.z*37.);' });
const plainMat = (o = {}) => worldMat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, ...o }), { key: 'plain' });

// ---- foliage ----
function leafTex() { return canvasTex(256, 256, g => { const r = rng(11); g.clearRect(0, 0, 256, 256); for (let i = 0; i < 190; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 100, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, v = .5 + r() * .5; g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.fillStyle = `rgb(${200 * v},${235 * v},${150 * v})`; g.beginPath(); g.ellipse(0, 0, 13 + r() * 8, 5 + r() * 3, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,230,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-12, 0); g.lineTo(12, 0); g.stroke(); g.restore(); } }, false); }
function frondTex() { return canvasTex(256, 128, g => { const r = rng(5); g.clearRect(0, 0, 256, 128); g.strokeStyle = '#b9b27a'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 64); g.lineTo(250, 64); g.stroke(); for (let i = 0; i < 46; i++) for (const s of [-1, 1]) { const x = 6 + i * 5.2, L = 58 * Math.sin(Math.min(1, (i + 4) / 14) * 1.57) * (1 - Math.max(0, i - 30) / 24), v = .6 + r() * .4; g.strokeStyle = `rgb(${175 * v},${215 * v},${110 * v})`; g.lineWidth = 3.4; g.beginPath(); g.moveTo(x, 64); g.quadraticCurveTo(x + 10, 64 + s * L * .6, x + 22, 64 + s * L); g.stroke(); } }, false); }
function treeShapes() {
  if (treeShapes.c) return treeShapes.c; const out = {}, build = (trunkF, cards) => { const P = [], N = [], U = [], C = []; const v = new THREE.Vector3(), n = new THREE.Vector3(); for (const c of cards) { const g = c.g, m = c.m; for (const i of g.index ? g.index.array : [...Array(g.attributes.position.count).keys()]) { v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m); P.push(v.x, v.y, v.z); n.copy(v).sub(c.o).normalize(); n.y += .35; n.normalize(); N.push(n.x, n.y, n.z); U.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i)); const s = c.s * (.72 + .5 * clamp((v.y - c.o.y) / 2.4 + .4, 0, 1)); C.push(s, s, s); } } const leaf = new THREE.BufferGeometry(); leaf.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); leaf.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); leaf.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); leaf.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); const b = new Batch(); trunkF(b); return { leaf, trunk: b.geometry() }; };
  const card = new THREE.PlaneGeometry(1, 1), M = (x, y, z, s, r) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)), new THREE.Vector3(s, s, s));
  for (const [k, blobs, h] of [['round', [[0, 5.2, 0, 2], [1.3, 4.5, .5, 1.6], [-1.2, 4.7, -.6, 1.6], [.2, 4.4, -1.4, 1.5], [-.4, 4.5, 1.4, 1.5], [.5, 6.2, .3, 1.4]], 4.6], ['flat', [[0, 5.5, 0, 1.6], [2.1, 5.2, .4, 1.5], [-2.1, 5.3, .5, 1.5], [.4, 5.2, -2.1, 1.5], [-.5, 5.3, 2.1, 1.5], [1.4, 5.6, 1.5, 1.2], [-1.5, 5.6, -1.4, 1.2]], 5]]) {
    const r = rng(k.length * 7), cards = []; for (const [x, y, z, q] of blobs) { const o = new THREE.Vector3(x, y - .3, z); for (let i = 0; i < 15; i++) { const a = r() * 6.283, e = Math.acos(2 * r() - 1), d = q * (.55 + r() * .42), fy = k === 'flat' ? .38 : .8; cards.push({ g: card, m: M(x + Math.cos(a) * Math.sin(e) * d, y + Math.cos(e) * d * fy, z + Math.sin(a) * Math.sin(e) * d, 1.5 + r() * .7, r), o, s: .8 + r() * .35 }); } }
    out[k] = build(b => { b.at(G.taper, '#6b5542', 0, h / 2, 0, .24, h, .24); for (const [x, y, z] of blobs.slice(1)) { const L = Math.hypot(x, z), H = y - h * .55; b.at(G.taper, '#6b5542', x / 2, h * .55 + H / 2, z / 2, .09, Math.hypot(L, H), .09, Math.atan2(x, z), Math.atan2(L, H)); } }, cards);
  }
  { const r = rng(4), cards = [], g = new THREE.PlaneGeometry(3.4, 1.15, 6, 1); g.translate(1.7, 0, 0); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, x * .42 - x * x * .23 - Math.abs(p.getZ(i)) * .28); } for (let i = 0; i < 17; i++) { const s = .85 + r() * .3; cards.push({ g, m: new THREE.Matrix4().compose(new THREE.Vector3(.42, 7.9, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i * 2.4, (i % 3 - .6) * .42, 'YXZ')), new THREE.Vector3(s, s, s)), o: new THREE.Vector3(.42, 6.6, 0), s: .85 + r() * .3 }); }
    out.palm = build(b => { for (let i = 0; i < 6; i++) b.at(G.cyl, i % 2 ? '#8a7860' : '#7d6b55', .42 * Math.pow((i + .5) / 6, 2), .66 + i * 1.32, 0, .24 - i * .02, 1.36, .24 - i * .02, 0, 0, -.1 * i / 6); for (let i = 0; i < 5; i++) b.at(G.ball, '#8a7a3c', .42 + Math.cos(i * 1.26) * .24, 7.65, Math.sin(i * 1.26) * .24, .14, .17, .14); }, cards); }
  { const b = new Batch(); b.at(G.taper, '#5b4838', 0, 2.1, 0, .2, 4.2, .2); const f = new THREE.IcosahedronGeometry(1, 1); b.at(f, '#c4d8a0', 0, 5.2, 0, 2.6, 1.9, 2.6); b.at(new THREE.IcosahedronGeometry(1, 0), '#a9c084', .7, 4.5, .6, 2.2, 1.5, 2.2); out.low = b.geometry(); }
  return treeShapes.c = out;
}
function foliageMat(tex) { const m = worldMat(new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, alphaTest: .42, side: THREE.DoubleSide, roughness: .85 }), { key: 'leaf', vpre: 'float gu=uWind.z*(.6+.4*sin(uTime*.7+instanceMatrix[3].x*.05+instanceMatrix[3].z*.04)),hh=max(0.,position.y-2.);vec2 wd=normalize(uWind.xy+1e-4);float sw=(sin(uTime*1.5+instanceMatrix[3].x*.4+position.y)*.02+.012)*hh*gu*.7;transformed.xz+=wd*sw;transformed+=normal*sin(uTime*(5.+uWind.z*.6)+dot(position,vec3(7.,5.,9.)))*.012*gu;', vpars: 'uniform float uTime;uniform vec3 uWind;' }); return m; }

// ---- water ----
function waterMat() {
  return new THREE.ShaderMaterial({ fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { t: { value: 0 }, deep: { value: new THREE.Color('#2c4a48') }, top: { value: new THREE.Color() }, sky: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() }, sunC: { value: new THREE.Color() }, night: { value: 0 } }]),
    vertexShader: 'varying vec3 w;\n#include <fog_pars_vertex>\nvoid main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;vec4 mvPosition=viewMatrix*p;gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `uniform float t,night,uRain;uniform vec3 deep,sky,top,sun,sunC,uWind;uniform sampler2D uMir;uniform mat4 uMirM;uniform vec2 uMirOn;varying vec3 w;\n#include <common>\n#include <fog_pars_fragment>\n${NOISE}${WAVES}
float wv(vec2 p){return vn(p*.35+vec2(t*.25,t*.1))*1.2+vn(p*.9-vec2(t*.3,-t*.2))*.55+vn(p*2.3+vec2(-t*.5,t*.6))*.25+vn(p*6.+t)*.09;}
void main(){vec2 p=w.xz;float d=length(cameraPosition-w),k=1./(1.+d*.018),e=.12+d*.004;float h0=wv(p);vec3 n=normalize(vec3((h0-wv(p+vec2(e,0.)))/e*.34*k,1.,(h0-wv(p+vec2(0.,e)))/e*.34*k));vec3 v=normalize(cameraPosition-w);if(uRain>.02&&d<30.){vec2 rr=drops(p,t,uRain)*2.;n=normalize(n+vec3(rr.x,0.,rr.y));}float f=.03+.97*pow(1.-max(dot(n,v),0.),5.);vec3 r=reflect(-v,n);r.y=abs(r.y);vec3 s=mix(sky,top,pow(r.y,.5));if(uMirOn.y>.5){vec4 m=uMirM*vec4(w,1.);vec2 mu=m.xy/m.w+n.xz*vec2(.35,.6)*min(1.,6./d+.25);float in_=smoothstep(0.,.04,mu.x)*smoothstep(1.,.96,mu.x)*smoothstep(1.,.92,mu.y);s=mix(s,min(textureLod(uMir,clamp(mu,.002,.998),1.).rgb,vec3(8.)),in_*step(0.,m.w));}float sp=pow(max(dot(r,sun),0.),240.)*4.+pow(max(dot(r,sun),0.),30.)*.25;vec3 body=deep*(.12+length(sky)*.5)*(1.+.25*vn(p*.02));gl_FragColor=vec4(mix(body,s,f)+sunC*sp,1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n#include <fog_fragment>\n}` });
}

// ---- sky and sun ----
const SKY = { // hour: zenith, horizon, sun colour, sun strength, ambient sky, ambient ground, ambient strength
  0: ['#05081a', '#141a30', '#8fa6d8', .34, '#3a4774', '#242028', .46], 5: ['#0d1430', '#33304a', '#8fa6d8', .2, '#46527e', '#221e24', .32], 6.3: ['#3f5f98', '#f0a878', '#ffb27a', 1.6, '#8fa3cf', '#5a4636', .4],
  8: ['#2f6cb8', '#d3dde0', '#ffe3b8', 3.6, '#a9c4e6', '#7a664c', .5], 13: ['#2263b0', '#c0d6e2', '#fff2dc', 4.3, '#aac8ea', '#80694e', .52], 16.5: ['#2c66aa', '#ead8b4', '#ffd69a', 3.9, '#adc0da', '#80623f', .48],
  18.1: ['#2b4684', '#ff9d56', '#ff9145', 2.9, '#8f8cb4', '#6a4630', .42], 19: ['#141c42', '#b04f55', '#d87a6a', .5, '#565a90', '#30242c', .36], 20: ['#070c20', '#1c2240', '#8fa6d8', .34, '#3d4a78', '#26222a', .46], 24: ['#05081a', '#141a30', '#8fa6d8', .34, '#3a4774', '#242028', .46]
};
const SKY_H = Object.keys(SKY).map(Number).sort((a, b) => a - b);
class Sky {
  constructor(scene, R, low) {
    this.R = R; this.u = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() }, sunC: { value: new THREE.Color() }, night: { value: 0 }, t: { value: 0 }, cov: { value: 0 }, haze: { value: new THREE.Vector4() }, flash: WU.uFlash };
    const mat = env => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform vec3 top,hor,sun,sunC;uniform float night,t,cov,flash;uniform vec4 haze;varying vec3 d;${NOISE}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(y,.46));float s=max(dot(v,sun),0.);float veil=1.-.93*smoothstep(.35,.95,cov);c+=sunC*(pow(s,1400.)*${env ? '1.5' : '14.'}*veil*veil+pow(s,40.)*.3*veil+pow(s,6.)*.13*(.35+.65*veil))*(1.-night*.8);
if(v.y>.01){vec2 p=v.xz/(v.y+.1)*1.35+t*.004;vec2 wq=vec2(fbm(p*1.3+3.),fbm(p*1.1+9.));float f=fbm(p*1.6+wq*.9);float k=smoothstep(.52-.42*cov,.75-.33*cov,f)*smoothstep(.01,.16-.1*cov,v.y);float sh=fbm(p*1.6+wq*.9+sun.xz*.16);vec3 lit=mix(hor,vec3(1.),.35)*(1.12-night*.9)+sunC*.16*(1.-night);lit=mix(lit,mix(hor,vec3(dot(hor,vec3(.33))),.7)*(1.-.3*cov),smoothstep(.4,.95,cov));vec3 dk=mix(hor,top,.4)*(.86-night*.4)*(1.-.5*smoothstep(.45,1.,cov));c=mix(c,mix(lit,dk,smoothstep(.42-.1*cov,.75,sh)),k*(.82+.18*cov));c+=vec3(.55,.62,.85)*flash*(.25+1.5*k*smoothstep(.35,.7,sh));vec2 q=floor(v.xz/(v.y+.3)*190.);c+=step(.9978,h21(q))*night*(1.-k)*.8*smoothstep(.05,.3,v.y);}
c=mix(c,haze.rgb,haze.a*exp(-max(v.y,0.)*4.5));
${env ? 'if(v.y<0.)c=mix(hor*.5,vec3(.2,.17,.13)*(.25+length(hor)*.4),smoothstep(0.,-.25,v.y));' : ''}
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <encodings_fragment>
}` });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(3200, 32, 20), mat(false)); this.mesh.frustumCulled = false; scene.add(this.mesh);
    this.envScene = new THREE.Scene(); this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), mat(true))); this.pm = new THREE.PMREMGenerator(R); this.scene = scene; this.envH = -9;
    this.light = new THREE.DirectionalLight('#fff', 2); this.light.castShadow = true; this.span = low ? 80 : 170; this.light.shadow.mapSize.setScalar(low ? 1536 : 4096); const c = this.light.shadow.camera; c.left = c.bottom = -this.span; c.right = c.top = this.span; c.near = 10; c.far = 900; this.light.shadow.bias = -.0004; this.light.shadow.normalBias = low ? .12 : .09; scene.add(this.light, this.light.target);
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 1); scene.add(this.hemi); scene.fog = this.fog = new THREE.Fog('#ccc', 200, 2600); this.a = new THREE.Color(); this.b = new THREE.Color(); this.v = new THREE.Vector3(); this.m = new THREE.Matrix4();
  }
  set(hour, focus, city, t, wx) {
    let i = 0; while (i < SKY_H.length - 2 && SKY_H[i + 1] <= hour) i++; const A = SKY[SKY_H[i]], B = SKY[SKY_H[i + 1]], k = clamp((hour - SKY_H[i]) / (SKY_H[i + 1] - SKY_H[i]), 0, 1), mix = (n, out) => out.copy(this.a.set(A[n])).lerp(this.b.set(B[n]), k);
    mix(0, this.u.top.value); mix(1, this.u.hor.value); mix(2, this.u.sunC.value); mix(2, this.light.color); this.light.intensity = lerp(A[3], B[3], k) * .68; mix(4, this.hemi.color); mix(5, this.hemi.groundColor); this.hemi.intensity = lerp(A[6], B[6], k); this.weather(wx); this.fog.color.copy(this.u.hor.value).lerp(this.u.top.value, .12);
    const day = hour > 5.6 && hour < 19.4, q = day ? (hour - 5.6) / 13.8 * Math.PI : .9, el = day ? Math.max(Math.sin(q), .16) : .75, s = this.u.sun.value.set(day ? Math.cos(q) * .95 : .5, el, .36).normalize(); // rises in the east, sets in the west
    this.u.night.value = city ? city.night : 0; this.u.t.value = t; if (wx) { const g = wx.s, z = this.u.haze.value, lum = .3 * this.fog.color.r + .6 * this.fog.color.g + .1 * this.fog.color.b, m = clamp(g.m * 1.05 - .12 + g.r * .35, 0, 1), k = Math.max(m, g.d); this.a.setRGB(lum, lum * 1.01, lum * 1.03).lerp(this.b.setRGB(lum * 1.22, lum * .93, lum * .62), g.d / (g.d + m + .01)); this.fog.color.lerp(this.a, k * .85); z.set(this.fog.color.r, this.fog.color.g, this.fog.color.b, k * .95); }
    // move the shadow window in whole texels so edges do not shimmer
    const f = this.v.copy(focus), L = this.light, px = this.span * 2 / L.shadow.mapSize.x; this.m.lookAt(s, Sky.o, Sky.up); f.applyMatrix4(Sky.inv.copy(this.m).invert()); f.x = Math.round(f.x / px) * px; f.y = Math.round(f.y / px) * px; f.applyMatrix4(this.m); L.position.copy(f).addScaledVector(s, 420); L.target.position.copy(f); this.mesh.position.set(focus.x, 0, focus.z);
    const ek = wx ? wx.s.c * 1.2 + wx.s.d * .8 + wx.s.m * .5 + wx.s.s * .4 : 0; if (Math.abs(hour - this.envH) > .3 || Math.abs(ek - this.envK) > .12) { this.envH = hour; this.envK = ek; const old = this.env; this.env = this.pm.fromScene(this.envScene, 0, .1, 100); this.scene.environment = this.env.texture; if (old) old.dispose(); }
    if (city && city.waterMat) { const w = city.waterMat.uniforms; w.sky.value.copy(this.u.hor.value); w.top.value.copy(this.u.top.value); w.sun.value.copy(s); w.sunC.value.copy(this.light.color).multiplyScalar(Math.min(L.intensity * .5, 1.6)); w.t.value = t; }
  }
  // clouds take the sun away and grey the sky; mist, rain and dust shorten the view
  weather(wx) {
    if (!wx) return; const s = wx.s, u = this.u, cl = clamp((s.c - .3) / .65, 0, 1), grey = c => { const l = .3 * c.r + .59 * c.g + .11 * c.b; c.lerp(this.b.setRGB(l * .97, l, l * 1.04), cl * .72).multiplyScalar(1 - .2 * cl - .3 * s.s); }; u.cov.value = s.c; grey(u.top.value); grey(u.hor.value); this.light.intensity *= (1 - .88 * cl) * (1 - .35 * s.d); grey(this.hemi.color); this.hemi.intensity *= 1 + .55 * cl - .3 * s.s; if (s.d > .02) { this.light.color.lerp(this.b.setRGB(1, .72, .42), s.d * .5); this.hemi.color.lerp(this.b.setRGB(1, .82, .6), s.d * .4); }
    const f = WU.uFlash.value; this.hemi.intensity += f * 1.5; if (f > .01) this.hemi.color.lerp(this.b.setRGB(.75, .84, 1), Math.min(1, f)); const far = lerp(lerp(lerp(2600, 1700, cl), 520, clamp(s.r * .9 + s.s * .2, 0, 1)), 330, clamp((s.m - .3) / .7, 0, 1) * .95), d = lerp(far, Math.min(far, 460), s.d); this.fog.far = d; this.fog.near = d * .075;
  }
}
Sky.o = new THREE.Vector3(); Sky.up = new THREE.Vector3(0, 1, 0); Sky.inv = new THREE.Matrix4();
