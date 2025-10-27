export default function Tree({ treeData }) {
  if (!treeData) {
    return (
      <div className="w-full h-full flex items-center justify-center text-zinc-600">
        (no tree)
      </div>
    );
  }

  return (
    <div className="w-full h-full relative text-[11px] text-zinc-200">
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 border border-emerald-600/40 rounded-xl px-3 py-2 bg-zinc-950/80 shadow-[0_0_20px_rgba(16,185,129,0.3)] text-center">
        {treeData.text || "루트 주장"}
      </div>

      <svg
        className="absolute inset-0 w-full h-full pointer-events-none"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        {/* 나중에 children 간 연결선을 path로 그림 */}
      </svg>
    </div>
  );
}
