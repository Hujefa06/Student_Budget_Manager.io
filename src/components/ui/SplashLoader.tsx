import React from 'react';
import { Wallet } from 'lucide-react';

export const SplashLoader: React.FC = () => {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060918] text-white">
      <div className="relative flex flex-col items-center gap-5">
        <div className="relative flex h-20 w-20 items-center justify-center">
          <div className="animate-spin-slow absolute inset-0 rounded-2xl border-2 border-dashed border-cyan-400/50" />
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 via-purple-600 to-cyan-500 shadow-[0_0_40px_rgba(34,211,238,0.45)]">
            <Wallet className="h-8 w-8 text-white" />
          </div>
        </div>
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight">
            Spend <span className="text-cyan-400">Wise</span>
          </h1>
          <p className="mt-1 text-xs uppercase tracking-[0.22em] text-slate-400">
            Loading Offline Vault...
          </p>
        </div>
        <div className="h-1.5 w-48 overflow-hidden rounded-full bg-slate-800">
          <div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-500" />
        </div>
      </div>
    </div>
  );
};
