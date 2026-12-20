import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const _dummy = new THREE.Object3D();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function MedicalEmblem3D() {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isSoftwareGl = detectSoftwareWebGL();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 60);
    camera.position.set(0, 0.25, 6.4);

    // Studio procedural reflections for metallic cross & glass rings
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Balanced lighting rig with sapphire rim contrast
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0b1629, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xe0f2fe, 2.2);
    keyLight.position.set(4.5, 4.5, 5.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x2563eb, 2.8);
    rimLight.position.set(-4.5, -2.0, -3.5);
    scene.add(rimLight);

    const coreLight = new THREE.PointLight(0x3b82f6, 3.2, 8);
    coreLight.position.set(0, 0, 1.2);
    scene.add(coreLight);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Procedural radial soft halo sprite behind the emblem
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = 256;
    glowCanvas.height = 256;
    const gctx = glowCanvas.getContext('2d');
    if (gctx) {
      const grad = gctx.createRadialGradient(128, 128, 8, 128, 128, 124);
      grad.addColorStop(0, 'rgba(96, 165, 250, 0.42)');
      grad.addColorStop(0.35, 'rgba(37, 99, 235, 0.22)');
      grad.addColorStop(0.7, 'rgba(15, 23, 42, 0.05)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      gctx.fillStyle = grad;
      gctx.fillRect(0, 0, 256, 256);
    }
    const glowTexture = new THREE.CanvasTexture(glowCanvas);
    glowTexture.colorSpace = THREE.SRGBColorSpace;
    const glowGeo = new THREE.PlaneGeometry(5.8, 5.8);
    const glowMat = new THREE.MeshBasicMaterial({
      map: glowTexture,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const glowPlane = new THREE.Mesh(glowGeo, glowMat);
    glowPlane.position.z = -1.2;
    scene.add(glowPlane);

    // 1. Extruded beveled precision medical cross core
    const arm = 0.88;
    const halfThick = 0.29;
    const crossShape = new THREE.Shape();
    crossShape.moveTo(-halfThick, arm);
    crossShape.lineTo(halfThick, arm);
    crossShape.lineTo(halfThick, halfThick);
    crossShape.lineTo(arm, halfThick);
    crossShape.lineTo(arm, -halfThick);
    crossShape.lineTo(halfThick, -halfThick);
    crossShape.lineTo(halfThick, -arm);
    crossShape.lineTo(-halfThick, -arm);
    crossShape.lineTo(-halfThick, -halfThick);
    crossShape.lineTo(-arm, -halfThick);
    crossShape.lineTo(-arm, halfThick);
    crossShape.lineTo(-halfThick, halfThick);
    crossShape.closePath();

    const crossGeo = new THREE.ExtrudeGeometry(crossShape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 4,
    });
    crossGeo.center();

    const crossMat = new THREE.MeshPhysicalMaterial({
      color: 0x1d4ed8,
      emissive: 0x1e40af,
      emissiveIntensity: 0.65,
      metalness: 0.82,
      roughness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
    });
    const crossMesh = new THREE.Mesh(crossGeo, crossMat);
    rootGroup.add(crossMesh);

    // 2. Inner crisp hairline inset cross highlight
    const innerGeo = new THREE.ExtrudeGeometry(crossShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    innerGeo.scale(0.62, 0.62, 1);
    innerGeo.center();
    const innerMat = new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      emissive: 0x60a5fa,
      emissiveIntensity: 1.15,
      metalness: 0.45,
      roughness: 0.32,
    });
    const innerCross = new THREE.Mesh(innerGeo, innerMat);
    rootGroup.add(innerCross);

    // 3. Outer optical gyroscope ring
    const ringOuterGeo = new THREE.TorusGeometry(1.75, 0.032, 20, 96);
    const ringOuterMat = new THREE.MeshStandardMaterial({
      color: 0x60a5fa,
      emissive: 0x2563eb,
      emissiveIntensity: 0.85,
      metalness: 0.88,
      roughness: 0.24,
    });
    const ringOuter = new THREE.Mesh(ringOuterGeo, ringOuterMat);
    ringOuter.rotation.x = 0.42;
    rootGroup.add(ringOuter);

    // 4. Secondary inclined precision ring
    const ringMidGeo = new THREE.TorusGeometry(1.42, 0.02, 16, 84);
    const ringMidMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.45,
      metalness: 0.9,
      roughness: 0.18,
    });
    const ringMid = new THREE.Mesh(ringMidGeo, ringMidMat);
    ringMid.rotation.y = 0.65;
    ringMid.rotation.x = -0.35;
    rootGroup.add(ringMid);

    // 5. Translucent sapphire protective shell ring
    const glassRingGeo = new THREE.TorusGeometry(1.98, 0.012, 12, 96);
    const glassRingMat = new THREE.MeshBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    const glassRing = new THREE.Mesh(glassRingGeo, glassRingMat);
    glassRing.rotation.x = Math.PI / 2.6;
    rootGroup.add(glassRing);

    // 6. Double-helix / orbital micro-node field (InstancedMesh)
    const nodeCount = 42;
    const nodeGeo = new THREE.OctahedronGeometry(0.034, 0);
    const nodeMat = new THREE.MeshStandardMaterial({
      color: 0xbfdbfe,
      emissive: 0x3b82f6,
      emissiveIntensity: 1.4,
      metalness: 0.3,
      roughness: 0.25,
    });
    const nodesMesh = new THREE.InstancedMesh(nodeGeo, nodeMat, nodeCount);
    nodesMesh.frustumCulled = false;

    const nodeSeeds = Array.from({ length: nodeCount }, (_, i) => {
      const t = (i / nodeCount) * Math.PI * 2;
      const radius = i % 2 === 0 ? 2.15 : 1.62;
      const yOffset = ((i % 7) - 3) * 0.26;
      const scale = 0.65 + (i % 5) * 0.14;
      return { t, radius, yOffset, scale };
    });
    rootGroup.add(nodesMesh);

    const updateNodes = (time: number) => {
      for (let i = 0; i < nodeCount; i += 1) {
        const s = nodeSeeds[i];
        const angle = s.t + time * (i % 2 === 0 ? 0.28 : -0.34);
        _dummy.position.set(
          Math.cos(angle) * s.radius,
          s.yOffset + Math.sin(angle * 2 + time * 0.6) * 0.14,
          Math.sin(angle) * s.radius * 0.48
        );
        _dummy.rotation.set(time * 0.5 + i, time * 0.35, 0);
        _dummy.scale.setScalar(s.scale);
        _dummy.updateMatrix();
        nodesMesh.setMatrixAt(i, _dummy.matrix);
      }
      nodesMesh.instanceMatrix.needsUpdate = true;
    };
    updateNodes(0);

    // Subtle pointer parallax target
    let targetTiltX = 0;
    let targetTiltY = 0;
    const onPointerMove = (event: PointerEvent) => {
      const nx = (event.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (event.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      targetTiltY = nx * 0.28;
      targetTiltX = ny * 0.18;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    function renderFrame() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      if (!prefersReduced) {
        rootGroup.rotation.y = THREE.MathUtils.damp(
          rootGroup.rotation.y,
          elapsed * 0.28 + targetTiltY,
          3.2,
          delta
        );
        rootGroup.rotation.x = THREE.MathUtils.damp(
          rootGroup.rotation.x,
          Math.sin(elapsed * 0.45) * 0.08 + targetTiltX,
          3.0,
          delta
        );
        rootGroup.position.y = Math.sin(elapsed * 0.85) * 0.1;

        ringOuter.rotation.z = elapsed * 0.22;
        ringMid.rotation.x = -0.35 + elapsed * 0.18;
        ringMid.rotation.z = -elapsed * 0.16;
        glassRing.rotation.y = elapsed * 0.12;
        innerMat.emissiveIntensity = 1.05 + Math.sin(elapsed * 2.1) * 0.25;
        coreLight.intensity = 2.8 + Math.sin(elapsed * 2.1) * 0.55;
        updateNodes(elapsed);
      }

      renderer.render(scene, camera);

      if (prefersReduced) {
        return;
      }

      if (isSoftwareGl) {
        afterDraw(renderFrame);
      } else {
        frameId = requestAnimationFrame(renderFrame);
      }
    }

    renderFrame();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);

      crossGeo.dispose();
      crossMat.dispose();
      innerGeo.dispose();
      innerMat.dispose();
      ringOuterGeo.dispose();
      ringOuterMat.dispose();
      ringMidGeo.dispose();
      ringMidMat.dispose();
      glassRingGeo.dispose();
      glassRingMat.dispose();
      nodeGeo.dispose();
      nodeMat.dispose();
      glowGeo.dispose();
      glowMat.dispose();
      glowTexture.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="pointer-events-none h-full w-full"
      aria-hidden="true"
    />
  );
}
