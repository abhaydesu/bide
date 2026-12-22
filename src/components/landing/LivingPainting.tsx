import { useEffect, useRef } from 'react';
import type { Painting } from './paintings';
import { coverCrop, createPainter, locate, type Person } from './people';

export type Light = 'day' | 'evening' | 'night';
const LIGHT_INDEX: Record<Light, number> = { day: 0, evening: 1, night: 2 };

const VERT = `#version 300 es
in vec2 a; out vec2 p;
void main(){ p = vec2(a.x*.5+.5, .5-a.y*.5); gl_Position = vec4(a,0.,1.); }`;

const FRAG = `#version 300 es
precision highp float;
in vec2 p; out vec4 o;
uniform sampler2D img; uniform vec4 crop; uniform vec2 res; uniform float t, horizon, lod; uniform vec3 light;
float h2(vec2 v){ return fract(sin(dot(v, vec2(127.1,311.7)))*43758.5453); }
float n2(vec2 v){ vec2 i=floor(v), f=fract(v); f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
vec3 grade(vec3 c, vec2 uv){
  float l = dot(c, vec3(.3,.59,.11));
  float glow = exp(-pow((uv.y-horizon)*4.2, 2.));
  vec3 eve = mix(c, vec3(l), .3) * vec3(1.1,.84,.8) + vec3(.3,.12,.0)*glow*l*1.3 + vec3(.05,.0,.05);
  vec3 night = mix(c, vec3(l), .45) * vec3(.24,.4,.54) + vec3(.015,.03,.06) + vec3(.05,.1,.1)*glow;
  return c*light.x + eve*light.y + night*light.z;
}
void main(){
  vec2 uv = crop.xy + p*crop.zw;
  vec2 px = crop.zw/res;
  vec3 soft = textureLod(img, uv, lod+3.).rgb;
  float sky = 1.-smoothstep(horizon-.02, horizon+.01, uv.y);
  float sea = (1.-sky)*smoothstep(.0,.12, soft.b-soft.r+.02);
  float land = (1.-sky)*(1.-sea);
  float depth = smoothstep(horizon, 1., uv.y);
  vec2 d = vec2(0.);
  // Slow, wide swells. Neighboring brushstrokes move together, so nothing jitters.
  d.x += land*(.4+1.2*depth)*sin(t*.55+uv.x*9.+n2(uv*3.)*3.);
  d += sea*vec2(1.3*sin(t*.5+uv.y*38.), .4*sin(t*.4+uv.x*14.));
  d += sky*4.*vec2(n2(uv*3.+t*.04)-.5, n2(uv*3.+9.-t*.03)-.5);
  vec3 c = grade(texture(img, uv+d*px).rgb, uv);
  o = vec4(c, 1.);
}`;

function compile(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  return program;
}

interface Props {
  painting: Painting;
  label: string;
  /** Can change at any time. New arrivals grow into place. */
  people: Person[];
  focus?: [number, number];
  light?: Light;
  className?: string;
}

