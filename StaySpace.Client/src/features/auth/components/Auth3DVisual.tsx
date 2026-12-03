import React, { useEffect, useRef } from 'react';
import { Building2, ShieldCheck, KeyRound, Sparkles } from 'lucide-react';

export const Auth3DVisual: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = canvas.parentElement?.clientWidth || 500);
    let height = (canvas.height = canvas.parentElement?.clientHeight || 650);

    const handleResize = () => {
      if (!canvas.parentElement) return;
      width = canvas.width = canvas.parentElement.clientWidth;
      height = canvas.height = canvas.parentElement.clientHeight;
    };
    window.addEventListener('resize', handleResize);

    // Particle nodes for 3D depth field
    const particles: Array<{
      x: number;
      y: number;
      z: number;
      radius: number;
      speedZ: number;
    }> = [];

    for (let i = 0; i < 60; i++) {
      particles.push({
        x: (Math.random() - 0.5) * width * 1.5,
        y: (Math.random() - 0.5) * height * 1.5,
        z: Math.random() * 800 + 100,
        radius: Math.random() * 2 + 1,
        speedZ: Math.random() * 1.5 + 0.5,
      });
    }

    let angle = 0;

    const render = () => {
      angle += 0.012;
      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;

      // 1. Draw glowing 3D Isometric Grid Floor
      const gridCount = 9;
      const gridSize = 36;
      ctx.save();
      ctx.translate(cx, cy + 90);
      ctx.rotate(-0.48);
      ctx.scale(1, 0.58);

      for (let i = -gridCount; i <= gridCount; i++) {
        const alpha = Math.max(0.08, 0.4 - Math.abs(i) * 0.035);
        ctx.strokeStyle = `rgba(20, 184, 166, ${alpha})`;
        ctx.lineWidth = 1.2;

        ctx.beginPath();
        ctx.moveTo(i * gridSize, -gridCount * gridSize);
        ctx.lineTo(i * gridSize, gridCount * gridSize);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-gridCount * gridSize, i * gridSize);
        ctx.lineTo(gridCount * gridSize, i * gridSize);
        ctx.stroke();
      }
      ctx.restore();

      // 2. Draw 3D Floating Particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.z -= p.speedZ;
        if (p.z <= 10) p.z = 800;

        const fov = 400;
        const scale = fov / (fov + p.z);
        const px = cx + p.x * scale;
        const py = cy + p.y * scale;

        if (px >= 0 && px <= width && py >= 0 && py <= height) {
          ctx.beginPath();
          ctx.arc(px, py, p.radius * scale * 1.5, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(94, 234, 212, ${scale * 0.8})`;
          ctx.fill();
        }
      }

      // 3. Draw Isometric Floating 3D Building Prism
      const boxSize = 75;
      const floatY = Math.sin(angle) * 14;

      ctx.save();
      ctx.translate(cx, cy - 35 + floatY);

      // Top face
      ctx.fillStyle = 'rgba(13, 148, 136, 0.85)';
      ctx.beginPath();
      ctx.moveTo(0, -boxSize * 0.6);
      ctx.lineTo(boxSize, -boxSize * 0.1);
      ctx.lineTo(0, boxSize * 0.4);
      ctx.lineTo(-boxSize, -boxSize * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#5eead4';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Left face
      ctx.fillStyle = 'rgba(15, 118, 110, 0.9)';
      ctx.beginPath();
      ctx.moveTo(-boxSize, -boxSize * 0.1);
      ctx.lineTo(0, boxSize * 0.4);
      ctx.lineTo(0, boxSize * 1.2);
      ctx.lineTo(-boxSize, boxSize * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Right face
      ctx.fillStyle = 'rgba(17, 94, 89, 0.95)';
      ctx.beginPath();
      ctx.moveTo(0, boxSize * 0.4);
      ctx.lineTo(boxSize, -boxSize * 0.1);
      ctx.lineTo(boxSize, boxSize * 0.7);
      ctx.lineTo(0, boxSize * 1.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Holographic glowing ring around the building
      ctx.save();
      ctx.rotate(angle * 0.8);
      ctx.scale(1, 0.4);
      ctx.beginPath();
      ctx.arc(0, 0, boxSize * 1.45, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.6)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([12, 8]);
      ctx.stroke();
      ctx.restore();

      ctx.restore();

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950 flex flex-col items-center justify-between p-10 select-none">
      {/* Background canvas for 3D Isometric Motion */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full pointer-events-none" />

      {/* Top branding badge */}
      <div className="relative z-10 flex items-center gap-2.5 rounded-full bg-white/10 px-4 py-1.5 backdrop-blur-md border border-white/15">
        <Sparkles className="h-4 w-4 text-teal-400 animate-pulse" />
        <span className="text-xs font-semibold tracking-wider text-teal-200 uppercase">
          StaySpace 3D Interactive Ecosystem
        </span>
      </div>

      {/* Floating Info Cards with 3D Hover Parallax */}
      <div className="relative z-10 my-auto text-center max-w-sm">
        <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-teal-600 to-emerald-400 shadow-xl shadow-teal-500/20 mb-4 border border-teal-300/30">
          <Building2 className="h-9 w-9 text-white" />
        </div>
        <h2 className="text-2xl font-black text-white tracking-tight">
          Next-Gen Residential Platform
        </h2>
        <p className="mt-2 text-xs text-slate-300 leading-relaxed">
          Real-time unit &amp; seat availability, instant digital agreements, and verified flats, rooms &amp; hostels across Bangladesh.
        </p>

        {/* Floating Mini Badges */}
        <div className="mt-8 flex justify-center gap-3">
          <div className="flex items-center gap-1.5 rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-left backdrop-blur-sm">
            <KeyRound className="h-4 w-4 text-teal-400" />
            <div>
              <p className="text-[10px] text-slate-400">Smart Booking</p>
              <p className="text-xs font-bold text-white">Instant Lock</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-left backdrop-blur-sm">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <div>
              <p className="text-[10px] text-slate-400">Verified Homes</p>
              <p className="text-xs font-bold text-white">100% Secure</p>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Metrics */}
      <div className="relative z-10 w-full grid grid-cols-3 gap-2 border-t border-white/10 pt-4 text-center">
        <div>
          <p className="text-lg font-bold text-teal-400">8 Divisions</p>
          <p className="text-[10px] text-slate-400">Pan-Bangladesh</p>
        </div>
        <div>
          <p className="text-lg font-bold text-emerald-400">Digital Pay</p>
          <p className="text-[10px] text-slate-400">Instant Rent</p>
        </div>
        <div>
          <p className="text-lg font-bold text-teal-400">AI Powered</p>
          <p className="text-[10px] text-slate-400">Smart Support</p>
        </div>
      </div>
    </div>
  );
};
