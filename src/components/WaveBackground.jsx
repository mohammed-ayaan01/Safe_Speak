import React, { useEffect, useRef } from 'react';

/**
 * WaveBackground
 * High-performance, organic multi-layered wave animation inspired by oorwin.ai
 * Colors: Soothing luminous white, mint green, sage, and emerald gradients.
 */
export default function WaveBackground() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animationFrameId;
    let width, height;

    // Handle high DPI displays
    const handleResize = () => {
      const dpr = window.devicePixelRatio || 1;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.scale(dpr, dpr);
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    // Multi-layer wave definition
    let step = 0;
    const waves = [
      {
        frequency: 0.0018,
        amplitude: 65,
        speed: 0.008,
        offsetY: 0.68,
        colors: [
          'rgba(240, 253, 244, 0.95)', // brand-50
          'rgba(209, 250, 229, 0.7)',
          'rgba(167, 243, 208, 0.4)'
        ],
        phaseShift: 0
      },
      {
        frequency: 0.0022,
        amplitude: 85,
        speed: 0.006,
        offsetY: 0.74,
        colors: [
          'rgba(220, 252, 231, 0.75)',
          'rgba(110, 231, 183, 0.35)',
          'rgba(52, 211, 153, 0.2)'
        ],
        phaseShift: 2.1
      },
      {
        frequency: 0.0012,
        amplitude: 110,
        speed: 0.004,
        offsetY: 0.82,
        colors: [
          'rgba(167, 243, 208, 0.5)',
          'rgba(52, 211, 153, 0.3)',
          'rgba(16, 185, 129, 0.15)'
        ],
        phaseShift: 4.2
      },
      {
        frequency: 0.0028,
        amplitude: 50,
        speed: 0.010,
        offsetY: 0.88,
        colors: [
          'rgba(110, 231, 183, 0.4)',
          'rgba(16, 185, 129, 0.25)',
          'rgba(5, 150, 105, 0.12)'
        ],
        phaseShift: 1.2
      }
    ];

    // Floating ambient soothing particles
    const particles = Array.from({ length: 30 }, () => ({
      x: Math.random() * (width || 1200),
      y: Math.random() * (height || 800),
      radius: Math.random() * 3 + 1.5,
      speedX: (Math.random() - 0.5) * 0.3,
      speedY: -Math.random() * 0.4 - 0.1,
      alpha: Math.random() * 0.5 + 0.2
    }));

    const render = () => {
      step += 1;
      ctx.clearRect(0, 0, width, height);

      // 1. Soft radial ambient background gradients
      const bgGrad = ctx.createRadialGradient(
        width * 0.5, height * 0.25, 50,
        width * 0.5, height * 0.5, Math.max(width, height)
      );
      bgGrad.addColorStop(0, '#ffffff');
      bgGrad.addColorStop(0.5, '#f7fef9');
      bgGrad.addColorStop(1, '#ecfdf5');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Top corner soft emerald glow
      const topGlow = ctx.createRadialGradient(width * 0.85, height * 0.1, 10, width * 0.85, height * 0.1, 400);
      topGlow.addColorStop(0, 'rgba(52, 211, 153, 0.18)');
      topGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = topGlow;
      ctx.fillRect(0, 0, width, height);

      const leftGlow = ctx.createRadialGradient(width * 0.1, height * 0.35, 10, width * 0.1, height * 0.35, 450);
      leftGlow.addColorStop(0, 'rgba(167, 243, 208, 0.25)');
      leftGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = leftGlow;
      ctx.fillRect(0, 0, width, height);

      // 2. Draw Gentle Floating Soothing Orbs
      particles.forEach((p) => {
        p.x += p.speedX;
        p.y += p.speedY;
        if (p.y < -10) {
          p.y = height + 10;
          p.x = Math.random() * width;
        }
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(16, 185, 129, ${p.alpha * 0.4})`;
        ctx.fill();
      });

      // 3. Draw Multi-layered smooth sine/cosine waves
      waves.forEach((w, index) => {
        const baseY = height * w.offsetY;
        ctx.beginPath();
        ctx.moveTo(0, height);

        for (let x = 0; x <= width; x += 6) {
          // Compound wave synthesis for natural organic liquid motion
          const primary = Math.sin(x * w.frequency + step * w.speed + w.phaseShift) * w.amplitude;
          const secondary = Math.cos(x * (w.frequency * 0.6) - step * (w.speed * 0.8)) * (w.amplitude * 0.35);
          const tertiary = Math.sin(x * (w.frequency * 1.5) + step * (w.speed * 1.2)) * (w.amplitude * 0.15);
          const y = baseY + primary + secondary + tertiary;
          if (x === 0) {
            ctx.lineTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }

        ctx.lineTo(width, height);
        ctx.closePath();

        // Wave Fill Gradient
        const waveGrad = ctx.createLinearGradient(0, baseY - w.amplitude, width, height);
        waveGrad.addColorStop(0, w.colors[0]);
        waveGrad.addColorStop(0.5, w.colors[1]);
        waveGrad.addColorStop(1, w.colors[2]);

        ctx.fillStyle = waveGrad;
        ctx.fill();

        // Delicate highlight crest along the wave edge
        if (index >= 1) {
          ctx.strokeStyle = `rgba(255, 255, 255, ${0.4 + index * 0.15})`;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      });

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden">
      <canvas ref={canvasRef} className="w-full h-full block" />
      {/* Subtle top ambient vignette grid */}
      <div 
        className="absolute inset-0 opacity-[0.025]"
        style={{
          backgroundImage: `radial-gradient(#059669 1px, transparent 1px)`,
          backgroundSize: '28px 28px'
        }}
      />
    </div>
  );
}
