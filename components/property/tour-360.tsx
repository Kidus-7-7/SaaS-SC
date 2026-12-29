'use client';

import { useEffect, useRef, useState } from 'react';
import { Expand, Move, X } from 'lucide-react';

export type TourRoomView = { name: string; url: string };

const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

// The picture is wrapped around a ball. The visitor looks at the middle of it.
const FRAG = `
precision mediump float;
varying vec2 v_uv;
uniform sampler2D u_tex;
uniform float u_aspect;
uniform float u_tan;
uniform vec2 u_rot;
void main() {
  vec2 p = v_uv * 2.0 - 1.0;
  vec3 d = normalize(vec3(p.x * u_tan * u_aspect, p.y * u_tan, -1.0));
  float cp = cos(u_rot.y), sp = sin(u_rot.y);
  vec3 d1 = vec3(d.x, d.y * cp - d.z * sp, d.y * sp + d.z * cp);
  float cy = cos(u_rot.x), sy = sin(u_rot.x);
  vec3 d2 = vec3(d1.x * cy + d1.z * sy, d1.y, -d1.x * sy + d1.z * cy);
  float u = atan(d2.z, d2.x) / 6.2831853 + 0.75;
  float v = 0.5 - asin(clamp(d2.y, -1.0, 1.0)) / 3.1415927;
  gl_FragColor = vec4(texture2D(u_tex, vec2(u, v)).rgb, 1.0);
}`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return null;
  return shader;
}

/**
 * Look-around viewer for the 3D walkthrough. Each room is a 360 photo from the
 * seller's phone. Drag to look around, pinch or scroll to zoom, and use the
 * room buttons to move from room to room.
 */
export function Tour360({ rooms, title }: { rooms: TourRoomView[]; title: string }) {
  const [index, setIndex] = useState(0);
  const [full, setFull] = useState(false);
  const [failed, setFailed] = useState(false);
  const [moved, setMoved] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glRef = useRef<WebGLRenderingContext | null>(null);
  const uniforms = useRef<Record<string, WebGLUniformLocation | null>>({});
  const texture = useRef<WebGLTexture | null>(null);
  const view = useRef({ yaw: 0, pitch: 0, fov: 1.15 });
  const drag = useRef<{ x: number; y: number } | null>(null);
  const pinch = useRef<{ distance: number; fov: number } | null>(null);

  const draw = () => {
    const gl = glRef.current;
    const canvas = canvasRef.current;
    if (!gl || !canvas || !texture.current) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(uniforms.current.u_aspect, canvas.width / Math.max(1, canvas.height));
    gl.uniform1f(uniforms.current.u_tan, Math.tan(view.current.fov / 2));
    gl.uniform2f(uniforms.current.u_rot, view.current.yaw, view.current.pitch);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  };

  // Start the 3D view one time for this page.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl', { antialias: true });
    if (!gl) {
      setFailed(true);
      return;
    }
    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    const program = gl.createProgram();
    if (!vs || !fs || !program) {
      setFailed(true);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setFailed(true);
      return;
    }
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);

    uniforms.current = {
      u_tex: gl.getUniformLocation(program, 'u_tex'),
      u_aspect: gl.getUniformLocation(program, 'u_aspect'),
      u_tan: gl.getUniformLocation(program, 'u_tan'),
      u_rot: gl.getUniformLocation(program, 'u_rot'),
    };
    gl.uniform1i(uniforms.current.u_tex, 0);

    texture.current = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture.current);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    glRef.current = gl;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(1, Math.round(rect.width));
      const height = Math.max(1, Math.round(rect.height));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        draw();
      }
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      glRef.current = null;
      texture.current = null;
    };
  }, []);

  // Load the photo of the room on show.
  useEffect(() => {
    const gl = glRef.current;
    const photo = rooms[index]?.url;
    if (!gl || !photo) return;
    view.current = { yaw: 0, pitch: 0, fov: 1.15 };
    setMoved(false);
    const image = new Image();
    image.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, texture.current);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
      setFailed(false);
      draw();
    };
    image.onerror = () => setFailed(true);
    image.src = photo;
  }, [index, rooms]);

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    drag.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drag.current) return;
    const dx = event.clientX - drag.current.x;
    const dy = event.clientY - drag.current.y;
    drag.current = { x: event.clientX, y: event.clientY };
    const speed = (view.current.fov / 1.15) * 0.0045;
    view.current.yaw += dx * speed;
    view.current.pitch = Math.max(-1.4, Math.min(1.4, view.current.pitch - dy * speed));
    setMoved(true);
    draw();
  };

  const onPointerUp = () => {
    drag.current = null;
  };

  const onWheel = (event: React.WheelEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    view.current.fov = Math.max(0.6, Math.min(1.9, view.current.fov + event.deltaY * 0.001));
    draw();
  };

  const onTouchMove = (event: React.TouchEvent<HTMLCanvasElement>) => {
    if (event.touches.length !== 2) return;
    const [a, b] = [event.touches[0], event.touches[1]];
    const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    if (!pinch.current) {
      pinch.current = { distance, fov: view.current.fov };
      return;
    }
    const scale = pinch.current.distance / Math.max(1, distance);
    view.current.fov = Math.max(0.6, Math.min(1.9, pinch.current.fov * scale));
    draw();
  };

  const onTouchEnd = () => {
    pinch.current = null;
  };

  if (rooms.length === 0) return null;
  const room = rooms[index];

  return (
    <>
      {full && <div className="fixed inset-0 z-50 bg-black" onClick={() => setFull(false)} />}
      <div className={full ? 'fixed inset-0 z-[51] flex flex-col bg-black p-2' : 'space-y-2'}>
        <div className={full ? 'relative flex-1 overflow-hidden rounded' : 'relative h-[320px] w-full overflow-hidden rounded bg-gray-900 sm:h-[440px]'}>
          <canvas
            ref={canvasRef}
            className="h-full w-full touch-none select-none"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onWheel={onWheel}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
          />
          {failed && (
            <div className="absolute inset-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={room.url} alt={`${title}: ${room.name}`} className="h-full w-full object-cover" />
              <p className="absolute inset-x-0 bottom-0 bg-black/70 p-2 text-xs text-white">
                Your browser cannot show the 3D view. This is the flat photo of the room.
              </p>
            </div>
          )}
          <div className="absolute left-2 top-2 rounded-full bg-black/60 px-3 py-1 text-xs font-medium text-white">
            {room.name}
          </div>
          <button
            type="button"
            onClick={() => setFull((open) => !open)}
            aria-label={full ? 'Close the full screen view' : 'Open the full screen view'}
            className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md bg-black/60 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-black/80"
          >
            {full ? <X className="h-4 w-4" /> : <Expand className="h-4 w-4" />}
            {full ? 'Close' : 'Full screen'}
          </button>
          {!moved && !failed && (
            <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs text-white">
                <Move className="h-3.5 w-3.5" /> Drag to look around
              </span>
            </div>
          )}
        </div>

        {rooms.length > 1 && (
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {rooms.map((item, i) => (
              <button
                key={item.url}
                type="button"
                onClick={() => setIndex(i)}
                aria-pressed={i === index}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-sm ${
                  i === index ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-300 bg-white text-gray-700'
                }`}
              >
                {item.name}
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
