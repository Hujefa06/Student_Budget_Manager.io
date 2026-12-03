import React from 'react';
import { useFinance } from '../../context/useFinance';

export const AnimatedBackground: React.FC = () => {
  const { settings } = useFinance();
  const isLight = settings.theme === 'light';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
    >
      {/* Base gradient canvas */}
      <div
        className={`absolute inset-0 transition-colors duration-500 ${
          isLight
            ? 'bg-gradient-to-br from-[#eef4ff] via-[#f5f3ff] to-[#e0f7fa]'
            : 'bg-gradient-to-br from-[#050816] via-[#0a1026] to-[#081229]'
        }`}
      />

      {/* Subtle architectural fintech grid */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `linear-gradient(to right, var(--grid-line) 1px, transparent 1px), linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px)`,
          backgroundSize: '48px 48px',
        }}
      />

      {/* Animated gradient orbs */}
      <div
        className={`animate-orb-a absolute -top-28 -left-24 h-[440px] w-[440px] rounded-full blur-[110px] ${
          isLight ? 'bg-blue-400/25' : 'bg-purple-600/28'
        }`}
      />
      <div
        className={`animate-orb-b absolute top-1/3 -right-28 h-[480px] w-[480px] rounded-full blur-[125px] ${
          isLight ? 'bg-cyan-400/22' : 'bg-blue-600/26'
        }`}
      />
      <div
        className={`animate-orb-a absolute -bottom-32 left-1/3 h-[420px] w-[420px] rounded-full blur-[120px] ${
          isLight ? 'bg-indigo-400/20' : 'bg-cyan-500/20'
        }`}
      />

      {/* Lightweight floating 3D geometric financial accents */}
      <div
        className={`animate-float-slow absolute top-24 right-[12%] hidden h-20 w-20 rounded-2xl border backdrop-blur-md lg:block ${
          isLight
            ? 'border-indigo-300/40 bg-white/40 shadow-lg'
            : 'border-cyan-400/20 bg-gradient-to-br from-cyan-500/10 to-purple-500/10 shadow-[0_0_40px_rgba(34,211,238,0.12)]'
        }`}
        style={{ transform: 'rotate(18deg)' }}
      />
      <div
        className={`animate-float-slow absolute bottom-28 left-[8%] hidden h-14 w-14 rounded-full border backdrop-blur-md md:block ${
          isLight
            ? 'border-cyan-400/40 bg-cyan-100/50'
            : 'border-purple-400/25 bg-gradient-to-tr from-purple-500/15 to-blue-500/15'
        }`}
        style={{ animationDelay: '2.5s' }}
      />
    </div>
  );
};
