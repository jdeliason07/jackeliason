// Two backgrounds. createScene is the planning session's slow sunrise; createSky is the grille behind the home screen.
const calm = matchMedia('(prefers-reduced-motion: reduce)')

// One full-screen fragment shader. Returns {gl, at} with its uniforms, or nothing without WebGL.
function program(canvas, source, names) {
  const gl = canvas.getContext('webgl', {antialias: false, alpha: false})
  if (!gl) return {}
  const shader = (kind, text) => {
    const s = gl.createShader(kind)
    gl.shaderSource(s, text)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s))
    return s
  }
  const made = gl.createProgram()
  gl.attachShader(made, shader(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'))
  gl.attachShader(made, shader(gl.FRAGMENT_SHADER, source))
  gl.bindAttribLocation(made, 0, 'a')
  gl.linkProgram(made)
  gl.useProgram(made)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  return {gl, at: Object.fromEntries(names.map(k => [k, gl.getUniformLocation(made, k)]))}
}

/* ---------- the planning sunrise ---------- */

// Misty hills under the stars, painted in green. For any other color, C turns the greens into it and leaves
// the stars and the sunrise alone; V says how much.
const SCENE = `precision highp float;uniform vec2 R;uniform vec3 C;uniform float T,D,B,G,V;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float f(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(13.7,7.9);a*=.5;}return v;}
void main(){vec2 u=gl_FragCoord.xy/R.y;float w=R.x/R.y,x=(u.x-.5*w),y=u.y;
float up=clamp((y-.26)/.74,0.,1.);
vec3 top=mix(vec3(.013,.035,.026),vec3(.075,.205,.140),D),mid=mix(vec3(.030,.080,.055),vec3(.185,.360,.245),D),low=mix(vec3(.055,.135,.090),vec3(.900,.905,.660),D);
vec3 c=mix(low,mid,smoothstep(0.,.30,up));c=mix(c,top,smoothstep(.22,1.,up));
vec2 sun=vec2(0.,.17+.15*D);float d=length((vec2(x,y)-sun)*vec2(.82,1.));float lift=1.+.22*B+G*.9;
c+=vec3(1.,.93,.62)*exp(-d*mix(9.,4.6,D))*mix(.05,.62,D)*lift;c+=vec3(1.,.98,.86)*smoothstep(.062,.050,d)*smoothstep(.45,.8,D);
float ray=f(vec2(atan(x,y-sun.y+.02)*5.,T*.05));c+=vec3(.85,.90,.60)*pow(max(0.,ray-.42),1.5)*exp(-d*2.4)*D*(.5+G*1.1);
float cl=f(vec2(x*1.5+T*.012,y*5.5));c+=mix(vec3(.03,.06,.045),vec3(.42,.42,.27),D)*smoothstep(.48,.86,cl)*smoothstep(1.,.12,up)*(.35+.6*D);
vec2 g=vec2(u.x*46.,y*46.),id=floor(g);float s=h(id);vec2 q=fract(g)-.5-(vec2(h(id+3.),h(id+9.))-.5)*.6;
c+=vec3(.85,.95,.88)*step(.955,s)*smoothstep(.11,.0,length(q))*(.45+.55*sin(T*.9+s*80.))*smoothstep(.34,.62,y)*clamp(1.-D*2.1,0.,1.);
for(int i=0;i<4;i++){float k=float(i);float ridge=.335-k*.070+(.115-k*.018)*(f(vec2(x*(1.15+k*.75)+k*17.3+T*.0016*(k+1.),k*4.1))-.42)*1.7;
float e=1.5/R.y,m=smoothstep(ridge+e,ridge-e,y);
vec3 far=mix(vec3(.028,.075,.052),vec3(.420,.560,.390),D*(1.-k*.17)),near=vec3(.012,.036,.025);
vec3 hill=mix(far,near,k/3.);hill+=mix(vec3(0.),vec3(.62,.62,.36),D)*exp(-abs(x)*2.2)*(1.-k/3.2)*.24*lift;
hill+=mix(vec3(.012,.03,.02),vec3(.34,.42,.28),D)*smoothstep(ridge-.075,ridge-.13,y)*(1.-k/3.4)*.55;c=mix(c,hill,m);}
c+=(h(gl_FragCoord.xy+fract(T)*61.)-.5)*.022;float green=clamp((c.g-max(c.r,c.b))/max(c.g,.001)*4.,0.,1.);c.g*=1.-.07*V*(1.-green);c=mix(c,dot(c,vec3(.30,.59,.11))*C,green*V);gl_FragColor=vec4(c,1.);}`

export function createScene(canvas) {
  const {gl, at} = program(canvas, SCENE, ['R', 'C', 'T', 'D', 'B', 'G', 'V'])
  const {color} = document.documentElement.dataset
  const hot = getComputedStyle(document.documentElement).getPropertyValue('--hot').match(/\w\w/g).map(part => parseInt(part, 16) / 255)
  const light = 0.3 * hot[0] + 0.59 * hot[1] + 0.11 * hot[2]
  const tint = hot.map(part => 1 + (part / light - 1) * 0.72) // the color at an even brightness, a little softer
  const state = {light: 0, breath: 0, glow: 0}
  const aim = {light: 0, breath: 0, glow: 0}
  let raf = 0
  let last = 0
  let time = 12
  function draw() {
    if (!gl) return
    gl.uniform2f(at.R, canvas.width, canvas.height)
    gl.uniform3f(at.C, ...tint)
    gl.uniform1f(at.V, color === 'green' ? 0 : 1)
    gl.uniform1f(at.T, time)
    gl.uniform1f(at.D, state.light)
    gl.uniform1f(at.B, state.breath)
    gl.uniform1f(at.G, state.glow)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  function size() {
    const k = Math.min(devicePixelRatio || 1, 1.5) * 0.8
    canvas.width = innerWidth * k
    canvas.height = innerHeight * k
    gl?.viewport(0, 0, canvas.width, canvas.height)
    draw()
  }
  function frame(now) {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - last) / 1000 || 0)
    last = now
    if (!calm.matches) time += dt
    const go = (key, speed) => { state[key] += (aim[key] - state[key]) * (calm.matches ? 1 : 1 - Math.exp(-dt * speed)) }
    go('light', 0.35)
    go('breath', 1.4)
    go('glow', aim.glow > state.glow ? 1.6 : 0.9)
    draw()
  }
  size()
  addEventListener('resize', size)
  raf = requestAnimationFrame(frame)
  return {
    set: values => Object.assign(aim, values),
    stop() {
      cancelAnimationFrame(raf)
      removeEventListener('resize', size)
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}

/* ---------- the faceplate behind the home screen ---------- */

// A grille of drilled holes that open wider toward the Plan button, and under a finger or pointer.
// Finishing something sends a ring of color through them.
// N day, P how much of today is done, K the ring, S the button, H horizon height, A the color, M the pointer, V how strongly it shows.
const SKY = `precision highp float;uniform vec2 R,S,M;uniform vec3 A;uniform float N,P,K,H,V;
void main(){vec2 q=gl_FragCoord.xy,s=S/R.y;
vec3 base=mix(vec3(.086,.086,.082),vec3(.902,.894,.867),N),ink=mix(vec3(.80,.79,.76),vec3(.105,.103,.098),N);
float cell=R.y/(R.x>R.y?62.:78.);vec2 g=q/cell;float row=floor(g.y),odd=mod(row,2.)*.5;g.x+=odd;
vec2 mid=vec2(floor(g.x)+.5-odd,row+.5)*cell/R.y;float d=length(fract(g)-.5),far=length(mid-s);
float ring=exp(-pow((far-(1.-K)*1.2)*8.,2.))*smoothstep(0.,.15,K);
float size=(.10+.27*exp(-far*3.4)*(1.+.3*P))*smoothstep(H*2.7,H*.7,mid.y)+ring*.22*smoothstep(H*5.,H,mid.y);
vec2 m=mid-M/R.y;size+=V*.15*exp(-dot(m,m)*70.);
float edge=1.2/cell;vec3 c=mix(base,mix(ink,A,ring*.95),smoothstep(size+edge,size-edge,d)*step(.03,size)*mix(.8,.62,N));
gl_FragColor=vec4(c,1.);}`

export function createSky(canvas) {
  const {gl, at} = program(canvas, SKY, ['R', 'S', 'M', 'A', 'N', 'P', 'K', 'H', 'V'])
  const state = {day: 0, done: 0, ring: 0, near: 0, x: 0.5, y: 0.5}
  const aim = {day: 0, done: 0, near: 0, x: 0.5, y: 0.5}
  const speed = {day: 5, done: 2, near: 7, x: 16, y: 16}
  let color = [0, 0, 0]
  let button = [0.5, 0.06] // both as fractions of the window, from the bottom left
  let horizon = 0.2
  let raf = 0
  let last = 0
  let still = false
  let born = false
  function draw() {
    if (!gl) return
    const {width, height} = canvas
    gl.uniform2f(at.R, width, height)
    gl.uniform2f(at.S, button[0] * width, button[1] * height)
    gl.uniform2f(at.M, state.x * width, state.y * height)
    gl.uniform3f(at.A, ...color)
    gl.uniform1f(at.N, state.day)
    gl.uniform1f(at.P, state.done)
    gl.uniform1f(at.K, state.ring)
    gl.uniform1f(at.H, horizon)
    gl.uniform1f(at.V, state.near)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  function size() {
    const k = Math.min(devicePixelRatio || 1, 2)
    canvas.width = Math.max(1, Math.round(innerWidth * k))
    canvas.height = Math.max(1, Math.round(innerHeight * k))
    gl?.viewport(0, 0, canvas.width, canvas.height)
    draw()
  }
  // Runs only while something is on its way somewhere, then stops until the next touch.
  function frame(now) {
    const dt = Math.min(0.08, (now - last) / 1000 || 0.016)
    last = now
    let moving = state.ring > 0.004
    for (const key in aim) {
      state[key] += (aim[key] - state[key]) * (1 - Math.exp(-dt * speed[key]))
      if (Math.abs(aim[key] - state[key]) > 0.002) moving = true
      else state[key] = aim[key]
    }
    state.ring *= Math.exp(-dt * 1.7)
    if (!moving) state.ring = 0
    draw()
    raf = moving ? requestAnimationFrame(frame) : 0
  }
  function wake() {
    if (calm.matches || still || document.hidden) {
      cancelAnimationFrame(raf)
      raf = 0
      Object.assign(state, aim, {ring: 0, near: 0})
      return draw()
    }
    if (raf) return
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }
  addEventListener('resize', size)
  addEventListener('pointermove', event => {
    if (calm.matches || still) return
    Object.assign(aim, {x: event.clientX / innerWidth, y: 1 - event.clientY / innerHeight, near: 1})
    wake()
  }, {passive: true})
  const leave = () => {
    aim.near = 0
    wake()
  }
  document.documentElement.addEventListener('pointerleave', leave)
  addEventListener('pointerup', event => { if (event.pointerType !== 'mouse') leave() })
  addEventListener('pointercancel', leave)
  document.addEventListener('visibilitychange', wake)
  calm.addEventListener('change', wake)
  size()
  return {
    set({color: next, ...values}) {
      if (next) color = next
      Object.assign(aim, values)
      if (!born) Object.assign(state, aim)
      born = true
      wake()
    },
    place(x, y, height) {
      button = [x, y]
      horizon = height
      draw()
    },
    kick() {
      if (!calm.matches) state.ring = 1
      wake()
    },
    // Rest while something covers it.
    rest(value) {
      still = value
      wake()
    },
  }
}
