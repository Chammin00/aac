/**
 * Amina AAC Studio — 3D WebGL Food Decision Wheel (Three.js)
 * Physically modeled beveled 3D prize wheel with chrome divider pegs,
 * spring-deflecting top pointer flipper, studio lighting, drag-to-spin,
 * organic mechanical ratchet ticks, and instant AAC YES/NO bridge.
 */

(function () {
  "use strict";

  class FoodWheel3DRenderer {
    constructor(canvas, wheelManager) {
      this.canvas = canvas;
      this.manager = wheelManager;
      this.rafId = null;
      this.disposed = false;

      // Wheel physics state
      this.angle = 0; // radians around Z axis
      this.angularVelocity = 0;
      this.isSpinning = false;
      this.lastPegIndex = -1;
      this.pointerKick = 0; // spring deflection angle for top flipper
      this.onSpinComplete = null;

      // Pointer drag-to-spin state
      this.isDragging = false;
      this.dragStartY = 0;
      this.dragLastTime = 0;

      this.initThree();
      this.buildWheelGeometry();
      this.bindPointerDrag();
      this.startLoop();
    }

    initThree() {
      const w = this.canvas.clientWidth || 460;
      const h = this.canvas.clientHeight || 460;

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 100);
      this.camera.position.set(0, -1.65, 8.2);
      this.camera.lookAt(0, 0.05, 0);

      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance"
      });
      this.renderer.setSize(w, h, false);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.outputEncoding = THREE.sRGBEncoding;

      // Studio 3-point lighting (clean GitHub/M3 neutral key + warm accent rim)
      const amb = new THREE.AmbientLight(0xffffff, 0.72);
      this.scene.add(amb);

      const keyLight = new THREE.DirectionalLight(0xffffff, 0.95);
      keyLight.position.set(4, 6, 8);
      this.scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x58a6ff, 0.45);
      rimLight.position.set(-5, -3, 5);
      this.scene.add(rimLight);

      const warmLight = new THREE.PointLight(0xf97316, 0.35, 18);
      warmLight.position.set(0, 4.5, 4);
      this.scene.add(warmLight);

      this.stageGroup = new THREE.Group();
      this.stageGroup.rotation.x = -0.18; // Subtle 3D perspective tilt
      this.scene.add(this.stageGroup);
    }

    /**
     * Draw high-DPI 1024x1024 wheel face texture with crisp typography
     */
    createFaceTexture(items) {
      const size = 1024;
      const c = document.createElement("canvas");
      c.width = size;
      c.height = size;
      const ctx = c.getContext("2d");

      const cx = size / 2;
      const cy = size / 2;
      const r = size / 2 - 14;
      const n = Math.max(1, items.length);
      const slice = (Math.PI * 2) / n;

      ctx.clearRect(0, 0, size, size);

      // Draw each slice starting from 12 o'clock (-PI/2) going clockwise
      for (let i = 0; i < n; i++) {
        const item = items[i];
        const startA = -Math.PI / 2 + i * slice;
        const endA = startA + slice;

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, startA, endA);
        ctx.closePath();

        // Subtle radial gradient for rich lacquer depth
        const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, r);
        grad.addColorStop(0, item.color || "#2563eb");
        grad.addColorStop(1, this.shadeColor(item.color || "#2563eb", -24));
        ctx.fillStyle = grad;
        ctx.fill();

        // Crisp 1px-equivalent hairline separator
        ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
        ctx.lineWidth = 4;
        ctx.stroke();

        // Text label aligned radially outward
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(startA + slice / 2);

        const label = item.name || "";
        const words = label.split(" ");
        let line1 = label;
        let line2 = "";
        if (label.length > 15 && words.length >= 2) {
          const mid = Math.ceil(words.length / 2);
          line1 = words.slice(0, mid).join(" ");
          line2 = words.slice(mid).join(" ");
        }

        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = "rgba(0, 0, 0, 0.72)";
        ctx.shadowBlur = 8;
        ctx.shadowOffsetX = 1;
        ctx.shadowOffsetY = 2;

        const fontSize = label.length > 20 ? 30 : (label.length > 13 ? 34 : 38);
        ctx.font = `800 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;

        if (line2) {
          ctx.fillText(line1, r - 48, -18, r - 150);
          ctx.fillText(line2, r - 48, 22, r - 150);
        } else {
          ctx.fillText(line1, r - 48, 0, r - 150);
        }
        ctx.restore();
      }

      // Inner decorative ring
      ctx.beginPath();
      ctx.arc(cx, cy, 108, 0, Math.PI * 2);
      ctx.fillStyle = "#0d1117";
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = "#cbd5e1";
      ctx.stroke();

      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = 4;
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    shadeColor(hex, percent) {
      try {
        let num = parseInt(hex.replace("#", ""), 16);
        let r = Math.min(255, Math.max(0, (num >> 16) + percent));
        let g = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + percent));
        let b = Math.min(255, Math.max(0, (num & 0x0000ff) + percent));
        return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
      } catch (_) {
        return hex;
      }
    }

    buildWheelGeometry() {
      // Clear previous meshes if rebuilding
      if (this.wheelGroup) {
        this.stageGroup.remove(this.wheelGroup);
      }
      if (this.pointerGroup) {
        this.stageGroup.remove(this.pointerGroup);
      }

      const wheel = this.manager.getActiveWheel();
      const items = wheel.items || [];
      const n = Math.max(1, items.length);

      this.wheelGroup = new THREE.Group();
      this.stageGroup.add(this.wheelGroup);

      // 1. Thick 3D Drum Body
      const drumGeom = new THREE.CylinderGeometry(2.35, 2.42, 0.42, 64);
      drumGeom.rotateX(Math.PI / 2);
      const drumMat = new THREE.MeshStandardMaterial({
        color: 0x161b22,
        metalness: 0.55,
        roughness: 0.35
      });
      const drum = new THREE.Mesh(drumGeom, drumMat);
      drum.position.z = -0.22;
      this.wheelGroup.add(drum);

      // 2. Front Graphic Face Disc
      const faceTex = this.createFaceTexture(items);
      const faceGeom = new THREE.CircleGeometry(2.3, 64);
      const faceMat = new THREE.MeshStandardMaterial({
        map: faceTex,
        roughness: 0.32,
        metalness: 0.08
      });
      const faceMesh = new THREE.Mesh(faceGeom, faceMat);
      faceMesh.position.z = 0.01;
      this.wheelGroup.add(faceMesh);

      // 3. Brushed Metallic Outer Bezel Ring
      const rimGeom = new THREE.TorusGeometry(2.34, 0.09, 20, 64);
      const rimMat = new THREE.MeshStandardMaterial({
        color: 0xd0d7de,
        metalness: 0.82,
        roughness: 0.22
      });
      const rimMesh = new THREE.Mesh(rimGeom, rimMat);
      rimMesh.position.z = 0.02;
      this.wheelGroup.add(rimMesh);

      // 4. 3D Chrome Divider Pegs around circumference
      const pegGeom = new THREE.CylinderGeometry(0.045, 0.045, 0.22, 12);
      pegGeom.rotateX(Math.PI / 2);
      const pegMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        metalness: 0.9,
        roughness: 0.15
      });
      const sliceAngle = (Math.PI * 2) / n;
      for (let i = 0; i < n; i++) {
        const a = Math.PI / 2 - i * sliceAngle;
        const peg = new THREE.Mesh(pegGeom, pegMat);
        peg.position.set(Math.cos(a) * 2.22, Math.sin(a) * 2.22, 0.11);
        this.wheelGroup.add(peg);
      }

      // 5. Center 3D Metallic Hub Cap
      const hubGeom = new THREE.CylinderGeometry(0.46, 0.52, 0.24, 32);
      hubGeom.rotateX(Math.PI / 2);
      const hubMat = new THREE.MeshStandardMaterial({
        color: 0x0d1117,
        metalness: 0.7,
        roughness: 0.25
      });
      const hub = new THREE.Mesh(hubGeom, hubMat);
      hub.position.z = 0.1;
      this.wheelGroup.add(hub);

      const hubRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.48, 0.035, 16, 32),
        new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xf97316, emissiveIntensity: 0.35 })
      );
      hubRing.position.z = 0.21;
      this.wheelGroup.add(hubRing);

      // 6. Articulated Top 3D Pointer Flipper (stationary mount at 12 o'clock)
      this.pointerGroup = new THREE.Group();
      this.pointerGroup.position.set(0, 2.58, 0.2);

      const flipperShape = new THREE.Shape();
      flipperShape.moveTo(-0.18, 0.12);
      flipperShape.lineTo(0.18, 0.12);
      flipperShape.lineTo(0, -0.46);
      flipperShape.closePath();

      const flipperGeom = new THREE.ExtrudeGeometry(flipperShape, {
        depth: 0.1,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.025,
        bevelSegments: 2
      });
      const flipperMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        metalness: 0.5,
        roughness: 0.25,
        emissive: 0xca8a04,
        emissiveIntensity: 0.22
      });
      const flipperMesh = new THREE.Mesh(flipperGeom, flipperMat);
      flipperMesh.position.z = -0.05;
      this.pointerGroup.add(flipperMesh);

      const pivotPin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.18, 16).rotateX(Math.PI / 2),
        rimMat
      );
      pivotPin.position.set(0, 0.06, 0.02);
      this.pointerGroup.add(pivotPin);

      this.stageGroup.add(this.pointerGroup);
    }

    bindPointerDrag() {
      this.canvas.addEventListener("pointerdown", (e) => {
        this.isDragging = true;
        this.dragStartY = e.clientY;
        this.dragLastTime = performance.now();
      });
      window.addEventListener("pointerup", (e) => {
        if (!this.isDragging) return;
        this.isDragging = false;
        const dy = Math.abs(e.clientY - this.dragStartY);
        if (dy > 20 && !this.isSpinning) {
          this.spin(this.onSpinComplete);
        }
      });
    }

    spin(onComplete) {
      if (this.isSpinning) return;
      this.onSpinComplete = onComplete;
      this.isSpinning = true;
      // High energy randomized initial velocity (rad/s)
      this.angularVelocity = 11.5 + Math.random() * 6.5;
      if (window.aacAudio) {
        window.aacAudio.hapticPulse(20);
      }
    }

    getWinnerAtCurrentAngle() {
      const wheel = this.manager.getActiveWheel();
      const items = wheel.items || [];
      const n = items.length;
      if (n === 0) return null;

      // Positive Z rotation turns the wheel counter-clockwise,
      // so slice 0 (at 12 o'clock) moves left and higher-index clockwise slices rotate into 12 o'clock!
      const slice = (Math.PI * 2) / n;
      const normalized = ((this.angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const index = Math.floor(normalized / slice) % n;
      return items[index];
    }

    startLoop() {
      let lastTs = performance.now();
      const tick = (now) => {
        if (this.disposed) return;
        this.rafId = requestAnimationFrame(tick);

        const dt = Math.min((now - lastTs) / 1000, 0.05);
        lastTs = now;

        const wheel = this.manager.getActiveWheel();
        const n = Math.max(1, (wheel.items || []).length);
        const slice = (Math.PI * 2) / n;

        if (this.isSpinning) {
          this.angle += this.angularVelocity * dt;
          // Smooth exponential friction
          this.angularVelocity *= Math.pow(0.46, dt);

          // Peg click detection
          const pegIdx = Math.floor((((this.angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / slice);
          if (pegIdx !== this.lastPegIndex) {
            this.lastPegIndex = pegIdx;
            this.pointerKick = -0.42; // Flipper kicks right as peg passes
            if (window.aacAudio && typeof window.aacAudio.playWheelTick === "function") {
              window.aacAudio.playWheelTick(Math.min(1, this.angularVelocity / 14));
            }
          }

          if (this.angularVelocity < 0.08) {
            this.angularVelocity = 0;
            this.isSpinning = false;
            const winner = this.getWinnerAtCurrentAngle();
            if (winner) {
              this.manager.lastWinner = winner;
              if (window.aacAudio) {
                if (typeof window.aacAudio.playWheelWin === "function") window.aacAudio.playWheelWin();
                window.aacAudio.hapticPulse(35);
                window.aacAudio.speak(`The 3D wheel picked ${winner.name}! Do you want ${winner.name}?`);
              }
              if (typeof this.onSpinComplete === "function") {
                this.onSpinComplete(winner);
              }
            }
          }
        } else {
          // Gentle idle studio shimmer on tilt
          this.stageGroup.rotation.y = Math.sin(now * 0.0006) * 0.05;
        }

        // Spring return on top pointer flipper
        this.pointerKick += (0 - this.pointerKick) * Math.min(1, dt * 16);
        if (this.pointerGroup) {
          this.pointerGroup.rotation.z = this.pointerKick;
        }
        if (this.wheelGroup) {
          this.wheelGroup.rotation.z = this.angle;
        }

        this.renderer.render(this.scene, this.camera);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    dispose() {
      this.disposed = true;
      if (this.rafId) cancelAnimationFrame(this.rafId);
      if (this.renderer) this.renderer.dispose();
    }
  }

  window.FoodWheel3DRenderer = FoodWheel3DRenderer;
})();
