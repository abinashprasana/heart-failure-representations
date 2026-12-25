/**
 * Draws one full-frame fragment shader over a photograph.
 *
 * A still of the finished scene sits under the canvas as an ordinary <img>, so a visitor without
 * WebGL, or one whose browser is still loading, sees the same picture. The canvas only fades in
 * once its first frame is ready.
 */
const VERTEX = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }`;

export type Uniforms = Record<string, number | readonly number[]>;

export type SceneOptions = {
  canvas: HTMLCanvasElement;
  fragment: string;
  /** Sampler name to photograph address. The first one is the base picture. */
  pictures: Record<string, string>;
  /** A small moving grid, such as a fluid, uploaded before every frame as `field`. */
  field?: { width: number; height: number; pack: () => Uint8Array };
  /** Advances the scene by `delta` seconds. Return false once nothing is moving. */
  step: (delta: number) => boolean;
  uniforms: () => Uniforms;
  onReady: () => void;
  onFailure: () => void;
  /** Pixels drawn per CSS pixel, at most. */
  density?: number;
  /** Frames a second, at most. */
  rate?: number;
  /** Let the page show through where the shader draws nothing. */
  clear?: boolean;
};

export type SceneHandle = { wake: () => void; stop: () => void };

const MAX_DENSITY = 1.75;

function compile(gl: WebGL2RenderingContext, fragment: string) {
  const program = gl.createProgram();
  const shaders = (
    [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const
  ).map(([type, source]) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  });
  gl.linkProgram(program);
  return { program, shaders };
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function runScene(options: SceneOptions): SceneHandle {
  const { canvas, fragment, pictures, field, step, uniforms } = options;
  const { onReady, onFailure } = options;
  let gl: WebGL2RenderingContext | null = null;
  let program: WebGLProgram | null = null;
  let frame = 0;
  let last = 0;
  let visible = false;
  let stopped = false;
  let density = Math.min(devicePixelRatio, options.density ?? MAX_DENSITY);
  let slow = 0;
  const places = new Map<string, WebGLUniformLocation | null>();

  function set(name: string, value: number | readonly number[]) {
    if (!gl || !program) return;
    if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
    const place = places.get(name)!;
    if (typeof value === "number") gl.uniform1f(place, value);
    else if (value.length === 2) gl.uniform2fv(place, value);
    else if (value.length === 4) gl.uniform4fv(place, value);
    else gl.uniform3fv(place, value);
  }

  function resize() {
    const width = Math.round(canvas.clientWidth * density);
    const height = Math.round(canvas.clientHeight * density);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
  }

  function draw() {
    if (!gl || !program) return;
    resize();
    gl.viewport(0, 0, canvas.width, canvas.height);
    set("size", [canvas.width, canvas.height]);
    if (field) {
      gl.activeTexture(gl.TEXTURE0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, field.width, field.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, field.pack());
    }
    for (const [name, value] of Object.entries(uniforms())) set(name, value);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  const canRun = () => Boolean(program) && visible && !document.hidden && !stopped;

  function tick(now: number) {
    frame = 0;
    if (!canRun()) {
      last = 0;
      return;
    }
    if (options.rate && last && now - last < 1000 / options.rate - 3) {
      frame = requestAnimationFrame(tick);
      return;
    }
    const elapsed = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    // A device that keeps missing frames gets a softer picture instead of a jerky one.
    slow = elapsed > (options.rate ? 0.055 : 0.028) && elapsed < 0.2 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 40 && density > 0.75) {
      density *= 0.8;
      slow = 0;
    }
    const moving = step(Math.min(elapsed, 0.05));
    draw();
    if (!moving) last = 0;
    else if (!frame) frame = requestAnimationFrame(tick);
  }

  function wake() {
    if (canRun() && !frame) frame = requestAnimationFrame(tick);
  }

  async function build() {
    const plates: [string, HTMLImageElement][] = [];
    try {
      await Promise.all(
        Object.entries(pictures).map(async ([name, address], index) => {
          const image = new Image();
          image.src = address;
          await image.decode();
          plates[index] = [name, image];
        }),
      );
    } catch {
      return onFailure();
    }
    if (stopped) return;
    gl = canvas.getContext("webgl2", {
      alpha: options.clear ?? false,
      antialias: false,
      powerPreference: "low-power",
    });
    if (!gl) return onFailure();
    const built = compile(gl, fragment);
    // Waiting here keeps shader compilation off the main thread where the browser allows it.
    const parallel = gl.getExtension("KHR_parallel_shader_compile");
    while (
      parallel &&
      !stopped &&
      !gl.isContextLost() &&
      !gl.getProgramParameter(built.program, parallel.COMPLETION_STATUS_KHR)
    )
      await pause(30);
    if (stopped || gl.isContextLost()) return;
    if (!gl.getProgramParameter(built.program, gl.LINK_STATUS)) {
      console.error(
        "Glass scene shader:",
        ...built.shaders.map((shader) => gl!.getShaderInfoLog(shader)),
      );
      return onFailure();
    }
    program = built.program;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    const corner = gl.getAttribLocation(program, "corner");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    // Unit 0 is kept for the moving field; the photographs follow it.
    const sampler = (unit: number, name: string) => {
      gl!.activeTexture(gl!.TEXTURE0 + unit);
      gl!.bindTexture(gl!.TEXTURE_2D, gl!.createTexture());
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
      gl!.uniform1i(gl!.getUniformLocation(program!, name), unit);
    };
    plates.forEach(([name, image], index) => {
      sampler(index + 1, name);
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGB, gl!.RGB, gl!.UNSIGNED_BYTE, image);
      // Smaller copies stop fine highlights from sparkling on small screens.
      gl!.generateMipmap(gl!.TEXTURE_2D);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR);
    });
    if (field) sampler(0, "field");
    step(0);
    draw();
    onReady();
    wake();
  }

  const lost = (event: Event) => {
    event.preventDefault();
    program = null;
    onFailure();
  };
  // Graphics drivers restart now and then. The still picture covers the gap until this one is back.
  const restored = () => {
    places.clear();
    void build();
  };
  const redraw = () => {
    if (program && !frame) draw();
  };
  let started = false;
  const sight = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    wake();
  });
  // Nothing is downloaded or compiled until the scene is about a screen away.
  const approach = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting || started) return;
      started = true;
      approach.disconnect();
      void build();
    },
    { rootMargin: "100% 0px" },
  );
  approach.observe(canvas);
  const size = new ResizeObserver(redraw);
  sight.observe(canvas);
  size.observe(canvas);
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", restored);
  document.addEventListener("visibilitychange", wake);

  return {
    wake,
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      sight.disconnect();
      approach.disconnect();
      size.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      document.removeEventListener("visibilitychange", wake);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
