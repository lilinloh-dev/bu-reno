/**
 * A small WebGL 360° viewer for rooms stored as six square photos (front, right, back, left, up,
 * down), each covering `faceFov` degrees from the same spot. Where photos overlap, they are blended
 * with soft weights, which hides seams between photos that were edited separately (360° renders).
 * `mirror` shows the room flipped left-right (for 360° renders made before the tour photos were mirrored).
 */

const VERT = `attribute vec2 p; varying vec2 v; void main() { v = p; gl_Position = vec4(p, 0.0, 1.0); }`;

// Each face: look direction D, image right R, image up U (same as the faces in public/tour).
const FACE_AXES = [
  ["vec3(0.,0.,1.)", "vec3(1.,0.,0.)", "vec3(0.,1.,0.)"],
  ["vec3(1.,0.,0.)", "vec3(0.,0.,-1.)", "vec3(0.,1.,0.)"],
  ["vec3(0.,0.,-1.)", "vec3(-1.,0.,0.)", "vec3(0.,1.,0.)"],
  ["vec3(-1.,0.,0.)", "vec3(0.,0.,1.)", "vec3(0.,1.,0.)"],
  ["vec3(0.,1.,0.)", "vec3(1.,0.,0.)", "vec3(0.,0.,-1.)"],
  ["vec3(0.,-1.,0.)", "vec3(1.,0.,0.)", "vec3(0.,0.,1.)"],
];

const FRAG = `
precision highp float;
varying vec2 v;
uniform sampler2D t0, t1, t2, t3, t4, t5;
uniform vec3 fw, rt, up;
uniform float th, asp, tf, mir;
vec4 acc = vec4(0.);
void face(sampler2D t, vec3 ray, vec3 D, vec3 R, vec3 U) {
  float dz = dot(ray, D);
  if (dz <= 0.) return;
  float x = dot(ray, R) / dz / tf;
  float y = -dot(ray, U) / dz / tf;
  if (abs(x) >= 1. || abs(y) >= 1.) return;
  float w = (1. - smoothstep(.45, 1., abs(x))) * (1. - smoothstep(.45, 1., abs(y))) + 1e-4;
  acc += vec4(texture2D(t, vec2(x, y) * .5 + .5).rgb * w, w);
}
void main() {
  vec3 ray = normalize(fw + rt * v.x * th * asp + up * v.y * th);
  ray.x *= mir;
  ${FACE_AXES.map(([d, r, u], i) => `face(t${i}, ray, ${d}, ${r}, ${u});`).join("\n  ")}
  gl_FragColor = vec4(acc.rgb / max(acc.a, 1e-4), 1.);
}`;

export type View = { yaw: number; pitch: number; fov: number };

const rad = (d: number) => (d * Math.PI) / 180;

/** Camera axes for a view: forward, right, up. */
export function axes(yaw: number, pitch: number) {
  const y = rad(yaw), p = rad(pitch);
  return {
    fw: [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)],
    rt: [Math.cos(y), 0, -Math.sin(y)],
    up: [-Math.sin(y) * Math.sin(p), Math.cos(p), -Math.cos(y) * Math.sin(p)],
  };
}

const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Where a direction lands on screen (0..1 across and down), or null if behind the viewer. */
export function project(view: View, aspect: number, yaw: number, pitch: number) {
  const { fw, rt, up } = axes(view.yaw, view.pitch);
  const d = axes(yaw, pitch).fw;
  const z = dot(d, fw);
  if (z <= 0.05) return null;
  const th = Math.tan(rad(view.fov) / 2);
  const x = dot(d, rt) / z / (th * aspect), y = dot(d, up) / z / th;
  if (Math.abs(x) > 1.2 || Math.abs(y) > 1.2) return null;
  return { x: (x + 1) / 2, y: (1 - y) / 2 };
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => res(img);
    img.onerror = () => rej(new Error(`Couldn't load ${src}`));
    img.src = src;
  });
}

export class Pano {
  private gl: WebGLRenderingContext;
  private prog: WebGLProgram;
  private tex: WebGLTexture[] = [];
  private loaded = false;
  private frame = 0;
  private token = 0;
  faceFov = 110;
  mirror = false;

  constructor(private canvas: HTMLCanvasElement, private getView: () => View) {
    const gl = canvas.getContext("webgl", { antialias: false, preserveDrawingBuffer: false });
    if (!gl) throw new Error("This browser can't show 360° views (WebGL is off).");
    this.gl = gl;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader error");
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || "link error");
    gl.useProgram(prog);
    this.prog = prog;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (let i = 0; i < 6; i++) {
      const t = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(gl.getUniformLocation(prog, `t${i}`), i);
      this.tex.push(t);
    }
  }

  /** Loads six photos; resolves once they're showing. A newer call wins over an older one still loading. */
  async show(urls: string[], faceFov: number, mirror = false) {
    const token = ++this.token;
    const imgs = await Promise.all(urls.map(loadImage));
    if (token !== this.token) return false;
    const gl = this.gl;
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    imgs.forEach((img, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, this.tex[i]);
      let src: TexImageSource = img;
      if (img.naturalWidth > max) {
        // Older phones: shrink oversized renders to what the GPU can hold.
        const c = document.createElement("canvas");
        c.width = c.height = max;
        c.getContext("2d")!.drawImage(img, 0, 0, max, max);
        src = c;
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
    });
    this.faceFov = faceFov;
    this.mirror = mirror;
    this.loaded = true;
    this.draw();
    return true;
  }

  /** Asks for a redraw on the next animation frame. */
  draw() {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.paint();
    });
  }

  private paint() {
    const { gl, canvas, prog } = this;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    if (!this.loaded) { gl.clearColor(0.93, 0.9, 0.85, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
    const view = this.getView();
    const { fw, rt, up } = axes(view.yaw, view.pitch);
    gl.uniform3fv(gl.getUniformLocation(prog, "fw"), fw);
    gl.uniform3fv(gl.getUniformLocation(prog, "rt"), rt);
    gl.uniform3fv(gl.getUniformLocation(prog, "up"), up);
    gl.uniform1f(gl.getUniformLocation(prog, "th"), Math.tan(rad(view.fov) / 2));
    gl.uniform1f(gl.getUniformLocation(prog, "asp"), w / h);
    gl.uniform1f(gl.getUniformLocation(prog, "tf"), Math.tan(rad(this.faceFov) / 2));
    gl.uniform1f(gl.getUniformLocation(prog, "mir"), this.mirror ? -1 : 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    this.token++;
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
