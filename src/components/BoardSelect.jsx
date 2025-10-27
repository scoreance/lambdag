import { useNavigate } from "react-router-dom";
import { useStore } from "../context/StoreProvider.jsx";

export default function BoardSelect() {
  const nav = useNavigate();
  const { state } = useStore();

  return (
    <div className="relative w-screen h-screen bg-zinc-950 text-zinc-100 select-none">
      {/* 왼쪽: 게시판 1 */}
      <div
        className="absolute inset-y-0 left-0 w-1/2 flex items-center justify-center cursor-pointer bg-zinc-900/40 hover:bg-zinc-800/40 transition-colors"
        onClick={() => nav("/board/1")}
      >
        <div className="text-5xl font-semibold text-emerald-400 pointer-events-none">
          1
        </div>
      </div>

      {/* 오른쪽: 게시판 2 */}
      <div
        className="absolute inset-y-0 right-0 w-1/2 flex items-center justify-center cursor-pointer bg-zinc-900/60 hover:bg-zinc-800/60 transition-colors"
        onClick={() => nav("/board/2")}
      >
        <div className="text-5xl font-semibold text-zinc-400 pointer-events-none">
          2
        </div>
      </div>

      {/* 중앙 경계선 */}
      <div className="absolute inset-y-0 left-1/2 w-px bg-zinc-600/40 pointer-events-none" />

      {/* 중앙의 독재자의 말 */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex items-center justify-center">
        <div className="rounded-full bg-zinc-950/90 border border-emerald-600/40 shadow-[0_0_40px_rgba(16,185,129,0.3)] text-xs leading-relaxed text-zinc-200 w-[220px] h-[220px] max-w-[60vw] max-h-[60vw] p-6 flex items-center justify-center text-center">
          {state.dictatorMessage || "독재자의 말 준비중"}
        </div>
      </div>
    </div>
  );
}
