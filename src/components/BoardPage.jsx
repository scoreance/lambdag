import { useParams, useNavigate } from "react-router-dom";
import { useStore } from "../context/StoreProvider.jsx";

export default function BoardPage() {
  const { boardId } = useParams();
  const nav = useNavigate();
  const { state } = useStore();

  const topics = Object.values(state.topics).filter(
    (t) => t.boardId === boardId
  );

  return (
    <div className="w-screen h-screen bg-zinc-950 text-zinc-100 p-6 flex flex-col">
      <div className="text-zinc-500 text-xs mb-4">board {boardId}</div>

      <div className="flex-1 overflow-y-auto space-y-3">
        {topics.length === 0 && (
          <div className="text-zinc-600 text-sm">아직 토픽이 없습니다.</div>
        )}

        {topics.map((topic) => (
          <div
            key={topic.id}
            className="group border border-emerald-600/30 rounded-xl p-4 bg-zinc-900/40 hover:bg-zinc-800/40 cursor-pointer transition-colors"
            onClick={() =>
              nav(`/board/${boardId}/topic/${topic.id}`)
            }
          >
            <div className="text-zinc-100 text-lg font-semibold">
              {topic.title}
            </div>

            <div className="text-zinc-500 text-[10px] opacity-0 group-hover:opacity-100 transition-opacity">
              posts: {topic.postIds.length}
            </div>
          </div>
        ))}
      </div>

      <button
        className="mt-4 self-start text-[10px] text-emerald-400 border border-emerald-600/40 rounded-lg px-2 py-1 hover:bg-emerald-600/10"
        onClick={() => {
          // TODO: 새 토픽 추가 UI
        }}
      >
        add topic (todo)
      </button>
    </div>
  );
}
