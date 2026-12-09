import React from 'react';
import { Car, Flame, Compass, Package } from 'lucide-react';

interface TitleScreenProps {
  introCompleted: boolean;
  onStartCourierCampaign: () => void;
  onStartFreeMode: () => void;
  onStartChallengesMode: () => void;
  onOpenGarage: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  introCompleted,
  onStartCourierCampaign,
  onStartFreeMode,
  onStartChallengesMode,
  onOpenGarage,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none select-none">
      {/* Top sky scrim */}
      <div
        className="w-full pt-8 sm:pt-10 pb-14 px-6 flex flex-col items-center text-center"
        style={{
          background:
            'linear-gradient(180deg, rgba(14,17,24,0.82) 0%, rgba(14,17,24,0.4) 68%, rgba(14,17,24,0) 100%)',
        }}
      >
        <svg
          width="62"
          height="62"
          viewBox="0 0 68 68"
          fill="none"
          aria-hidden="true"
          className="mb-2.5"
        >
          <circle cx="34" cy="34" r="30" stroke="#E7B85A" strokeWidth="1.4" strokeOpacity="0.7" />
          <path
            d="M34 10L36.8 29L42 49H26L31.2 29L34 10Z"
            stroke="#F6F3EC"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M29 35H39" stroke="#E7B85A" strokeWidth="1.5" />
          <path d="M27.5 42H40.5" stroke="#E7B85A" strokeWidth="1.5" />
          <path d="M16 53H52" stroke="#E7B85A" strokeWidth="1.2" strokeLinecap="round" />
        </svg>

        <p className="text-xs tracking-[0.26em] uppercase text-[#E7B85A] font-medium mb-1.5">
          Coursier Paname · Paris 75 · Secteurs 93 & 94
        </p>

        <h1
          className="font-display text-5xl sm:text-6xl font-semibold tracking-tight text-[#F8F5EE] max-w-2xl"
          style={{ textWrap: 'balance', textShadow: '0 4px 24px rgba(0,0,0,0.45)' }}
        >
          Paname Stories
        </h1>

        <p className="mt-2.5 text-sm sm:text-base text-[#EAE4D7] max-w-xl leading-relaxed">
          Enfourchez votre scooter entre les avenues haussmanniennes, livrez vos colis urgents
          aux commerçants parisiens et préparez vos véhicules au garage.
        </p>
      </div>

      {/* Bottom Mode Selection CTAs & Control Hint Line */}
      <div
        className="w-full pb-8 sm:pb-10 pt-14 px-6 flex flex-col items-center gap-4"
        style={{
          background:
            'linear-gradient(0deg, rgba(14,17,24,0.88) 0%, rgba(14,17,24,0.45) 68%, rgba(14,17,24,0) 100%)',
        }}
      >
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onStartCourierCampaign}
            className="cursor-pointer flex items-center gap-2 px-6 py-3 rounded-lg bg-[#E7B85A] hover:bg-[#f0c770] active:scale-[0.98] text-[#14161C] font-semibold text-sm sm:text-base tracking-wide shadow-lg transition-transform duration-150 whitespace-nowrap"
          >
            <Package className="w-4 h-4" />
            <span>
              {introCompleted
                ? 'Reprendre la route · Paname'
                : 'Prendre son service · Premier Colis'}
            </span>
          </button>

          <button
            type="button"
            onClick={onStartChallengesMode}
            className="cursor-pointer flex items-center gap-2 px-5 py-3 rounded-lg border border-sky-400/60 bg-[#141822]/90 hover:border-sky-300 text-[#F8F5EE] font-semibold text-sm sm:text-base tracking-wide shadow-lg transition-colors whitespace-nowrap"
          >
            <Flame className="w-4 h-4 text-sky-300" />
            <span>Contrats & Défis Express</span>
          </button>

          <button
            type="button"
            onClick={onStartFreeMode}
            className="cursor-pointer flex items-center gap-2 px-4 py-3 rounded-lg border border-white/20 bg-[#141822]/90 hover:border-[#E7B85A]/60 text-[#EAE4D7] font-medium text-sm tracking-wide transition-colors whitespace-nowrap"
          >
            <Compass className="w-4 h-4 text-[#E7B85A]" />
            <span>Mode Libre</span>
          </button>

          <button
            type="button"
            onClick={onOpenGarage}
            className="cursor-pointer flex items-center gap-2 px-4 py-3 rounded-lg border border-white/20 bg-[#141822]/90 hover:border-[#E7B85A]/60 text-[#EAE4D7] font-medium text-sm tracking-wide transition-colors whitespace-nowrap"
          >
            <Car className="w-4 h-4 text-[#E7B85A]" />
            <span>Garage</span>
          </button>
        </div>

        <p className="text-xs sm:text-sm text-[#D6CFC2] tracking-wide text-center">
          ZQSD Conduire · Shift Nitro · Espace Drift · F Monter / Vélib’ · E Parler / Entrer · B Garage · R Radio
        </p>
      </div>
    </div>
  );
};
