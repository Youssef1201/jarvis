export const VERT = /* glsl */`
precision highp float; precision highp int;
in uvec3 position; in vec3 normal; in uint sid; in vec4 w; in vec2 w2;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform vec3 uMin; uniform float uSpan; uniform int uBase; uniform int uPasse; uniform float uTemps;
uniform sampler2D tEtat, tPlus, tBoite, tCentre;
uniform bool uBouge; uniform vec4 uPiv[20]; uniform vec3 uAxe[20];
out vec3 vN; out vec3 vV; out vec3 vP; flat out vec4 vEtat; flat out vec4 vPlus; flat out vec4 vBoite; flat out int vId;
vec3 rot(vec3 p, vec3 k, float a){ float c=cos(a), s=sin(a); return p*c + cross(k,p)*s + k*dot(k,p)*(1.-c); }
void joint(inout vec3 p, inout vec3 n, int j, float q){ float a = uPiv[j].w*q; if(abs(a)<1e-4) return; p = uPiv[j].xyz + rot(p-uPiv[j].xyz, uAxe[j], a); n = rot(n, uAxe[j], a); }
void main(){
  int id = uBase + int(sid); ivec2 uv = ivec2(id & 63, id >> 6);
  vEtat = texelFetch(tEtat, uv, 0); vPlus = texelFetch(tPlus, uv, 0); vBoite = texelFetch(tBoite, uv, 0); vId = id;
  vec3 p = uMin + vec3(position)/65535.*uSpan; vec3 n = normal; vP = p;
  if (vPlus.z != 1.) { vec3 c = texelFetch(tCentre, uv, 0).xyz; p = c + (p-c)*vPlus.z; }
  if (uBouge && w2.y > 0.) {
    int m = int(w2.y*255.+.5) - 1; int b = m*5; vec4 q = w;
    if ((m & 1) == 0) { joint(p,n,b+3,q.w); joint(p,n,b+2,q.z); joint(p,n,b+4,w2.x); joint(p,n,b+1,q.y); joint(p,n,b,q.x); }
    else { joint(p,n,b+2,q.z); joint(p,n,b+1,q.y); joint(p,n,b,q.x); }
  }
  p = vec3(p.x, p.z, -p.y); n = vec3(n.x, n.z, -n.y);
  vec4 mv = modelViewMatrix*vec4(p,1.); vN = mat3(modelViewMatrix)*n; vV = -mv.xyz;
  gl_Position = projectionMatrix*mv;
}`;

const TETE = /* glsl */`
precision highp float; precision highp int;
in vec3 vN; in vec3 vV; in vec3 vP; flat in vec4 vEtat; flat in vec4 vPlus; flat in vec4 vBoite; flat in int vId;
uniform float uTemps; uniform vec4 uCoupe; uniform float uGlow; uniform float uScan; uniform int uSys; out vec4 o;
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
void commun(){
  if (dot(uCoupe.xyz, vP) > uCoupe.w) discard;
  if (vPlus.w < 1. && vP.z < mix(vBoite.y, vBoite.x, vPlus.w)) discard;         // révélation proximal → distal
}
float flux(){ return vPlus.y > 0. ? pow(.5+.5*sin(vP.z*62. + uTemps*5.), 10.)*vPlus.y*(vBoite.z > -5. && vP.z < vBoite.z ? 0. : 1.) : 0.; }
vec3 teinte(){ vec3 c = vEtat.rgb; if (vBoite.z > -5.) { float d = smoothstep(vBoite.z+.004, vBoite.z-.004, vP.z); c = mix(c, vec3(.42,.16,.2), d); c += vec3(1.,.25,.2)*exp(-abs(vP.z-vBoite.z)*180.)*(.7+.3*sin(uTemps*6.)); } return c; }`;

export const FRAG_PLEIN = TETE + /* glsl */`
void main(){
  commun(); float op = clamp((vEtat.a-.5)*2.,0.,1.);
  if (op < .995 && h3(floor(vP*900.)) > op) discard;                             // apparition holographique
  vec3 V = normalize(vV); vec3 c = teinte();
  if (!gl_FrontFacing && uCoupe.w < 5.) { o = vec4(c*.62 + vec3(0.,.05,.09), 1.); return; }  // tranche
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  float k = max(dot(N, normalize(vec3(-.45,.7,.75))),0.), f = max(dot(N, normalize(vec3(.8,.1,.35))),0.), fr = pow(1.-max(dot(N,V),0.), 2.6);
  float sp = pow(max(dot(N, normalize(V+normalize(vec3(-.45,.7,.75)))),0.), 38.);
  vec3 col = c*(.2 + .78*k + .2*f) + sp*.16 + mix(vec3(.12,.62,1.), c, .25)*fr*.62;
  col += c*vPlus.x*(.32+.16*sin(uTemps*3.2)) + vec3(.55,.9,1.)*vPlus.x*fr*.8;
  col += (vec3(1.,.97,.8))*flux();
  float bord = op < .995 ? 1.-op : 0.; col += vec3(.1,.6,1.)*bord*.7;
  o = vec4(col, 1.);
}`;

export const FRAG_FANTOME = TETE + /* glsl */`
void main(){
  commun(); vec3 V = normalize(vV), N = normalize(vN); float nv = abs(dot(N,V));
  float fr = pow(1.-nv, 2.1); float a = min(vEtat.a, 1.-vEtat.a*.0)*2.;
  vec3 holo = mix(vec3(.10,.55,1.), vec3(.45,.92,1.), fr); vec3 c = mix(holo, teinte(), uSys==8 ? .1 : .42);
  float i = (.055 + fr*.95)*a;
  if (uSys==8) { float l = smoothstep(.35,.5,abs(fract(vP.z*150.)-.5)); i *= .5 + .75*l; float s = exp(-pow((vP.z-uScan)*26.,2.)); i += s*.32*a*(.3+fr); }
  i += vPlus.x*.25*(1.+.4*sin(uTemps*3.2)) + flux()*.8;
  o = vec4(c*i*uGlow, 1.);
}`;
export const FRAG_ID = TETE + /* glsl */`void main(){ commun(); if (vEtat.a < .5) discard; int i = vId+1; o = vec4(float(i&255)/255., float((i>>8)&255)/255., 0., 1.); }`;
