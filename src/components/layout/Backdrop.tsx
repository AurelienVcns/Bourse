/** Fixed atmospheric layers: graph-paper grid, soft light pools and film grain. */
export function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div
        className="absolute inset-0 opacity-[0.5]"
        style={{
          backgroundImage:
            'linear-gradient(rgb(var(--ink) / 0.035) 1px, transparent 1px), linear-gradient(90deg, rgb(var(--ink) / 0.035) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage: 'radial-gradient(ellipse 80% 60% at 50% 0%, #000 30%, transparent 75%)',
        }}
      />
      <div className="absolute -top-[30vh] left-[12%] h-[70vh] w-[60vw] rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--color-volt)_7%,transparent),transparent)]" />
      <div className="absolute -top-[10vh] right-[-10%] h-[60vh] w-[50vw] rounded-full bg-[radial-gradient(closest-side,rgb(55_172_217/0.06),transparent)]" />
      <div className="absolute bottom-[-30vh] left-[-10%] h-[70vh] w-[60vw] rounded-full bg-[radial-gradient(closest-side,rgb(116_83_204/0.06),transparent)]" />
      <div className="grain" />
    </div>
  );
}
