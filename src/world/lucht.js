// Hemel, maan, wolken, water, mist en de kleuren van dag en nacht.
import * as THREE from 'three';
import { gloedTex, maakRng, lerp, fbm } from './util.js';
import { beekZ } from './land.js';

const K = (s) => new THREE.Color(s);
// Tijdstippen: 0 nacht, 1 dageraad, 2 dag, 3 schemer. Daartussen wordt gemengd.
export const TIJDEN = {
  nacht: { boven: K('#0a1236'), midden: K('#26397a'), onder: K('#5b6cae'), mist: K('#26356e'), mistd: 0.0088, licht: K('#9db8ff'), sterk: 2.5, hemel: K('#4a63b8'), bodem: K('#2b2a4a'), omg: 1.35, rand: K('#2a3f8a'), nacht: 1, zon: [-32, 44, 16], water: K('#16265c'), glans: K('#c7d8ff'), bel: 1.12, laag: 0 },
  rood: { boven: K('#160a22'), midden: K('#4a1c3c'), onder: K('#8a3548'), mist: K('#40203c'), mistd: 0.0102, licht: K('#ff9a86'), sterk: 2.1, hemel: K('#7a4470'), bodem: K('#33203a'), omg: 1.2, rand: K('#8a2f3f'), nacht: 1, zon: [-32, 44, 16], water: K('#33183c'), glans: K('#ff9c8a'), bel: 1.12, laag: 0 },
  // Voor de plattegrond in de terugblik: een heldere maannacht, met weinig mist omdat de camera hoog hangt.
  kaart: { boven: K('#0a1236'), midden: K('#26397a'), onder: K('#5b6cae'), mist: K('#26356e'), mistd: 0.0036, licht: K('#b4c8ff'), sterk: 3.3, hemel: K('#5f78cc'), bodem: K('#33325a'), omg: 1.7, rand: K('#2a3f8a'), nacht: 0.92, zon: [-32, 44, 16], water: K('#1b2f72'), glans: K('#c7d8ff'), bel: 1.2, laag: 0 },
  dageraad: { boven: K('#2f62b8'), midden: K('#ee8f92'), onder: K('#ffc46a'), mist: K('#b98a9c'), mistd: 0.0058, licht: K('#ffb06a'), sterk: 3.5, hemel: K('#8f97ea'), bodem: K('#7a4f5c'), omg: 1.45, rand: K('#ff9a5c'), nacht: 0.12, zon: [34, 20, 30], water: K('#6b6fae'), glans: K('#ffd29a'), bel: 1.06, laag: 1 },
  dag: { boven: K('#1261c9'), midden: K('#5fb2f2'), onder: K('#d8efff'), mist: K('#79aee0'), mistd: 0.0042, licht: K('#ffd58a'), sterk: 4.0, hemel: K('#7fb0ff'), bodem: K('#6f7a3c'), omg: 1.1, rand: K('#8fb4d8'), nacht: 0, zon: [-20, 38, 34], water: K('#2f86b8'), glans: K('#ffffff'), bel: 1.0, laag: 0 },
  schemer: { boven: K('#22356f'), midden: K('#8a6a94'), onder: K('#ffb070'), mist: K('#6f5f86'), mistd: 0.0078, licht: K('#ffab70'), sterk: 3.2, hemel: K('#8d93cc'), bodem: K('#5f4a50'), omg: 1.35, rand: K('#a8604f'), nacht: 0.5, zon: [-46, 15, 18], water: K('#5a4a78'), glans: K('#ffb98a'), bel: 1.05, laag: 0 },
};
const RUIS = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vr(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vr(p); p=p*2.03+17.; a*=.5; } return s; }`;

export const MAAN = new THREE.Vector3(-0.25, 0.142, -1).normalize();
// De opkomende zon staat, net als de maan, waar de camera kijkt: zo is er altijd een groot licht achter het dorp.
export const OCHTENDZON = new THREE.Vector3(0.17, 0.115, -1).normalize();

export function maakLucht(scene) {
  const u = { boven: { value: K('#000') }, midden: { value: K('#000') }, onder: { value: K('#000') }, nacht: { value: 1 }, t: { value: 0 }, maan: { value: MAAN.clone() }, maankl: { value: K('#fff2d0') }, bloed: { value: 0 }, oog: { value: 0 }, zon: { value: new THREE.Vector3() }, laag: { value: 0 }, zl: { value: OCHTENDZON.clone() } };
  const koepel = new THREE.Mesh(new THREE.SphereGeometry(320, 40, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 boven,midden,onder,maan,maankl,zon,zl; uniform float nacht,t,bloed,laag; ${RUIS}
    void main(){
      vec3 n=normalize(d); float y=n.y; vec2 az=vec2(atan(n.x,-n.z),asin(clamp(y,-1.,1.)));
      vec3 c=mix(onder,midden,smoothstep(-.02,.2,y)); c=mix(c,boven,smoothstep(.14,.62,y));
      // sterren in drie lagen, met flonkering
      float st=0.; vec3 sk=vec3(0.);
      for(int i=0;i<3;i++){ float s=70.+float(i)*55.; vec2 p=az*s; vec2 g=floor(p); float h=h21(g+float(i)*7.); vec2 o=vec2(h21(g+3.1),h21(g+9.7))*.7+.15; float dd=length(fract(p)-o);
        float a=step(.90-float(i)*.03,h)*smoothstep(.17,.0,dd)*(.55+.45*sin(t*(1.+h*3.)+h*90.)); sk+=a*mix(vec3(.75,.85,1.),vec3(1.,.88,.7),h21(g+5.))*(1.7-float(i)*.45); }
      float mw=fb(az*vec2(3.,5.)+vec2(az.y*2.,0.))*smoothstep(.5,.0,abs(az.y-.62-az.x*.33));
      c+=nacht*nacht*smoothstep(.03,.25,y)*(sk*1.25+mw*mw*vec3(.42,.42,.75)*1.1);
      // af en toe een vallende ster
      float sl=floor(t/8.), s1=fract(t/8.)*8.; vec2 s0=vec2(h21(vec2(sl,3.))*1.3-.65,.36+h21(vec2(sl,8.))*.2), dr=normalize(vec2(h21(vec2(sl,5.))>.5?1.:-1.,-.42)), qs=az-(s0+dr*s1*.62); float al=-dot(qs,dr), dw=length(qs+dr*al);
      c+=nacht*nacht*step(s1,1.05)*step(0.,al)*exp(-al*11.)*smoothstep(.0034,.0,dw)*sin(clamp(s1/1.05,0.,1.)*3.1416)*vec3(1.5,1.6,1.9);
      // maan met kraters en halo
      float m=acos(clamp(dot(n,maan),-1.,1.)); float R=.062; vec3 rx=normalize(cross(maan,vec3(0,1,0))),ry=cross(rx,maan); vec2 q=vec2(dot(n,rx),dot(n,ry))/R;
      float schijf=smoothstep(R,R*.965,m);
      float kr=fb(q*1.6+3.)*.6+.4*fb(q*4.+9.); float vlek=smoothstep(.42,.62,kr); float bolr=sqrt(max(0.,1.-dot(q,q)));
      vec3 mk=mix(maankl,vec3(1.,.36,.26),bloed); vec3 mc=mk*(.98-vlek*.36)*(.66+.34*bolr)*1.02;
      float zicht=smoothstep(.1,.6,nacht)*(1.-smoothstep(.0,.6,laag));
      c+=mk*zicht*(1.-bloed*.45)*(exp(-max(m-R,0.)*16.)*.3+exp(-max(m-R,0.)*4.2)*.13);
      c=mix(c,mc,schijf*zicht);
      // zon
      float za=max(dot(n,normalize(zon)),0.); c+=(1.-zicht)*(1.-laag)*vec3(1.,.8,.5)*(pow(za,60.)*.5+pow(za,6.)*.2);
      // de lage ochtendzon: een grote warme schijf met een gloed over de halve hemel
      float zm=acos(clamp(dot(n,zl),-1.,1.)); c+=laag*(vec3(1.,.62,.28)*exp(-max(zm-.055,0.)*5.)*.3+vec3(1.,.76,.42)*exp(-max(zm-.055,0.)*24.)*.35); c=mix(c,vec3(1.,.93,.74)*1.12,laag*smoothstep(.058,.054,zm));
      // stapelwolken overdag: volle toppen, blauwe buiken
      float dg=(1.-smoothstep(0.,.35,nacht))*(1.-laag*.55); if(dg>.01){ vec2 cp=vec2(az.x*2.6+t*.008,y*6.2); float k0=fb(cp+fb(cp*2.1)*.55), k1=fb(cp+vec2(-.16,.3)+fb((cp+vec2(-.16,.3))*2.1)*.55); float cm=smoothstep(.385,.45,k0-abs(y-.19)*.34)*smoothstep(.03,.1,y); vec3 ck=mix(mix(midden,vec3(.72,.8,.95),.65),mix(vec3(1.),onder,laag*.7)*1.06,smoothstep(-.07,.13,k0-k1)); c=mix(c,ck,cm*dg*.95); }
      // wolkenslierten, aan de maankant verlicht
      vec2 wp=vec2(az.x*2.2+t*.006,y*9.); float w=fb(wp+fb(wp*1.7+t*.01)*1.3); float wm=smoothstep(mix(.42,.5,nacht),mix(.66,.82,nacht),w)*smoothstep(.02,.14,y)*smoothstep(.75,.3,y);
      vec3 wk=mix(mix(midden,onder,.55)*1.12,vec3(1.,.97,.92),(1.-nacht)*.55)+mk*zicht*exp(-m*3.2)*.55+vec3(1.,.55,.3)*laag*exp(-zm*2.2)*.6;
      c=mix(c,wk,wm*mix(.35+laag*.4,.62,nacht)*(1.-schijf*zicht*.45));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }` }));
  koepel.renderOrder = -10; scene.add(koepel);

  // Verre bergruggen als papieren lagen.
  const ruggen = [];
  [[150, 9, '#1'], [190, 16, '#2'], [235, 27, '#3']].forEach(([r, h], i) => {
    const n = 150, g = new THREE.BufferGeometry(), p = [], id = [];
    for (let j = 0; j <= n; j++) { const a = (j / n - 0.5) * 4.2, y = h * (0.35 + 0.85 * fbm(j * 0.085 + i * 40, i * 9, 4)) + (i < 1 ? (j % 2) * 0.9 : 0); p.push(Math.sin(a) * r, -12, -Math.cos(a) * r, Math.sin(a) * r, y, -Math.cos(a) * r); if (j < n) id.push(j * 2, j * 2 + 2, j * 2 + 1, j * 2 + 1, j * 2 + 2, j * 2 + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id);
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, fog: false, uniforms: { a: { value: K('#000') }, b: { value: K('#000') } }, vertexShader: 'varying float y; void main(){ y=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform vec3 a,b; varying float y; void main(){ gl_FragColor=vec4(mix(b,a,smoothstep(2.,${h.toFixed(1)}*.95,y)),1.);\n#include <colorspace_fragment>\n}` });
    const mesh = new THREE.Mesh(g, m); mesh.renderOrder = -9 - i * 0 + (2 - i) * 0.1; scene.add(mesh); ruggen.push(m);
  });

  const zon = new THREE.DirectionalLight('#fff', 2); zon.castShadow = true; zon.shadow.mapSize.set(2048, 2048);
  Object.assign(zon.shadow.camera, { left: -48, right: 48, top: 42, bottom: -36, near: 1, far: 160 }); zon.shadow.bias = -0.0009; zon.shadow.normalBias = 0.13; zon.shadow.radius = 3; scene.add(zon, zon.target);
  const hemel = new THREE.HemisphereLight('#fff', '#000', 1); scene.add(hemel);
  scene.fog = new THREE.FogExp2('#000', 0.01);

  // Water
  const wu = { t: { value: 0 }, water: { value: K('#000') }, glans: { value: K('#fff') }, lucht: { value: K('#000') }, mist: { value: K('#000') }, mistd: { value: 0.01 }, zon: { value: new THREE.Vector3() }, nacht: { value: 1 } };
  const wg = new THREE.PlaneGeometry(1, 1, 160, 8), wp = wg.attributes.position, uvs = wg.attributes.uv;
  for (let i = 0; i < wp.count; i++) { const x = wp.getX(i) * 260, b = wp.getY(i); wp.setXYZ(i, x, -0.62, beekZ(x) - b * 7.4); uvs.setXY(i, x, b * 7.4); }
  const water = new THREE.Mesh(wg, new THREE.ShaderMaterial({ transparent: true, uniforms: wu,
    vertexShader: 'varying vec3 w; varying vec2 k; void main(){ k=uv; vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }',
    fragmentShader: `varying vec3 w; varying vec2 k; uniform float t,mistd,nacht; uniform vec3 water,glans,lucht,mist,zon; ${RUIS}
    float gf(vec2 p){ return fb(vec2(p.x*.55-t*.35,p.y*1.5)+fb(p*.9+t*.12)*.8); }
    void main(){
      vec2 p=k; float e=.12; float h=gf(p); vec3 n=normalize(vec3((h-gf(p+vec2(e,0)))*1.3,1.,(gf(p+vec2(0,e))-h)*1.3));
      vec3 v=normalize(cameraPosition-w); float f=.06+.94*pow(1.-max(dot(n,v),0.),3.2);
      vec3 c=mix(water*(.7+h*.6),lucht*mix(1.,.72,smoothstep(0.,.4,nacht)),f*mix(.72,.36,nacht));
      vec3 r=reflect(-v,n); float g=pow(max(dot(r,normalize(zon)),0.),26.); c+=glans*g*mix(1.,.3,nacht);
      float ri=smoothstep(.6,.66,fb(vec2(p.x*.5-t*.5,p.y*3.2)+7.)); c+=glans*ri*mix(.13,.05,nacht);
      // schuim langs de oevers en om de stenen
      float o=abs(p.y)/2.05+ (fb(vec2(p.x*1.4-t*.3,p.y*2.))-.5)*.32; c=mix(c,mix(water,glans,.55),smoothstep(.86,1.,o)*mix(.5,.25,nacht));
      // warm lantaarnlicht bij de brug
      float lb=exp(-abs(abs(w.x-3.5)-2.2)*.9)*exp(-abs(abs(k.y)-1.6)*.35); c+=vec3(1.,.5,.16)*lb*nacht*(.25+1.1*smoothstep(.45,.62,gf(p*1.8)))*.75;
      // de verlichte huizen spiegelen in lange warme strepen
      float hs=smoothstep(.35,.8,vr(vec2(w.x*.75+3.,1.7)))*exp(-w.x*w.x*.004)*smoothstep(-6.8,-1.,-abs(k.y)*1.6); c+=vec3(1.,.5,.2)*hs*nacht*smoothstep(.42,.7,gf(vec2(p.x*2.2,p.y*.7)))*.5;
      float d=length(cameraPosition-w); c=mix(c,mist,1.-exp(-mistd*mistd*d*d));
      gl_FragColor=vec4(c,.94);
      #include <colorspace_fragment>
    }` })); scene.add(water);

  // Mistflarden: grote zachte vlekken die langzaam drijven.
  const flarden = [], rng = maakRng(3), mt = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'), im = x.createImageData(256, 128); for (let j = 0; j < 128; j++) for (let i = 0; i < 256; i++) { const dx = (i - 128) / 128, dy = (j - 64) / 64, r = Math.max(0, 1 - Math.hypot(dx, dy)), a = Math.pow(r, 1.3) * (0.25 + fbm(i * 0.025, j * 0.05, 4) * 1.2); im.data.set([255, 255, 255, Math.min(255, a * 210)], (j * 256 + i) * 4); } x.putImageData(im, 0, 0); return new THREE.CanvasTexture(c); })();
  const mm = new THREE.SpriteMaterial({ map: mt, transparent: true, depthWrite: false, fog: false, opacity: 0.2 });
  for (let i = 0; i < 34; i++) { const s = new THREE.Sprite(mm.clone()); const voor = i < 12, x = (rng() - 0.5) * 110, z = voor ? beekZ(x) + (rng() - 0.5) * 4 : -26 - rng() * 50; s.position.set(x, voor ? 0.4 : 2 + rng() * 6, z); const w = voor ? 13 + rng() * 9 : 26 + rng() * 26; s.scale.set(w, w * (voor ? 0.17 : 0.24), 1); s.userData = { x, v: 0.25 + rng() * 0.5, a: voor ? 0.55 : 0.8, f: rng() * 6 }; scene.add(s); flarden.push(s); }

  const nu = {}; for (const k in TIJDEN.nacht) nu[k] = TIJDEN.nacht[k].clone ? TIJDEN.nacht[k].clone() : Array.isArray(TIJDEN.nacht[k]) ? TIJDEN.nacht[k].slice() : TIJDEN.nacht[k];
  return {
    nu, zon, hemel, water, u,
    meng(a, b, t) { const A = TIJDEN[a], B = TIJDEN[b]; for (const k in A) { if (A[k].isColor) nu[k].copy(A[k]).lerp(B[k], t); else if (Array.isArray(A[k])) A[k].forEach((v, i) => (nu[k][i] = lerp(v, B[k][i], t))); else nu[k] = lerp(A[k], B[k], t); } },
    pas(scene, t, renderer, rand) {
      u.boven.value.copy(nu.boven); u.midden.value.copy(nu.midden); u.onder.value.copy(nu.onder); u.nacht.value = nu.nacht; u.laag.value = nu.laag; u.t.value = t; u.zon.value.set(...nu.zon);
      ruggen.forEach((m, i) => { m.uniforms.a.value.copy(nu.mist).lerp(nu.midden, 0.18 + i * 0.27).multiplyScalar(0.72 + i * 0.13); m.uniforms.b.value.copy(nu.mist).lerp(nu.onder, 0.35 + i * 0.15); });
      zon.color.copy(nu.licht); zon.intensity = nu.sterk; zon.position.set(...nu.zon); zon.target.position.set(0, 0, -4);
      hemel.color.copy(nu.hemel); hemel.groundColor.copy(nu.bodem); hemel.intensity = nu.omg;
      scene.fog.color.copy(nu.mist); scene.fog.density = nu.mistd; rand.copy(nu.rand).multiplyScalar(0.55); renderer.toneMappingExposure = nu.bel;
      wu.t.value = t; wu.water.value.copy(nu.water); wu.glans.value.copy(nu.glans); wu.lucht.value.copy(nu.midden).lerp(nu.onder, 0.4); wu.mist.value.copy(nu.mist); wu.mistd.value = nu.mistd; wu.nacht.value = nu.nacht;
      if (nu.nacht > 0.8) wu.zon.value.copy(MAAN); else if (nu.laag > 0.5) wu.zon.value.copy(OCHTENDZON); else wu.zon.value.set(...nu.zon);
      for (const s of flarden) { const q = s.userData; let x = q.x + t * q.v; x = ((x + 60) % 120 + 120) % 120 - 60; s.position.x = x; s.material.opacity = q.a * (0.16 + 0.2 * nu.nacht) * Math.min(1, (60 - Math.abs(x)) / 14) * (0.75 + 0.25 * Math.sin(t * 0.3 + q.f)); s.material.color.copy(nu.mist).lerp(nu.onder, 0.6); }
    },
  };
}
export { gloedTex };
