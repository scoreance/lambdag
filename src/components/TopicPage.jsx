import { useParams, useNavigate } from "react-router-dom";
import { useStore } from "../context/StoreProvider.jsx";

export default function TopicPage() {
  const { boardId, topicId } = useParams();
  const nav = useNavigate();
  const { state } = useStore();

  const topic = state.topics[topicId];
  const postList = topic
    ? topic.postIds.map((pid) => state.posts[pid]).filter(Boolean)
    : [];

  if (!topic) {
    return (
      <div className="w-screen h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center">
        <div className="text-zinc-600 text-sm">
          topic {topicId} not found
        </div>
      </div>
    );
  }

  return (
    <div className="w-screen h-screen bg-zinc-950 text-zinc-100 p-6 flex flex-col">
      <div className="text-zinc-500 text-xs mb-4">
        board {boardId} / topic {topicId}
      </div>

      <div className="flex-1 overflow-y-auto space-y-3">
        {postList.length === 0 && (
          <div className="text-zinc-600 text-sm">아직 글이 없습니다.</div>
        )}

        {postList.map((post) => (
          <div
            key={post.id}
            className="group border border-zinc-700 rounded-xl p-4 bg-zinc-900/40 hover:bg-zinc-800/40 cursor-pointer transition-colors"
            onClick={() => nav(`/post/${post.id}`)}
          >
            <div className="text-zinc-100 font-semibold">{post.title}</div>
            <div className="text-zinc-400 text-xs line-clamp-2">
              {post.content}
            </div>

            <div className="text-zinc-500 text-[10px] opacity-0 group-hover:opacity-100 transition-opacity">
              created: {new Date(post.createdAt).toLocaleString()}
            </div>
          </div>
        ))}
      </div>

      <button
        className="mt-4 self-start text-[10px] text-emerald-400 border border-emerald-600/40 rounded-lg px-2 py-1 hover:bg-emerald-600/10"
        onClick={() => {
          // TODO: 새 글 추가 UI
        }}
      >
        add post (todo)
      </button>
    </div>
  );
}
