import { useNavigate } from "react-router-dom";

export default function Landing() {
  const nav = useNavigate();

  return (
    <div className="w-screen h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center">
      <button
        className="rounded-full border border-emerald-500/40 text-emerald-400 px-8 py-8 text-2xl hover:bg-emerald-500/10 transition-colors"
        onClick={() => nav("/home")}
      >
        ENTER
      </button>
    </div>
  );
}
