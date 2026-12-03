"use client";

import { useEffect, useRef } from "react";

/**
 * Slow, marbled "smoke" animation (domain-warped noise in a WebGL shader),
 * in GraphX's violet/sky colours. Drawn at reduced resolution for speed;
 * a single still frame when the user prefers reduced motion. If WebGL is not
 * available the parent's CSS gradient shows instead.
 */

const VERTEX = `
attribute vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
`;

const FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 u_res;
uniform float u_time;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 6; i++) {
    v += a * noise(p);
    p = m * p;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time * 0.045;
  vec2 p = uv * 2.0;

  vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(p + 3.6 * q + vec2(1.7, 9.2) + 0.7 * t),
                fbm(p + 3.6 * q + vec2(8.3, 2.8) - 0.5 * t));
  float f = fbm(p + 3.2 * r);

  vec3 base = vec3(0.030, 0.030, 0.045);
  vec3 violet = vec3(0.45, 0.32, 0.98);
  vec3 sky = vec3(0.22, 0.64, 1.00);

  float swirl = smoothstep(0.30, 0.90, f);
  float streak = pow(swirl, 1.8);
  vec3 tint = mix(violet, sky, clamp(r.y * 1.4 - 0.2, 0.0, 1.0));

  vec3 col = base + tint * (0.22 * swirl + 1.05 * streak);
  col += tint * 0.35 * pow(smoothstep(0.6, 1.0, length(r)), 3.0);
  col *= 1.0 - 0.35 * dot(uv, uv);
  gl_FragColor = vec4(col, 1.0);
}
`;

const RESOLUTION_SCALE = 0.55;

export function SmokeBackground({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // On any failure, hide the canvas so the dark CSS fallback shows instead of
    // Chrome's grey "lost context" placeholder.
    const hide = () => {
      canvas.style.display = "none";
    };
    const gl = canvas.getContext("webgl", { antialias: false, depth: false });
    if (!gl || gl.isContextLost()) {
      hide();
      return;
    }

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
    };
    const vertex = compile(gl.VERTEX_SHADER, VERTEX);
    const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT);
    const program = gl.createProgram();
    if (!vertex || !fragment || !program) {
      hide();
      return;
    }
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      hide();
      return;
    }
    gl.useProgram(program);
    canvas.style.display = "";

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );
    const position = gl.getAttribLocation(program, "a_pos");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(program, "u_res");
    const uTime = gl.getUniformLocation(program, "u_time");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const started = performance.now();
    let frame = 0;

    const draw = (now: number) => {
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, reduceMotion ? 18 : (now - started) / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      if (!reduceMotion) frame = requestAnimationFrame(draw);
    };

    const resize = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 1.5) * RESOLUTION_SCALE;
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      if (reduceMotion) draw(started);
    };

    const onContextLost = (event: Event) => {
      event.preventDefault();
      cancelAnimationFrame(frame);
      hide();
    };
    canvas.addEventListener("webglcontextlost", onContextLost);

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    if (!reduceMotion) frame = requestAnimationFrame(draw);

    // Don't force-lose the context here: React's dev Strict Mode re-runs this
    // effect on the same canvas, and a lost context would stay lost.
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", onContextLost);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden className={className} />;
}