/** A real painting whose brushwork moves in the wind, with people reading in it. */
export function LivingPainting({ painting, label, people, focus = [0.5, 0.5], light = 'day', className = '' }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const lightRef = useRef(light);
  const peopleRef = useRef(people);
  const wake = useRef<() => void>(() => {});
  const config = useRef({ painting, focus });

  useEffect(() => {
    lightRef.current = light;
    wake.current();
  }, [light]);

  useEffect(() => {
    peopleRef.current = people;
    wake.current();
  }, [people]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const { painting, focus } = config.current;
    const src = window.matchMedia('(max-width: 760px)').matches ? painting.small : painting.src;
    // Canvases are made here, not in JSX: a context lost in cleanup can't be reused on remount.
    const glCanvas = document.createElement('canvas');
    const top = document.createElement('canvas');
    root.append(glCanvas, top);
    const gl = glCanvas.getContext('webgl2', { alpha: true, antialias: false });
    const ctx = top.getContext('2d')!;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mix = [0, 0, 0];
    mix[LIGHT_INDEX[lightRef.current]] = 1;
    const paint = createPainter();

    let program: WebGLProgram | undefined;
    let raf = 0;
    let visible = false;
    let ready = false;
    let lastPeople = -1;
    let drawn: Person[] | undefined;
    let start = 0;
    let w = 0;
    let h = 0;
    let dpr = 1;
    const img = new Image();

    const frame = (now: number) => {
      raf = 0;
      if (!ready || !w || !h) return;
      const t = still ? 2 : (now - start) / 1000;
      const crop = coverCrop(img.naturalWidth, img.naturalHeight, w, h, focus);
      let settling = false;
      for (let i = 0; i < 3; i++) {
        const goal = i === LIGHT_INDEX[lightRef.current] ? 1 : 0;
        mix[i] = still ? goal : mix[i] + (goal - mix[i]) * 0.06;
        if (Math.abs(goal - mix[i]) > 0.004) settling = true;
      }
      if (gl && program) {
        const u = (n: string) => gl.getUniformLocation(program!, n);
        gl.viewport(0, 0, glCanvas.width, glCanvas.height);
        gl.uniform4f(u('crop'), crop.x, crop.y, crop.w, crop.h);
        gl.uniform2f(u('res'), w, h);
        gl.uniform1f(u('t'), t);
        gl.uniform1f(u('horizon'), painting.horizon);
        gl.uniform1f(u('lod'), Math.max(0, Math.log2((crop.w * img.naturalWidth) / (w * dpr))));
        gl.uniform3f(u('light'), mix[0], mix[1], mix[2]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      // People move on twelves, like drawn animation. It also keeps the dabs cheap.
      const beat = Math.floor(t * 12);
      const people = peopleRef.current;
      if (beat !== lastPeople || people !== drawn) {
        lastPeople = beat;
        drawn = people;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        const imageHeight = h / crop.h;
        for (let i = 0; i < people.length; i++) {
          const person = people[i];
          const age = person.born === undefined ? Infinity : Math.max(0, now - person.born) / 1000;
          const own = person.born === undefined ? t : still ? 0 : age;
          const at = locate(person, own);
          const x = ((at.u - crop.x) / crop.w) * w;
          const y = ((person.v - crop.y) / crop.h) * h;
          if (x < -120 || x > w + 120) continue;
          const grown = still ? 1 : 1 - Math.pow(1 - Math.min(1, age / 0.6), 3) * 0.8;
          const boat = person.pose === 'boat';
          const size = Math.max(boat ? 20 : 46, person.size * imageHeight) * grown;
          paint(ctx, person.pose, person.look, t + (person.phase ?? 0) * 3, x, y, size, at.flip, Math.round(person.u * 997), !boat);
        }
      }
      if (visible && (!still || settling)) raf = requestAnimationFrame(frame);
    };
    const run = () => {
      if (!raf && ready) raf = requestAnimationFrame(frame);
    };
    wake.current = run;

    const ro = new ResizeObserver(() => {
      w = root.clientWidth;
      h = root.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      for (const c of [glCanvas, top]) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
      }
      lastPeople = -1;
      run();
    });
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) run();
    });

    // Without WebGL the painting still shows. It just doesn't move.
    const showStill = () => {
      root.style.background = `url(${src}) ${focus[0] * 100}% ${focus[1] * 100}% / cover`;
      glCanvas.hidden = true;
    };
    glCanvas.addEventListener('webglcontextlost', () => {
      if (root.contains(glCanvas)) showStill();
    });

    img.onload = () => {
      if (gl) {
        program = compile(gl);
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(program, 'a');
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      } else {
        showStill();
      }
      root.dataset.ready = '';
      start = performance.now();
      ready = true;
      run();
    };
    img.decoding = 'async';
    img.src = src;
    ro.observe(root);
    io.observe(root);

    return () => {
      img.onload = null;
      ready = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      glCanvas.remove();
      top.remove();
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      delete root.dataset.ready;
    };
  }, []);

  return (
    <div ref={rootRef} role="img" aria-label={label} data-light={light} className={`lp ${className}`}>
      <img src={painting.preview} alt="" className="lp-preview" style={{ objectPosition: `${focus[0] * 100}% ${focus[1] * 100}%` }} />
    </div>
  );
}
