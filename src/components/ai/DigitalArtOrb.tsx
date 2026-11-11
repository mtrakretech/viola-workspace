import React, { useEffect, useRef } from 'react';

interface DigitalArtOrbProps {
  isGenerating?: boolean;
  size?: number;
  theme?: 'violet' | 'emerald' | 'gold' | 'cyan';
}

export const DigitalArtOrb: React.FC<DigitalArtOrbProps> = ({
  isGenerating = false,
  size = 280,
  theme = 'violet',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let time = 0;

    const render = () => {
      time += isGenerating ? 0.038 : 0.016;

      const width = canvas.width;
      const height = canvas.height;
      const centerX = width / 2;
      const centerY = height / 2;
      const radius = (width / 2) * 0.76;

      ctx.clearRect(0, 0, width, height);

      // Dynamic outer ethereal aura based on theme
      const glowGrad = ctx.createRadialGradient(
        centerX,
        centerY,
        radius * 0.35,
        centerX,
        centerY,
        radius * 1.45
      );
      if (theme === 'emerald') {
        glowGrad.addColorStop(0, 'rgba(16, 185, 129, 0.45)');
        glowGrad.addColorStop(0.5, 'rgba(5, 150, 105, 0.18)');
      } else if (theme === 'gold') {
        glowGrad.addColorStop(0, 'rgba(245, 158, 11, 0.45)');
        glowGrad.addColorStop(0.5, 'rgba(217, 119, 6, 0.18)');
      } else if (theme === 'cyan') {
        glowGrad.addColorStop(0, 'rgba(6, 182, 212, 0.45)');
        glowGrad.addColorStop(0.5, 'rgba(14, 116, 144, 0.18)');
      } else {
        glowGrad.addColorStop(0, 'rgba(147, 51, 234, 0.5)');
        glowGrad.addColorStop(0.5, 'rgba(112, 38, 237, 0.22)');
      }
      glowGrad.addColorStop(1, 'rgba(10, 5, 20, 0)');

      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius * 1.45, 0, Math.PI * 2);
      ctx.fill();

      // Outer delicate orbital ring
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(centerX, centerY, radius * 1.22, radius * 0.48, time * 0.35, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      // Outer second orbital ring counter-rotating
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(centerX, centerY, radius * 1.18, radius * 0.42, -time * 0.28, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(196, 181, 253, 0.15)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();

      // Draw Sphere Body (clipped)
      ctx.save();
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
      ctx.clip();

      // Sphere base core gradient
      const sphereBg = ctx.createRadialGradient(
        centerX - radius * 0.35,
        centerY - radius * 0.35,
        radius * 0.05,
        centerX,
        centerY,
        radius
      );
      if (theme === 'emerald') {
        sphereBg.addColorStop(0, '#065F46');
        sphereBg.addColorStop(0.35, '#042F2E');
        sphereBg.addColorStop(0.7, '#021F1F');
        sphereBg.addColorStop(1, '#020F0F');
      } else if (theme === 'gold') {
        sphereBg.addColorStop(0, '#78350F');
        sphereBg.addColorStop(0.35, '#451A03');
        sphereBg.addColorStop(0.7, '#270E02');
        sphereBg.addColorStop(1, '#0F0501');
      } else if (theme === 'cyan') {
        sphereBg.addColorStop(0, '#155E75');
        sphereBg.addColorStop(0.35, '#262626');
        sphereBg.addColorStop(0.7, '#161616');
        sphereBg.addColorStop(1, '#0a0a0a');
      } else {
        sphereBg.addColorStop(0, '#525252');
        sphereBg.addColorStop(0.35, '#363636');
        sphereBg.addColorStop(0.7, '#1e1e1e');
        sphereBg.addColorStop(1, '#0a0a0a');
      }

      ctx.fillStyle = sphereBg;
      ctx.fillRect(0, 0, width, height);

      // Render 3D Ribbed Spiral Waves (flowing iridescent vortex lines with high rib density)
      const numLines = 110;
      const rotationAngle = time * 0.95;
      ctx.lineWidth = 1.15;

      for (let i = 0; i < numLines; i++) {
        const phi = (i / numLines) * Math.PI;
        const thetaOffset = (i / numLines) * Math.PI * 4 + rotationAngle;

        ctx.beginPath();

        const ribProgress = (Math.sin(i * 0.22 + time) + 1) / 2;
        const alpha = 0.22 + 0.75 * Math.sin(phi);

        let r = 160 + 80 * ribProgress;
        let g = 110 + 75 * Math.sin(thetaOffset * 0.5);
        let b = 245 + 10 * ribProgress;

        if (theme === 'emerald') {
          r = 40 + 50 * ribProgress;
          g = 180 + 70 * ribProgress;
          b = 140 + 60 * Math.sin(thetaOffset * 0.5);
        } else if (theme === 'gold') {
          r = 235 + 20 * ribProgress;
          g = 175 + 50 * Math.sin(thetaOffset * 0.5);
          b = 50 + 60 * ribProgress;
        } else if (theme === 'cyan') {
          r = 45 + 50 * ribProgress;
          g = 200 + 50 * ribProgress;
          b = 240 + 15 * Math.sin(thetaOffset * 0.5);
        }

        ctx.strokeStyle = `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha})`;

        let firstPoint = true;
        const steps = 96;

        for (let j = 0; j <= steps; j++) {
          const t = (j / steps) * Math.PI * 2;
          const u = t + thetaOffset;
          const v = phi + Math.sin(t * 2.5 + time * 1.2) * 0.38;

          const sinV = Math.sin(v);
          const cosV = Math.cos(v);
          const sinU = Math.sin(u);
          const cosU = Math.cos(u);

          const tilt = 0.42;
          const x3d = radius * sinV * cosU;
          const y3d = radius * (cosV * Math.cos(tilt) - sinV * sinU * Math.sin(tilt));
          const z3d = radius * (cosV * Math.sin(tilt) + sinV * sinU * Math.cos(tilt));

          const k = 420 / (420 + z3d);
          const px = centerX + x3d * k;
          const py = centerY + y3d * k;

          if (z3d > -radius * 0.48) {
            if (firstPoint) {
              ctx.moveTo(px, py);
              firstPoint = false;
            } else {
              ctx.lineTo(px, py);
            }
          } else {
            firstPoint = true;
          }
        }
        ctx.stroke();
      }

      // Layer 1: Primary Sharp Specular Glint (Simulating glossy curved studio light key)
      const primarySpecular = ctx.createRadialGradient(
        centerX - radius * 0.38,
        centerY - radius * 0.40,
        radius * 0.02,
        centerX - radius * 0.38,
        centerY - radius * 0.40,
        radius * 0.42
      );
      primarySpecular.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      primarySpecular.addColorStop(0.25, 'rgba(245, 238, 255, 0.55)');
      primarySpecular.addColorStop(0.6, 'rgba(216, 180, 254, 0.18)');
      primarySpecular.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.fillStyle = primarySpecular;
      ctx.fillRect(0, 0, width, height);

      // Layer 2: Wide Metallic-Glass Sheen with Depth Projection
      const metallicGlassSheen = ctx.createLinearGradient(
        centerX - radius * 0.7,
        centerY - radius * 0.7,
        centerX + radius * 0.5,
        centerY + radius * 0.5
      );
      metallicGlassSheen.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
      metallicGlassSheen.addColorStop(0.2, 'rgba(235, 220, 255, 0.20)');
      metallicGlassSheen.addColorStop(0.5, 'rgba(168, 85, 247, 0.0)');
      metallicGlassSheen.addColorStop(0.85, 'rgba(255, 255, 255, 0.12)');
      metallicGlassSheen.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.fillStyle = metallicGlassSheen;
      ctx.fillRect(0, 0, width, height);

      // Layer 3: Secondary Ambient Reflection (Bounce Light from lower-right)
      const secondaryBounce = ctx.createRadialGradient(
        centerX + radius * 0.32,
        centerY + radius * 0.36,
        radius * 0.05,
        centerX + radius * 0.32,
        centerY + radius * 0.36,
        radius * 0.55
      );
      secondaryBounce.addColorStop(0, 'rgba(196, 181, 253, 0.22)');
      secondaryBounce.addColorStop(0.5, 'rgba(139, 92, 246, 0.08)');
      secondaryBounce.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.fillStyle = secondaryBounce;
      ctx.fillRect(0, 0, width, height);

      // Deep shadow bottom-right for spherical occlusion
      const shadowGrad = ctx.createRadialGradient(
        centerX + radius * 0.45,
        centerY + radius * 0.45,
        0,
        centerX + radius * 0.45,
        centerY + radius * 0.45,
        radius * 0.98
      );
      shadowGrad.addColorStop(0, 'rgba(4, 1, 10, 0.72)');
      shadowGrad.addColorStop(0.65, 'rgba(4, 1, 10, 0.35)');
      shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.fillStyle = shadowGrad;
      ctx.fillRect(0, 0, width, height);

      ctx.restore();

      // Precision Rim light with Fresnel Edge Sheen
      ctx.save();
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
      ctx.lineWidth = 2.2;

      const rimGrad = ctx.createLinearGradient(
        centerX - radius,
        centerY - radius,
        centerX + radius,
        centerY + radius
      );
      rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      rimGrad.addColorStop(0.3, 'rgba(216, 180, 254, 0.55)');
      rimGrad.addColorStop(0.7, 'rgba(147, 51, 234, 0.25)');
      rimGrad.addColorStop(1, 'rgba(88, 28, 135, 0.15)');

      ctx.strokeStyle = rimGrad;
      ctx.stroke();
      ctx.restore();

      if (!reducedMotion.matches) animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [isGenerating, size, theme]);

  return (
    <div className="relative flex items-center justify-center select-none pointer-events-none">
      <canvas
        ref={canvasRef}
        width={size * 2}
        height={size * 2}
        style={{ width: `${size}px`, height: `${size}px` }}
        className="transition-transform duration-500 will-change-transform"
      />
    </div>
  );
};
