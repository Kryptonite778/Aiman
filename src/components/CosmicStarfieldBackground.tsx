import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buildFooterStarBuffers } from './VitteshBlackHole';

interface CosmicStarfieldBackgroundProps {
  starCount?: number;
}

/**
 * Renders the exact same deep-space background stars as the footer (without shooting stars
 * and without a second continuous WebGL loop) so the site background flows seamlessly
 * into the footer at locked 60/120fps on mobile and desktop.
 */
export const CosmicStarfieldBackground: React.FC<CosmicStarfieldBackgroundProps> = ({
  starCount,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const isMobileViewport = window.innerWidth < 768;
    const count = starCount ?? (isMobileViewport ? 420 : 900);
    const { positions, colors, sizes } = buildFooterStarBuffers(count);

    const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 4000);
    const rollRad = (12 * Math.PI) / 180;
    camera.position.set(-0.26, 2, 16.5);
    camera.up.set(Math.sin(rollRad), Math.cos(rollRad), 0);
    camera.lookAt(0, 0, 0);

    const mvVec = new THREE.Vector3();
    const clipVec = new THREE.Vector4();

    let lastW = 0;
    let lastH = 0;

    const drawStaticFooterStars = (force = false) => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      // On mobile browsers, scrolling hides/shows the URL bar (~56px height change).
      // Ignore small vertical-only resizes so the background canvas never redraws during scroll.
      if (!force && w === lastW && Math.abs(h - lastH) < 160) {
        return;
      }
      lastW = w;
      lastH = h;

      const dpr = Math.min(window.devicePixelRatio || 1, isMobileViewport ? 1.0 : 1.5);

      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#060608';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      const viewMatrix = camera.matrixWorldInverse;
      const projMatrix = camera.projectionMatrix;

      ctx.globalCompositeOperation = 'lighter';

      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        mvVec.set(positions[i3], positions[i3 + 1], positions[i3 + 2]).applyMatrix4(viewMatrix);
        if (mvVec.z >= -0.1) continue;

        clipVec.set(mvVec.x, mvVec.y, mvVec.z, 1.0).applyMatrix4(projMatrix);
        if (clipVec.w <= 0.0001) continue;

        const ndcX = clipVec.x / clipVec.w;
        const ndcY = clipVec.y / clipVec.w;
        if (ndcX < -1.05 || ndcX > 1.05 || ndcY < -1.05 || ndcY > 1.05) continue;

        const screenX = (ndcX * 0.5 + 0.5) * canvas.width;
        const screenY = (-ndcY * 0.5 + 0.5) * canvas.height;

        // Exact same sizing & Gaussian sigma math as FOOTER_STAR_VERTEX_SHADER
        const px = sizes[i] * dpr * (340.0 / -mvVec.z);
        const floorSigma = 1.18 * dpr;
        const sigma = Math.max(px * 0.43, floorSigma);
        const gain = Math.min(1.32, Math.max(0.68, px / dpr));
        const radius = Math.max(1.2, sigma * 2.6);

        const r = Math.min(255, Math.round(colors[i3] * 255));
        const g = Math.min(255, Math.round(colors[i3 + 1] * 255));
        const b = Math.min(255, Math.round(colors[i3 + 2] * 255));
        const peakAlpha = Math.min(1, gain * 0.92);

        const grad = ctx.createRadialGradient(screenX, screenY, 0, screenX, screenY, radius);
        grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${peakAlpha.toFixed(3)})`);
        grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${(peakAlpha * 0.36).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(screenX, screenY, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    drawStaticFooterStars(true);

    let resizeTimer = 0;
    const handleResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => drawStaticFooterStars(false), 150);
    };

    window.addEventListener('resize', handleResize, { passive: true });
    return () => {
      window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', handleResize);
    };
  }, [starCount]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none block"
      aria-hidden="true"
    />
  );
};
