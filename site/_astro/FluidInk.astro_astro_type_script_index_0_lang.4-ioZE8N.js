const H=`
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`,V=`
precision mediump float;
uniform vec2 u_res;
uniform float u_time;
uniform vec3 u_tint;
uniform vec3 u_bg;
uniform float u_light;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.02;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / min(u_res.x, u_res.y);
  float t = u_time * 0.075;
  vec2 q = vec2(fbm(uv * 1.4 + t), fbm(uv * 1.4 + vec2(5.2, 1.3) - t * 0.8));
  vec2 r = vec2(fbm(uv * 1.6 + 2.2 * q + vec2(1.7, 9.2)), fbm(uv * 1.6 + 2.2 * q + vec2(8.3, 2.8)));
  float f = fbm(uv * 1.35 + 1.8 * r);

  float edgeMask = smoothstep(1.25, 0.15, length(uv * vec2(0.8, 1.0)));
  float ink = smoothstep(0.28, 0.82, f) * edgeMask;

  float strength = mix(0.22, 0.16, u_light);
  vec3 col = mix(u_bg, u_tint, ink * strength);
  float rib = smoothstep(0.62, 0.78, f) * (1.0 - smoothstep(0.78, 0.92, f)) * edgeMask;
  col = mix(col, mix(u_tint, vec3(1.0), 0.15 * (1.0 - u_light)), rib * mix(0.14, 0.10, u_light));
  gl_FragColor = vec4(col, 1.0);
}`;function T(t){const r=t.replace("#","").trim();return r.length===6?[parseInt(r.slice(0,2),16)/255,parseInt(r.slice(2,4),16)/255,parseInt(r.slice(4,6),16)/255]:[.96,.42,.21]}function D(t,r){const e=t.getContext("webgl",{alpha:!1,antialias:!1,powerPreference:"low-power"});if(!e)return;const p=(i,a)=>{const c=e.createShader(i);return c?(e.shaderSource(c,a),e.compileShader(c),e.getShaderParameter(c,e.COMPILE_STATUS)?c:null):null},_=p(e.VERTEX_SHADER,H),b=p(e.FRAGMENT_SHADER,V);if(!_||!b)return;const o=e.createProgram();if(e.attachShader(o,_),e.attachShader(o,b),e.linkProgram(o),!e.getProgramParameter(o,e.LINK_STATUS))return;e.useProgram(o);const P=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,P),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),e.STATIC_DRAW);const w=e.getAttribLocation(o,"a_pos");e.enableVertexAttribArray(w),e.vertexAttribPointer(w,2,e.FLOAT,!1,0,0);const M=e.getUniformLocation(o,"u_res"),q=e.getUniformLocation(o,"u_time"),k=e.getUniformLocation(o,"u_tint"),I=e.getUniformLocation(o,"u_bg"),C=e.getUniformLocation(o,"u_light"),d=window.matchMedia("(prefers-reduced-motion: reduce)").matches,A=!!window.__orionPerf?.lite,F=A?.34:.5,U=A?48:31,h=document.querySelector("[data-hero]");let S=400,s=!1,n=null,x=1.8,u=0;const E=()=>{t.width=Math.max(2,Math.round(window.innerWidth*F)),t.height=Math.max(2,Math.round(window.innerHeight*F)),e.viewport(0,0,t.width,t.height),S=h?h.offsetTop+h.offsetHeight*.55:400},m=()=>{const i=getComputedStyle(document.documentElement),a=document.documentElement.getAttribute("data-theme")==="light",c=i.getPropertyValue("--accent").trim()||"#F56A36",B=i.getPropertyValue("--bg").trim()||(a?"#F2EFE8":"#0B0B0C"),g=T(c),v=T(B);e.uniform3f(k,g[0],g[1],g[2]),e.uniform3f(I,v[0],v[1],v[2]),e.uniform1f(C,a?1:0)},l=()=>{e.uniform2f(M,t.width,t.height),e.uniform1f(q,x),e.drawArrays(e.TRIANGLE_STRIP,0,4)};function f(i){if(n=null,!(!s||document.hidden)){if(u){const a=i-u;if(a<U){n=requestAnimationFrame(f);return}x+=Math.min(.05,a/1e3)}u=i,l(),d||(n=requestAnimationFrame(f))}}function y(){const i=window.scrollY>S;r.classList.toggle("is-visible",i),i&&!s?(s=!0,m(),l(),!d&&n===null&&(u=0,n=requestAnimationFrame(f))):!i&&s&&(s=!1,n!==null&&(cancelAnimationFrame(n),n=null))}E(),m(),l(),y(),window.addEventListener("resize",()=>{E(),m(),l()},{passive:!0}),window.addEventListener("scroll",y,{passive:!0}),document.addEventListener("visibilitychange",()=>{!document.hidden&&s&&!d&&n===null&&(u=0,n=requestAnimationFrame(f))}),new MutationObserver(()=>{m(),l()}).observe(document.documentElement,{attributes:!0,attributeFilter:["data-theme","data-skin","data-accent"]})}const L=document.querySelector("[data-fluid-layer]"),R=document.querySelector("[data-fluid-canvas]");if(L&&R){const t=()=>D(R,L),r=window;r.requestIdleCallback?r.requestIdleCallback(t,{timeout:2500}):window.setTimeout(t,1200)}
