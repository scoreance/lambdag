import React from "react";
import { Link } from "react-router-dom";

export default function SearchOverlay({ query, topics, posts, onClose, boardId }) {
  return (
    <div className="absolute inset-0 bg-zinc-950/95 text-zinc-100 leading-relaxed flex select-none">
      {/* 왼쪽: 주제들 */}
      <div className="w-1/2 border-r border-emerald-600/30 flex flex-col bg-zinc-900/20 backdrop-blur-[2px]">
        <div className="px-4 py-2 border-b border-emerald-600/30 text-emerald-400">
          “{query}” 가 들어간 주제
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {topics.length === 0 && (
            <div className="text-zinc-600">없음</div>
          )}
          {topics.map((t) => (
          <Link
              key={t.id}
              to={`/board/${boardId}/topic/${t.id}`}
              className="block border border-emerald-600/30 rounded-xl p-3 bg-zinc-950/60 hover:bg-zinc-900/60 transition-colors"
              onClick={onClose}
          >
              <div className="text-zinc-100">
              {t.title}
              </div>
              <div className="text-zinc-500">
              {new Date(t.created_at).toLocaleString()}
              </div>
          </Link>
          ))}

        </div>
      </div>

      {/* 오른쪽: 글들 */}
      <div className="w-1/2 flex flex-col bg-zinc-900/10 backdrop-blur-[2px]">
        <div className="px-4 py-2 border-b border-emerald-600/30 text-emerald-400">
          “{query}” 가 들어간 글
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {posts.length === 0 && (
            <div className="text-zinc-600">없음</div>
          )}
          {posts.map((p) => (
          <Link
              key={p.id}
              to={`/post/${p.id}`}
              className="block border border-zinc-700/60 rounded-xl p-3 bg-zinc-950/60 hover:bg-zinc-900/60 transition-colors"
              onClick={onClose}
          >
              <div className="text-zinc-100 mb-1">
              {p.title}
              </div>
              <div className="text-zinc-400 whitespace-pre-wrap leading-relaxed max-h-24 overflow-hidden">
              {p.content}
              </div>
              <div className="text-zinc-600 mt-1">
              {new Date(p.created_at).toLocaleString()}
              </div>
          </Link>
          ))}

        </div>
      </div>

      {/* 닫기 */}
      <button
        className="absolute top-2 right-2 border border-zinc-600/50 rounded-md px-2 py-1 text-zinc-400 bg-zinc-950/80 hover:bg-zinc-800/60"
        onClick={onClose}
      >
        닫기
      </button>
    </div>
  );
}
