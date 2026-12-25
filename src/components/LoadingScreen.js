'use client';

/**
 * Loading screen ber-animasi (CSS murni, tanpa dependency) dengan identitas Umalink.
 * - Logo "app icon" muncul (pop-in) + float halus
 * - Ring gradien berputar + titik mengorbit
 * - Wordmark UMALINK & progress bar indeterminate
 */
export default function LoadingScreen({ tagline = 'Memuat halaman…' }) {
  return (
    <div
      className="ul-load fixed inset-0 z-[60] grid place-items-center overflow-hidden"
      style={{ background: 'linear-gradient(135deg,#17A2E0 0%,#2E5BC8 55%,#243CA0 100%)' }}
    >
      {/* blob dekoratif */}
      <div className="ul-blob absolute rounded-full bg-white/10 blur-2xl"
        style={{ width: 340, height: 340, top: '-12%', right: '-8%' }} />
      <div className="ul-blob ul-blob2 absolute rounded-full bg-cyan-300/15 blur-2xl"
        style={{ width: 300, height: 300, bottom: '-10%', left: '-10%' }} />

      <div className="relative flex flex-col items-center">
        {/* Logo + ring + orbit */}
        <div className="relative grid place-items-center" style={{ width: 200, height: 200 }}>
          {/* ring gradien berputar */}
          <div className="ul-spin absolute rounded-full"
            style={{
              width: 184, height: 184,
              background: 'conic-gradient(from 0deg,#ffffff00,#ffffff,#7ee8ff,#ffffff00 65%)',
              WebkitMask: 'radial-gradient(farthest-side, transparent calc(100% - 5px), #000 calc(100% - 4px))',
              mask: 'radial-gradient(farthest-side, transparent calc(100% - 5px), #000 calc(100% - 4px))',
            }} />
          {/* titik mengorbit */}
          <div className="ul-spin absolute" style={{ width: 184, height: 184 }}>
            <span className="absolute left-1/2 -top-1 -translate-x-1/2 w-3 h-3 rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,0.9)]" />
          </div>

          {/* Logo */}
          <div className="ul-pop">
            <img
              src="/umalink-logo.png"
              alt="Umalink"
              width={128}
              height={128}
              className="ul-float rounded-[28px] shadow-2xl"
              style={{ display: 'block' }}
            />
          </div>
        </div>

        {/* Wordmark */}
        <div className="ul-word mt-7 text-white font-extrabold text-2xl pl-[0.35em]">UMALINK</div>
        <div className="ul-sub mt-1.5 text-white/70 text-sm">{tagline}</div>

        {/* Progress indeterminate */}
        <div className="mt-6 h-1 w-48 rounded-full bg-white/20 overflow-hidden">
          <div className="ul-bar h-full w-1/3 rounded-full bg-white" />
        </div>
      </div>

      <style jsx>{`
        .ul-load { animation: ul-fade 0.25s ease-out both; }
        .ul-blob { animation: ul-blob 6s ease-in-out infinite; }
        .ul-blob2 { animation-duration: 7s; animation-delay: 0.6s; }
        .ul-spin { animation: ul-spin 2.6s linear infinite; }
        .ul-float { animation: ul-float 2.4s ease-in-out infinite; }
        .ul-pop { animation: ul-pop 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) 0.1s both; }
        .ul-word { animation: ul-word 0.6s ease-out 0.35s both; letter-spacing: 0.35em; }
        .ul-sub { animation: ul-fade 0.5s ease-out 0.6s both; }
        .ul-bar { animation: ul-bar 1.1s ease-in-out infinite; }

        @keyframes ul-fade { from { opacity: 0; } to { opacity: 1; } }
        @keyframes ul-blob {
          0%, 100% { transform: scale(1); opacity: 0.5; }
          50% { transform: scale(1.15); opacity: 0.8; }
        }
        @keyframes ul-spin { to { transform: rotate(360deg); } }
        @keyframes ul-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }
        @keyframes ul-pop {
          from { transform: scale(0.6) rotate(-8deg); opacity: 0; }
          to { transform: scale(1) rotate(0deg); opacity: 1; }
        }
        @keyframes ul-word {
          from { opacity: 0; transform: translateY(10px); letter-spacing: 0.5em; }
          to { opacity: 1; transform: translateY(0); letter-spacing: 0.35em; }
        }
        @keyframes ul-bar {
          0% { transform: translateX(-120%); }
          100% { transform: translateX(320%); }
        }
      `}</style>
    </div>
  );
}
