import {
  CanvasTexture,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
} from "three";

const TEXT = "Hello World";
const PLANE_WIDTH = 4;
const FONT_SIZE = 200;
const FIT_MARGIN = 1.3;

// Draw the text on a 2D canvas with the site's own font and ink color. The scene uses it as a texture.
function drawText(text: string): HTMLCanvasElement {
  const styles = getComputedStyle(document.documentElement);
  const family = styles.getPropertyValue("--font-display").trim() || "Georgia, serif";
  const font = `${FONT_SIZE}px ${family}`;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas is not available");

  ctx.font = font;
  canvas.width = Math.ceil(ctx.measureText(text).width) + FONT_SIZE * 0.4;
  canvas.height = FONT_SIZE * 1.5;

  // Resizing a canvas resets its drawing state, so set the font again.
  ctx.font = font;
  ctx.fillStyle = styles.getPropertyValue("--ink").trim() || "#242422";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  return canvas;
}

// Render "Hello World" on a gently swaying plane. Throws if the WebGL 2 renderer can't be created.
export function startHelloScene(canvas: HTMLCanvasElement): void {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const textCanvas = drawText(TEXT);
  const texture = new CanvasTexture(textCanvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const planeHeight = PLANE_WIDTH * (textCanvas.height / textCanvas.width);
  const mesh = new Mesh(
    new PlaneGeometry(PLANE_WIDTH, planeHeight),
    new MeshBasicMaterial({ map: texture, transparent: true }),
  );
  const scene = new Scene();
  scene.add(mesh);

  const camera = new PerspectiveCamera(35, 1, 0.1, 100);

  const resize = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Pull the camera back until the text fits both the width and the height.
    const halfFov = Math.tan((camera.fov * Math.PI) / 360);
    const fitWidth = (PLANE_WIDTH * FIT_MARGIN) / (2 * halfFov * camera.aspect);
    const fitHeight = (planeHeight * FIT_MARGIN) / (2 * halfFov);
    camera.position.z = Math.max(fitWidth, fitHeight);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    // No motion: one still frame with a slight tilt.
    mesh.rotation.y = -0.3;
    renderer.render(scene, camera);
    return;
  }

  renderer.setAnimationLoop((ms) => {
    const t = ms / 1000;
    mesh.rotation.y = Math.sin(t * 0.8) * 0.4;
    mesh.rotation.x = Math.sin(t * 0.5) * 0.12;
    renderer.render(scene, camera);
  });
}
