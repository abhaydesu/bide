import { useEffect, useRef } from 'react';
import { drawBird, press, weaveOf, type Weave } from './birds';
import type { Painting } from './paintings';
import { coverCrop, createPainter, drifted, locate, type Person } from './people';

export type Light = 'day' | 'evening' | 'night';
/** Seconds for a painting to go from first broad strokes to finished. */
const PAINTING_TIME = 2.6;
/** The wind moves about a pixel a second, so drawing it more often than this only drains batteries. */
const WIND_FRAME = 1000 / 30;
const LIGHT_INDEX: Record<Light, number> = { day: 0, evening: 1, night: 2 };

const VERT = `#version 300 es
in vec2 a; out vec2 p;
void main(){ p = vec2(a.x*.5+.5, .5-a.y*.5); gl_Position = vec4(a,0.,1.); }`;

const FRAG = `#version 300 es
precision highp float;
in vec2 p; out vec4 o;
uniform sampler2D img; uniform vec4 crop; uniform vec2 res; uniform float t, horizon, lod, done; uniform vec3 light;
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
  vec3 c = texture(img, uv+d*px).rgb;
  // While it's being painted: loose, broad color first, then the detail, a patch at a time.
  float k = done < 1. ? clamp(done*2. - n2(uv*vec2(5.,7.)), 0., 1.) : 1.;
  if (k < 1.) {
    // Just enough unevenness that the soft color has a brush's edge, without bending what's there.
    vec2 loose = (vec2(n2(uv*150.), n2(uv*150.+7.))-.5)*.012*(1.-k);
    c = mix(textureLod(img, uv+loose, lod+5.*(1.-k)).rgb, c, smoothstep(.35, 1., k));
  }
  c = grade(c, uv);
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
  gl.useProgram(program);
  const at = (name: string) => gl.getUniformLocation(program, name);
  return { program, crop: at('crop'), res: at('res'), t: at('t'), done: at('done'), horizon: at('horizon'), lod: at('lod'), light: at('light') };
}

interface Props {
  painting: Painting;
  label: string;
  /** Can change at any time. New arrivals grow into place. */
  people: Person[];
  focus?: [number, number];
  light?: Light;
  /** Paints itself the first time it's seen, instead of just being there. */
  unveil?: boolean;
  /** Moves a little slower than the page as it scrolls. */
  drift?: boolean;
  className?: string;
}

/** A real painting whose brushwork moves in the wind, with people reading in it. */
export function LivingPainting({ painting, label, people, focus = [0.5, 0.5], light = 'day', unveil = false, drift = false, className = '' }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const lightRef = useRef(light);
  const peopleRef = useRef(people);
  const wake = useRef<() => void>(() => {});
  const config = useRef({ painting, focus, unveil, drift });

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
    const { painting, focus, unveil, drift } = config.current;
    const src = window.matchMedia('(max-width: 760px)').matches ? painting.small : painting.src;
    // Canvases are made here, not in JSX: a context lost in cleanup can't be reused on remount.
    const glCanvas = document.createElement('canvas');
    const top = document.createElement('canvas');
    const air = document.createElement('canvas');
    top.className = 'lp-people';
    air.className = 'lp-air';
    root.append(glCanvas, top, air);
    const gl = glCanvas.getContext('webgl2', { alpha: true, antialias: false });
    const ctx = top.getContext('2d')!;
    const sky = air.getContext('2d')!;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mix = [0, 0, 0];
    mix[LIGHT_INDEX[lightRef.current]] = 1;
    const paint = createPainter();

    let shader: ReturnType<typeof compile> | undefined;
    let raf = 0;
    let visible = false;
    let ready = false;
    let lastPeople = -1;
    let drawn: Person[] | undefined;
    let start = 0;
    let seenAt = 0;
    let birdsDrawn = false;
    let weave: Weave | undefined;
    let weaving = false;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let windAt = 0;
    let windY = NaN;
    const img = new Image();

    const frame = (now: number) => {
      raf = 0;
      if (!ready || !w || !h) return;
      const t = still ? 2 : (now - start) / 1000;
      const crop = coverCrop(img.naturalWidth, img.naturalHeight, w, h, focus);
      let y = crop.y;
      if (drift && !still) {
        const box = root.getBoundingClientRect();
        y = drifted(crop, Math.max(-1, Math.min(1, ((box.top + box.height / 2) / innerHeight) * 2 - 1))).y;
        // The people ride along on their finished layer. Painting them again every frame would be slow.
        top.style.transform = `translateY(${((crop.y - y) / crop.h) * h}px)`;
      }
      const done = !unveil || still ? 1 : seenAt ? Math.min(1, (now - seenAt) / 1000 / PAINTING_TIME) : 0;
      let settling = false;
      for (let i = 0; i < 3; i++) {
        const goal = i === LIGHT_INDEX[lightRef.current] ? 1 : 0;
        mix[i] = still ? goal : mix[i] + (goal - mix[i]) * 0.06;
        if (Math.abs(goal - mix[i]) > 0.004) settling = true;
      }
      // Scrolling, changing light and the first painting get every frame there is.
      if (gl && shader && (y !== windY || settling || done < 1 || now - windAt > WIND_FRAME - 4)) {
        // One more once everything has settled, so it doesn't stop a shade short.
        windAt = settling || done < 1 ? 0 : now;
        windY = y;
        gl.viewport(0, 0, glCanvas.width, glCanvas.height);
        gl.uniform4f(shader.crop, crop.x, y, crop.w, crop.h);
        gl.uniform2f(shader.res, w, h);
        gl.uniform1f(shader.t, t);
        gl.uniform1f(shader.done, 1 - (1 - done) ** 2);
        gl.uniform1f(shader.horizon, painting.horizon);
        gl.uniform1f(shader.lod, Math.max(0, Math.log2((crop.w * img.naturalWidth) / (w * dpr))));
        gl.uniform3f(shader.light, mix[0], mix[1], mix[2]);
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
          if (person.pose === 'bird') continue;
          const age = person.born === undefined ? Infinity : Math.max(0, now - person.born) / 1000;
          const own = person.born === undefined ? t : still ? 0 : age;
          const at = locate(person, own);
          const x = ((at.u - crop.x) / crop.w) * w;
          const y = ((at.v - crop.y) / crop.h) * h;
          if (x < -120 || x > w + 120) continue;
          const grown = still ? 1 : 1 - Math.pow(1 - Math.min(1, age / 0.6), 3) * 0.8;
          const boat = person.pose === 'boat';
          const size = Math.max(boat ? 20 : 46, person.size * imageHeight) * grown;
          paint(ctx, person.pose, person.look, t + (person.phase ?? 0) * 3, x, y, size, at.flip, Math.round(person.u * 997), !boat);
        }
      }
      // Birds cross the sky too quickly for twelves, and they're cheap, so they move every frame.
      const birds = people.filter(p => p.pose === 'bird');
      if (birds.length && !weaving) {
        weaving = true;
        weaveOf(img).then(made => { weave = made; run(); }, err => console.warn('The birds go without texture:', err));
      }
      if (birds.length || birdsDrawn) {
        birdsDrawn = birds.length > 0;
        sky.setTransform(dpr, 0, 0, dpr, 0, 0);
        sky.clearRect(0, 0, w, h);
        for (const bird of birds) {
          const age = still ? 0 : Math.max(0, now - (bird.born ?? start)) / 1000;
          const at = locate(bird, age);
          const s = (Math.max(34, (bird.size * h) / crop.h) / 100) * (still ? 1 : 1 - Math.pow(1 - Math.min(1, age / 0.7), 3) * 0.7);
          const x = ((at.u - crop.x) / crop.w) * w;
          const y = ((at.v - crop.y) / crop.h) * h;
          if (x < -80 || x > w + 80) continue;
          sky.save();
          sky.translate(x, y);
          sky.scale(at.flip ? -s : s, s);
          // The wings beat on twelves, like everyone else here.
          drawBird(sky, bird.look, still ? 4 : Math.floor(age * 12) / 12, Math.round(bird.u * 997));
          sky.restore();
          if (weave) press(sky, weave, w / (crop.w * img.naturalWidth), x, y, s * 75);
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
      for (const canvas of [glCanvas, top, air]) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      lastPeople = -1;
      windAt = 0;
      run();
    });
    const show = () => {
      if (!ready || !inView || seenAt) return;
      seenAt = performance.now();
      root.dataset.ready = '';
    };
    // Wait for a good part of it to be on screen, or nobody sees it being painted.
    let inView = false;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (e.intersectionRatio > 0.15 || !unveil) inView = true;
      show();
      if (visible) run();
    }, { threshold: [0, 0.16] });

    // The big files further down can wait until someone scrolls their way.
    const near = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      near.disconnect();
      img.src = src;
    }, { rootMargin: '100% 0px' });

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
        shader = compile(gl);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(shader.program, 'a');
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
      start = performance.now();
      ready = true;
      show();
      run();
    };
    img.decoding = 'async';
    near.observe(root);
    ro.observe(root);
    io.observe(root);

    return () => {
      img.onload = null;
      ready = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      near.disconnect();
      glCanvas.remove();
      top.remove();
      air.remove();
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      delete root.dataset.ready;
    };
  }, []);

  return (
    <div ref={rootRef} role="img" aria-label={label} data-light={light} data-unveil={unveil || undefined} className={`lp ${className}`}>
      <img src={painting.preview} alt="" className="lp-preview" style={{ objectPosition: `${focus[0] * 100}% ${focus[1] * 100}%` }} />
    </div>
  );
}
