// The camera's film: soft contact shadows, glow around lights, colour grading. Phones skip it and draw straight to the screen.
'use strict';
class Film {
  constructor(R, low) {
    this.R = R; this.on = !low && R.capabilities.isWebGL2; this.exposure = .6; R.toneMapping = this.on ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping; R.toneMappingExposure = this.exposure; R.outputEncoding = this.on ? THREE.LinearEncoding : THREE.sRGBEncoding; if (!this.on) return;
    const half = { type: THREE.HalfFloatType, depthBuffer: false }; this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.ao = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.b = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(4, 4, half));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad);
    const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', M = (uniforms, fs) => new THREE.ShaderMaterial({ uniforms, vertexShader: vs, fragmentShader: 'varying vec2 u;\n' + fs, depthTest: false, depthWrite: false, toneMapped: false }), v = x => ({ value: x });
    this.mAO = M({ d: v(this.main.depthTexture), px: v(new THREE.Vector2()), near: v(.25), far: v(1), k: v(new THREE.Vector2()) }, `uniform sampler2D d;uniform vec2 px,k;uniform float near,far;
float Z(vec2 p){float z=texture2D(d,p).r;return near*far/(far-z*(far-near));}vec3 P(vec2 p){float z=Z(p);return vec3((p*2.-1.)*k*z,z);}
void main(){vec3 c=P(u);if(c.z>240.){gl_FragColor=vec4(1.);return;}vec3 r=P(u+vec2(px.x,0.)),l=P(u-vec2(px.x,0.)),t=P(u+vec2(0.,px.y)),b=P(u-vec2(0.,px.y));vec3 dx=abs(r.z-c.z)<abs(c.z-l.z)?r-c:c-l,dy=abs(t.z-c.z)<abs(c.z-b.z)?t-c:c-b;vec3 n=normalize(cross(dy,dx));if(n.z>0.)n=-n;
float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283,o=0.;float R=mix(.9,2.6,smoothstep(8.,90.,c.z));for(int i=0;i<12;i++){float f=(float(i)+.5)/12.,g=a+float(i)*2.4;vec2 q=u+vec2(cos(g),sin(g))*sqrt(f)*R/(c.z*k*2.);vec3 s=P(q)-c;float L=length(s);o+=max(0.,dot(s/max(L,1e-3),n)-.08)*smoothstep(R*1.6,R*.2,L);}
gl_FragColor=vec4(vec3(mix(clamp(1.-o/12.*2.3,0.,1.),1.,smoothstep(150.,240.,c.z))),1.);}`);
    this.mDown = M({ t: v(null), px: v(new THREE.Vector2()), th: v(1) }, 'uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++)c+=min(texture2D(t,u+px*vec2(i<2?-1.:1.,mod(float(i),2.)<.5?-1.:1.)).rgb,vec3(24.));c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(th>0.?c*smoothstep(th,th*2.4,l):c,1.);}');
    this.mBlur = M({ t: v(null), dir: v(new THREE.Vector2()) }, 'uniform sampler2D t;uniform vec2 dir;void main(){vec3 c=texture2D(t,u).rgb*.19;float w[4];w[0]=.17;w[1]=.12;w[2]=.075;w[3]=.04;for(int i=0;i<4;i++){vec2 o=dir*(float(i)+1.)*1.35;c+=(texture2D(t,u+o).rgb+texture2D(t,u-o).rgb)*w[i];}gl_FragColor=vec4(c,1.);}');
    this.mOut = M({ t: v(this.main.texture), ao: v(this.ao.texture), b1: v(null), b2: v(null), px: v(new THREE.Vector2()), ex: v(1), n: v(0), T: v(0) }, `uniform sampler2D t,ao,b1,b2;uniform vec2 px;uniform float ex,n,T;
vec3 aces(vec3 x){x*=ex;mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(b*x,0.,1.);}
void main(){vec3 c=texture2D(t,u).rgb;float o=0.;for(int x=-1;x<3;x++)for(int y=-1;y<3;y++)o+=texture2D(ao,u+vec2(float(x)-.5,float(y)-.5)*px).r;o/=16.;float l=dot(c,vec3(.3,.6,.1));c*=mix(o,1.,smoothstep(1.2,4.,l)*.7);c+=texture2D(b1,u).rgb*.16+texture2D(b2,u).rgb*(.1+.12*n);
c=aces(c/.6);float g=dot(c,vec3(.3,.59,.11));c=mix(vec3(g),c,1.24);c=mix(c,c*vec3(1.03,1.,.96)+vec3(0.,.003,.008),.8);vec2 q=u-.5;c*=1.-dot(q,q)*.42;c=mix(12.92*c,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));c+=(fract(sin(dot(gl_FragCoord.xy+T,vec2(12.9898,78.233)))*43758.5453)-.5)/200.;gl_FragColor=vec4(c,1.);}`);
  }
  // slow computers drop the extra passes and draw straight to the screen
  off() { this.on = false; this.R.toneMapping = THREE.ACESFilmicToneMapping; this.R.outputEncoding = THREE.sRGBEncoding; for (const t of [this.main, this.ao, ...this.b]) t.dispose(); }
  size(w, h) { if (!this.on) return; w = Math.max(2, Math.floor(w)); h = Math.max(2, Math.floor(h)); this.w = w; this.h = h; this.main.setSize(w, h); this.ao.setSize(w >> 1, h >> 1); this.b[0].setSize(w >> 2, h >> 2); this.b[1].setSize(w >> 2, h >> 2); this.b[2].setSize(w >> 4, h >> 4); this.b[3].setSize(w >> 4, h >> 4); }
  pass(m, to) { this.quad.material = m; this.R.setRenderTarget(to); this.R.render(this.sc, this.cam); }
  render(scene, cam, night, T) {
    const R = this.R; if (!this.on) { R.setRenderTarget(null); R.render(scene, cam); return; } R.setRenderTarget(this.main); R.render(scene, cam); const U = m => m.uniforms, { w, h } = this, tan = Math.tan(cam.fov * Math.PI / 360); R.shadowMap.autoUpdate = false;
    let a = U(this.mAO); a.px.value.set(1 / w, 1 / h); a.near.value = cam.near; a.far.value = cam.far; a.k.value.set(tan * cam.aspect, tan); this.pass(this.mAO, this.ao); a = U(this.mDown); a.t.value = this.main.texture; a.px.value.set(1 / w, 1 / h); a.th.value = lerp(1.7, .8, night); this.pass(this.mDown, this.b[0]);
    const blur = (x, y, s) => { const q = U(this.mBlur); for (let i = 0; i < 2; i++) { q.t.value = this.b[x].texture; q.dir.value.set(s / w, 0); this.pass(this.mBlur, this.b[y]); q.t.value = this.b[y].texture; q.dir.value.set(0, s / h); this.pass(this.mBlur, this.b[x]); } }; blur(0, 1, 4); a.t.value = this.b[0].texture; a.px.value.set(4 / w, 4 / h); a.th.value = 0; this.pass(this.mDown, this.b[2]); blur(2, 3, 16);
    a = U(this.mOut); a.b1.value = this.b[0].texture; a.b2.value = this.b[2].texture; a.px.value.set(2 / w, 2 / h); a.ex.value = this.exposure; a.n.value = night; a.T.value = T % 10; this.pass(this.mOut, null); R.shadowMap.autoUpdate = true;
  }
}
