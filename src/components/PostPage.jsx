import { useParams } from "react-router-dom";
import { useStore } from "../context/StoreProvider.jsx";
import Tree from "./tree/Tree.jsx";

export default function PostPage() {
  const { postId } = useParams();
  const { state } = useStore();

  const post = state.posts[postId];

  if (!post) {
    return (
      <div className="w-screen h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center">
        <div className="text-zinc-600 text-sm">post {postId} not found</div>
      </div>
    );
  }

  const annotations = post.annotations || [];

  return (
    <div className="w-screen h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      <div className="flex flex-1 overflow-hidden">
        {/* 본문 */}
        <main className="flex-1 p-6 overflow-y-auto text-sm leading-relaxed text-zinc-200">
          <div className="text-zinc-100 text-xl font-semibold mb-4">
            {post.title}
          </div>

          <article className="whitespace-pre-wrap">
            {post.content}
          </article>
        </main>

        {/* 핵심 지적 사이드바 */}
        <aside className="w-64 border-l border-emerald-600/30 p-4 text-[11px] text-zinc-300 overflow-y-auto bg-zinc-900/40">
          <div className="text-emerald-400 text-xs mb-2 font-semibold">
            핵심 지적
          </div>

          {annotations.length === 0 && (
            <div className="text-zinc-600 text-[10px]">
              아직 지적이 없습니다.
            </div>
          )}

          {annotations.map((ann, i) => (
            <div
              key={i}
              className="mb-3 border border-emerald-600/30 rounded-lg p-2 bg-zinc-950/60"
            >
              <div className="text-[10px] text-zinc-400 mb-1">
                {ann.snippet || "인용구 위치"}
              </div>
              <div className="text-[11px] text-zinc-200 whitespace-pre-wrap">
                {ann.comment || "코멘트 내용"}
              </div>
            </div>
          ))}
        </aside>
      </div>

      {/* 논쟁 트리 영역 */}
      <div className="border-t border-emerald-600/30 h-[40vh] bg-zinc-900/30 p-4 text-[10px] text-zinc-400 overflow-hidden">
        <Tree treeData={post.commentTree} />
      </div>
    </div>
  );
}
