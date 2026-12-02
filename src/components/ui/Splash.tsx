/** First frame while the saved demo loads. No text: language isn't known yet. */
export function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center bg-paper" aria-busy="true">
      <div className="splash-mark grid size-20 place-items-center rounded-[26px] bg-brand shadow-lg">
        <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="var(--brand-ink)" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M4 11a8 6 0 0 1 16 0z" />
          <path d="M3 14h18" />
          <path d="M4 17h16a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" />
        </svg>
      </div>
    </div>
  );
}
