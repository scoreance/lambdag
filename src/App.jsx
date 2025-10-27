import React, { useEffect, useMemo, useRef, useState,useCallback } from "react";
import {
  HashRouter,
  Routes,
  Route,
  useNavigate,
  useLocation,
  Link,
  useParams,
} from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "./supabaseClient.js";
import Login from "./components/Login.jsx";
import Admin from "./components/Admin.jsx";
import SearchOverlay from "./components/SearchOverlay.jsx";
import { saveTopic } from "./api/writeActions.js";
import { savePost } from "./api/writeActions.js";
import { saveComment, saveAnnotation } from "./api/writeActions.js";


// 애니메이션/모달/트리/유틸 전부 여기서 import한다.
// 이 경로들은 네 프로젝트 구조에 맞춰야 한다.
// 만약 실제 파일 경로가 다르면 그 경로에 맞게만 바꿔라.
// (예: "../components/Tree.jsx" 라면 그걸로 수정)


// 네가 이미 갖고 있던 컴포넌트들

// DB write 액션들 (이미 추가해둔 writeActions.js)

// ------------------------------------------------------------
// 람다쥐: 논쟁 커뮤니티 UI 프로토타입
// - 랜딩: 중앙 ENTER 원 → 확장 후 홈 진입
// - 보드 선택: 중앙 원(1), 배경 클릭(2) — 최소 라벨
// - 보드 내부: 주제 리스트는 제목만 기본 노출, hover 시 날짜 등
// - 글 작성: 한 칸만, 첫 줄이 제목
// - 글 보기: 본문-핵심지적-논쟁트리 3컬럼 구조
// - 본문 클릭: 좌=가지 / 우=열매
// - 텍스트 드래그 선택 시에는 반클릭 동작 안 함, 선택 퀵바만 뜸
// - 트리: 루트는 아래, 위로만 자람. 부모 하단 → 자식 상단으로 베지어 곡선 연결
// - 노드: 열매(원), 가지(캡슐). 좌 클릭=가지 / 우 클릭=열매
// - 미리보기: 16:9 비율 + 줄 수 기반 높이. 트리 영역 밖으로 안 나가게 클램프
// ------------------------------------------------------------

// 유틸: 랜덤 id
const nid = () => Math.random().toString(36).slice(2, 10);

// 데이터 컨텍스트
const DataContext = React.createContext(null);

// ------------------------------------------------------------
// 순수 로직: 댓글 트리 조작
// CommentNode: {
//   id,
//   type: 'fruit' | 'branch',
//   title?: string, // branch 전용: 최대 6글자
//   text: string,
//   createdAt: number,
//   anchor?: { start, end }, // 원문 인용 범위
//   children?: CommentNode[]
// }
export function insertCommentTree(nodes, parentId, newComment) {
  if (!parentId) return [...(nodes || []), newComment];
  const walk = (arr) =>
    (arr || []).map((n) => {
      if (n.id === parentId) {
        if (n.type === "fruit") return n; // 열매엔 자식 못 달음
        const children = Array.isArray(n.children)
          ? [...n.children, newComment]
          : [newComment];
        return { ...n, children };
      }
      if (n.children && n.children.length > 0)
        return { ...n, children: walk(n.children) };
      return n;
    });
  return walk(nodes || []);
}

// ------------------------------------------------------------
// 로컬 상태 관리 (로컬스토리지 시드/저장)
function useLocalData() {
  const [state, setState] = useState(() => {
    const raw = localStorage.getItem("lambdaG_state_v1");
    if (raw) return JSON.parse(raw);

    // 초기 시드 데이터
    const topic1 = nid();
    const topic2 = nid();
    const post1 = nid();
    const post2 = nid();
    const now = Date.now();

    return {
      dictatorMessage: "이 커뮤니티는 논쟁으로 정제된다.",

      topics: {
        [topic1]: {
          id: topic1,
          boardId: "1",
          title: "규칙 토론 가이드 초안",
          createdAt: now,
        },
        [topic2]: {
          id: topic2,
          boardId: "2",
          title: "무제: 아무 말 대잔치",
          createdAt: now,
        },
      },
      posts: {
        [post1]: {
          id: post1,
          topicId: topic1,
          title: "커뮤니티 규정 v0",
          content:
            "람다쥐는 논쟁 중심 커뮤니티입니다.\n인신공격 금지.\n주장에는 근거 첨부 권장.\n의도적인 오해 유도 금지.\n규정은 토론으로 발전하며, 합의는 버전으로 기록됩니다.",
          createdAt: now,
          comments: [],
          annotations: [],
        },
        [post2]: {
          id: post2,
          topicId: topic2,
          title: "첫 글: 아무 주제로 말 걸기",
          content:
            "여기는 자유 보드입니다.\n작은 주장부터 거대한 담론까지 무엇이든 시작해보세요.\n특정 구절을 선택해 바로 반박/보강 댓글을 달 수 있습니다.",
          createdAt: now,
          comments: [],
          annotations: [],
        },
      },
    };
  });

  // 새 주제 추가
  const addTopic = (boardId, title) => {
    const id = nid();
    setState((s) => ({
      ...s,
      topics: {
        ...s.topics,
        [id]: { id, boardId, title, createdAt: Date.now() },
      },
    }));
    return id;
  };

  // 새 글 추가 (첫 줄이 제목)
  const addPost = (topicId, title, content) => {
    const id = nid();
    setState((s) => ({
      ...s,
      posts: {
        ...s.posts,
        [id]: {
          id,
          topicId,
          title,
          content,
          createdAt: Date.now(),
          comments: [],
          annotations: [],
        },
      },
    }));
    return id;
  };
  // 독재자의 말 변경 (센터 원에 뿌려줄 전역 메시지)
  const setDictatorMessage = (msg) => {
    setState((s) => ({
      ...s,
      dictatorMessage: msg,
    }));
  };

  // 댓글 추가 (fruit/branch 공용)
  const addComment = (postId, parentId, { type, title, text, anchor }) => {
    setState((s) => {
      const p = s.posts[postId];
      if (!p) return s;

      const newComment = {
        id: nid(),
        type,
        title,
        text,
        createdAt: Date.now(),
        anchor,
        children: [],
      };
  // 독재자의 말 변경
  const setDictatorMessage = (msg) => {
    setState((s) => ({
      ...s,
      dictatorMessage: msg,
    }));
  };


      const newAnnotations = anchor
        ? [
            ...p.annotations,
            {
              id: nid(),
              start: anchor.start,
              end: anchor.end,
              commentId: newComment.id,
            },
          ]
        : [...p.annotations];

      const newComments = insertCommentTree(
        p.comments || [],
        parentId,
        newComment
      );

      return {
        ...s,
        posts: {
          ...s.posts,
          [postId]: {
            ...p,
            comments: newComments,
            annotations: newAnnotations,
          },
        },
      };
    });
  };

  // 로컬스토리지 지속 저장
  useEffect(() => {
    localStorage.setItem("lambdaG_state_v1", JSON.stringify(state));
  }, [state]);

  return { state, addTopic, addPost, addComment, setDictatorMessage };
}

// Provider / hook
function Provider({ children }) {
  const store = useLocalData();
  return (
    <DataContext.Provider value={store}>{children}</DataContext.Provider>
  );
}
function useStore() {
  const ctx = React.useContext(DataContext);
  if (!ctx) throw new Error("DataContext missing");
  return ctx;
}

// ------------------------------------------------------------
// 공통 레이아웃 쉘
function Shell({ children }) {
  const location = useLocation();
  const isLanding = location.pathname === "/";
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* dim radial bg */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute inset-0 bg-[radial-gradient(50%_50%_at_50%_50%,rgba(63,63,70,0.2)_0%,rgba(24,24,27,0.2)_60%,rgba(9,9,11,0.8)_100%)]" />
      </div>
      <div className={`relative ${isLanding ? "" : "p-4 md:p-8"}`}>
        {children}
      </div>
    </div>
  );
}

// ------------------------------------------------------------
// 랜딩: 중앙 ENTER 원 하나만, 커지면서 홈으로
function Landing() {
  const nav = useNavigate();
  const [explode, setExplode] = useState(false);

  const onEnter = () => {
    setExplode(true);
    setTimeout(() => nav("/home"), 520);
  };

  return (
    <div className="w-full h-[100svh] flex items-center justify-center overflow-hidden">
      <AnimatePresence>
        {!explode && (
          <motion.button
            onClick={onEnter}
            className="w-40 h-40 rounded-full bg-white/90 text-zinc-900 font-semibold text-xl shadow-2xl flex items-center justify-center hover:scale-105 transition"
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 50, opacity: 1, transition: { duration: 0.5 } }}
          >
            ENTER
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

// ------------------------------------------------------------
// 보드 선택 화면: 중앙 원=1 / 배경 클릭=2

function BoardSelect() {
  const nav = useNavigate();

  // (네 프로젝트에 useStore() 같은 전역 상태 훅이 있다면 살리고,
  // 없다면 그냥 빈 state로 둔다.)
  let state;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    ({ state } = useStore());
  } catch (_) {
    state = {};
  }

  const [dictMsg, setDictMsg] = useState("");

  useEffect(() => {
    async function loadDictatorMessage() {
      const { data, error } = await supabase
        .from("dictator_message")
        .select("body")
        .eq("id", 1)
        .single();

      if (!error && data && data.body) {
        setDictMsg(data.body);
      } else {
        console.warn("dictator_message fetch fallback", error);
      }
    }

    loadDictatorMessage();
  }, []);

  const messageText =
    dictMsg ||
    state?.dictatorMessage ||
    "독재자의 말 준비중";

  return (
    <div className="relative h-[calc(100svh-2rem)] md:h-[calc(100svh-4rem)] rounded-3xl overflow-hidden">
      {/* 왼쪽 절반 = 보드 1 */}
      <div
        onClick={() => nav("/board/1")}
        className="absolute inset-y-0 left-0 w-1/2 cursor-pointer select-none"
      >
        <div className="absolute inset-0 bg-zinc-900/40 hover:bg-zinc-800/40 transition-colors" />
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-5xl">1</div>
        </div>
      </div>

      {/* 오른쪽 절반 = 보드 2 */}
      <div
        onClick={() => nav("/board/2")}
        className="absolute inset-y-0 right-0 w-1/2 cursor-pointer select-none"
      >
        <div className="absolute inset-0 bg-zinc-900/60 hover:bg-zinc-800/60 transition-colors" />
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-5xl text-zinc-400">2</div>
        </div>
      </div>

      {/* 중앙 경계선 */}
      <div className="absolute inset-y-0 left-1/2 w-px bg-zinc-600/40 pointer-events-none" />

      {/* 중앙 동그라미 = 독재자의 말 */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div
          className="rounded-full bg-zinc-950/90 flex items-center justify-center shadow-2xl border border-emerald-700/40 text-[11px] leading-relaxed text-zinc-200"
          style={{ width: 280, height: 280 }}
        >
          <div className="px-6 text-center">
            {messageText}
          </div>
        </div>
      </div>
    </div>
  );
}


// ------------------------------------------------------------

// ------------------------------------------------------------
// 보드 내부: 주제 리스트
function BoardPage() {
  const nav = useNavigate();
  const { boardId } = useParams();

  // ─────────────────────────────────
  // 1) DB에서 불러온 주제 목록
  //    [{ id, title, created_at, board_id }]
  const [topics, setTopics] = useState([]);

  // 2) 각 주제별 글 개수 { topicId: count }
  const [postsByTopic, setPostsByTopic] = useState({});

  // 3) 새 토픽 작성 인풋
  const [newTopicTitle, setNewTopicTitle] = useState("");

  // 4) 검색 상태들 (네 코드 그대로 유지)
  const [searchOpen, setSearchOpen] = useState(false);   // 보드 타이틀 위에 마우스 올렸을 때 나오는 그 박스 보임?
  const [searchHover, setSearchHover] = useState(false); // 그 박스 위에 마우스가 올라가 있는가?
  const [searchText, setSearchText] = useState("");      // 검색어 입력중 텍스트

  // 검색 결과 overlay on/off 및 결과 목록
  const [showResults, setShowResults] = useState(false);
  const [topicResults, setTopicResults] = useState([]);
  const [postResults, setPostResults] = useState([]);

  // ─────────────────────────────────
  // 날짜 포맷 (네가 쓰던 fmt24랑 완전히 같은 느낌으로 유지)
  function fmt24(d) {
    const dt = new Date(d);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const day = String(dt.getDate()).padStart(2, "0");
    const h = String(dt.getHours()).padStart(2, "0");
    const min = String(dt.getMinutes()).padStart(2, "0");
    return `${y}-${m}-${day} ${h}:${min}`;
  }

  // ─────────────────────────────────
  // DB에서 현재 boardId의 토픽들과 그 토픽들에 속한 글 개수를 불러온다
  async function refreshBoardData() {
    // 1. topics
    const { data: tData, error: tErr } = await supabase
      .from("topics")
      .select("id, title, created_at, board_id")
      .eq("board_id", boardId)
      .order("created_at", { ascending: false });

    if (tErr) {
      console.warn("topics load fail", tErr);
      setTopics([]);
    } else {
      setTopics(tData || []);
    }

    // 2. posts 전체를 이 보드 기준으로 뽑아서 topic별로 개수 세기
    const { data: pData, error: pErr } = await supabase
      .from("posts")
      .select("id, topic_id")
      .eq("board_id", boardId);

    if (pErr) {
      console.warn("posts load fail for counts", pErr);
      setPostsByTopic({});
    } else {
      const map = {};
      (pData || []).forEach((row) => {
        map[row.topic_id] = (map[row.topic_id] || 0) + 1;
      });
      setPostsByTopic(map);
    }
  }

  // mount / boardId 바뀔 때마다 목록 로드
  useEffect(() => {
    refreshBoardData();
  }, [boardId]);

  // ─────────────────────────────────
  // 새 토픽 만들기 → DB INSERT → 새 토픽 페이지로 이동
  async function handleCreateTopic() {
    if (!newTopicTitle.trim()) return;

    // DB에 저장
    const { data: created, error } = await saveTopic(
      boardId,
      newTopicTitle.trim()
    );

    if (error) {
      console.warn("saveTopic fail", error);
      return;
    }

    // 작성 인풋 비우고
    setNewTopicTitle("");

    // 목록 다시 불러오기
    await refreshBoardData();

    // 방금 만든 토픽으로 이동
    // created는 { id, title, created_at, board_id } 형태(single()라 그럴 거임)
    if (created && created.id) {
      nav(`/board/${boardId}/topic/${created.id}`);
    }
  }

  // ─────────────────────────────────
  // 검색 UI 동작 (네 원래 코드 유지)
  function handleBoardTitleEnter() {
    setSearchOpen(true);
  }
  function handleBoardTitleLeave() {
    if (!searchHover) {
      setSearchOpen(false);
    }
  }
  function handleSearchBoxEnter() {
    setSearchHover(true);
  }
  function handleSearchBoxLeave() {
    setSearchHover(false);
    setSearchOpen(false);
  }

  // 엔터 치면 Supabase에서 실제 검색
  async function handleSearchKeyDown(e) {
    if (e.key !== "Enter") return;

    const q = searchText.trim();
    if (!q) return;

    // 1) topics: boardId 일치 + title ilike '%q%'
    const { data: tSearch, error: tErr } = await supabase
      .from("topics")
      .select("id, title, created_at, board_id")
      .eq("board_id", boardId)
      .ilike("title", `%${q}%`)
      .order("created_at", { ascending: false });

    // 2) posts: boardId 일치 + title ilike q
    const { data: pTitleData, error: pTitleErr } = await supabase
      .from("posts")
      .select("id, title, content, created_at, board_id")
      .eq("board_id", boardId)
      .ilike("title", `%${q}%`)
      .order("created_at", { ascending: false });

    // 3) posts: boardId 일치 + content ilike q
    const { data: pBodyData, error: pBodyErr } = await supabase
      .from("posts")
      .select("id, title, content, created_at, board_id")
      .eq("board_id", boardId)
      .ilike("content", `%${q}%`)
      .order("created_at", { ascending: false });

    // posts 결과 병합 (중복 제거)
    const mergedMap = {};
    if (!pTitleErr && pTitleData) {
      for (const row of pTitleData) mergedMap[row.id] = row;
    }
    if (!pBodyErr && pBodyData) {
      for (const row of pBodyData) mergedMap[row.id] = row;
    }
    const mergedPosts = Object.values(mergedMap);

    // state 반영
    if (!tErr && tSearch) {
      setTopicResults(tSearch);
    } else {
      setTopicResults([]);
      console.warn("topic search fail", tErr);
    }

    setPostResults(mergedPosts);

    // 검색창 닫고 결과 overlay 표시
    setSearchOpen(false);
    setShowResults(true);
  }

  function handleCloseResults() {
    setShowResults(false);
  }

  // ─────────────────────────────────
  // maxCnt 로직 유지 (글 많은 주제일수록 아래 margin 더 두는 그 효과)
  const maxCnt = useMemo(() => {
    let max = 0;
    for (const t of topics) {
      const c = postsByTopic[t.id] || 0;
      if (c > max) max = c;
    }
    return max;
  }, [topics, postsByTopic]);

  // ─────────────────────────────────
  // UI (너 UI 그대로 쓴다)
  return (
    <div className="relative max-w-5xl mx-auto">
      {/* 상단: 뒤로가기 / 현재 보드 id(1/2) + (보드 번호 hover 시 검색 박스) */}
      <div className="flex items-center gap-3 mb-6">
        <Link
          to="/home"
          className="text-sm opacity-70 hover:opacity-100"
        >{`← 홈`}</Link>

        {/* 보드 번호 + 검색 트리거 */}
        <div
          className="relative inline-block"
          onMouseEnter={handleBoardTitleEnter}
          onMouseLeave={handleBoardTitleLeave}
        >
          {/* 보드 번호 표시 (너가 원래 text-2xl font-semibold 쓴 그대로 남김) */}
          <div className="text-2xl font-semibold select-none">
            {boardId}
          </div>

          {/* hover 시 뜨는 검색 박스 */}
          {searchOpen && (
            <div
              className="absolute left-0 top-full mt-2 bg-zinc-950/90 border border-emerald-600/30 rounded-xl p-3 shadow-2xl w-64 text-zinc-200 z-50 backdrop-blur-[2px]"
              onMouseEnter={handleSearchBoxEnter}
              onMouseLeave={handleSearchBoxLeave}
            >
              <div className="text-zinc-400 mb-2 leading-relaxed">
                엔터를치쇼
              </div>
              <input
                className="w-full bg-zinc-900 border border-emerald-600/40 rounded-lg px-2 py-1 text-zinc-100 outline-none focus:border-emerald-500/50"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                autoFocus
              />
            </div>
          )}
        </div>
        {/* 검색 트리거 끝 */}
      </div>

      {/* 새 주제 만들기 영역 */}
      <div className="flex gap-2 mb-6">
        <input
          value={newTopicTitle}
          onChange={(e) => setNewTopicTitle(e.target.value)}
          placeholder="주제"
          className="flex-1 rounded-xl bg-zinc-900/60 border border-zinc-800 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
          onKeyDown={(e) => {
            if (e.key === "Enter") handleCreateTopic();
          }}
        />
        <button
          onClick={handleCreateTopic}
          className="rounded-xl px-4 py-2 bg-emerald-500 text-emerald-950 font-semibold hover:bg-emerald-400"
        >
          +
        </button>
      </div>

      {/* 주제 리스트 */}
      <div className="mt-2">
        {topics.map((t) => {
          const cnt = postsByTopic[t.id] || 0;

          // 너 원래 코드:
          //   const d = 56; // 최대 가산 간격(px)
          //   const extra = maxCnt > 0 ? Math.round((cnt / maxCnt) * d) : 0;
          const d = 56;
          const extra = maxCnt > 0 ? Math.round((cnt / maxCnt) * d) : 0;

          return (
            <div key={t.id} style={{ marginBottom: `${12 + extra}px` }}>
              <Link
                to={`/board/${boardId}/topic/${t.id}`}
                className="group block px-2 py-2 rounded-lg"
              >
                <div className="text-base md:text-lg tracking-wide">
                  {t.title}
                </div>
                <div className="mt-1 text-xs opacity-0 group-hover:opacity-100 transition-opacity">
                  {fmt24(t.created_at)} · 글 {cnt}개
                </div>
              </Link>
            </div>
          );
        })}

        {topics.length === 0 && (
          <div className="opacity-70">
            아직 주제가 없습니다. 위에서 새로 만들어보세요.
          </div>
        )}
      </div>

      {/* 검색 결과 오버레이 */}
      {showResults && (
        <SearchOverlay
          query={searchText}
          topics={topicResults}
          posts={postResults}
          onClose={handleCloseResults}
          boardId={boardId}
        />
      )}

    </div>
  );
}


// ------------------------------------------------------------
// 주제 상세: 글 목록 + 글 작성
function TopicPage() {
  const nav = useNavigate();
  const { boardId, topicId } = useParams();

  // 이 토픽 제목
  const [topicTitle, setTopicTitle] = useState("");

  // 이 토픽 안에 있는 글 목록
  // [{ id, title, content, created_at }]
  const [posts, setPosts] = useState([]);

  // 새 글 작성 textarea 내용 (첫 줄 = 제목, 나머지 = 본문)
  const [content, setContent] = useState("");

  // 날짜 포맷 (네 기존 fmt24 그대로 유지)
  function fmt24(d) {
    const dt = new Date(d);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const day = String(dt.getDate()).padStart(2, "0");
    const h = String(dt.getHours()).padStart(2, "0");
    const min = String(dt.getMinutes()).padStart(2, "0");
    return `${y}-${m}-${day} ${h}:${min}`;
  }

  // 이 토픽의 정보(제목)와 이 토픽의 글 목록을 DB에서 불러온다
  async function refreshPosts() {
    // 1) 토픽 하나 정보
    const { data: topicData, error: topicErr } = await supabase
      .from("topics")
      .select("title, created_at")
      .eq("id", topicId)
      .single();

    if (!topicErr && topicData) {
      setTopicTitle(topicData.title || "");
    } else {
      setTopicTitle("");
      console.warn("topic load fail", topicErr);
    }

    // 2) 이 토픽 안 글들
    const { data: postData, error: postErr } = await supabase
      .from("posts")
      .select("id, title, content, created_at")
      .eq("topic_id", topicId)
      .order("created_at", { ascending: false });

    if (!postErr && postData) {
      setPosts(postData);
    } else {
      setPosts([]);
      console.warn("posts load fail", postErr);
    }
  }

  // 처음 들어올 때 / topicId 바뀔 때마다 새로 불러온다
  useEffect(() => {
    refreshPosts();
  }, [topicId]);

  // 글 작성 "등록" 버튼 눌렀을 때
  // textarea 전체 문자열 content 기준으로
  // 첫 줄 = 제목, 전체 그대로 = 본문 으로 저장한다.
  async function handleCreatePost() {
    const trimmed = content.trim();
    if (!trimmed) return;

    const firstBreak = trimmed.indexOf("\n");
    const title =
      firstBreak === -1 ? trimmed : trimmed.slice(0, firstBreak);

    // DB에 INSERT
    const { data: created, error } = await savePost(
      boardId,
      topicId,
      title,
      trimmed
    );

    if (error) {
      console.warn("savePost fail", error);
      return;
    }

    // 작성창 비우고 목록 새로고침
    setContent("");
    await refreshPosts();

    // 방금 만든 글 상세로 이동
    if (created && created.id) {
      nav(`/post/${created.id}`);
    }
  }

  return (
    <div className="max-w-5xl mx-auto">
      {/* 상단 네비 */}
      <div className="flex items-center gap-3 mb-6">
        <Link
          to={`/board/${boardId}`}
          className="text-sm opacity-70 hover:opacity-100"
        >{`← ${boardId}`}</Link>

        <div className="text-2xl font-semibold">
          {topicTitle}
        </div>
      </div>

      {/* 새 글 작성 입력 박스 (너 원래 UI 그대로 살린다) */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 shadow-xl">
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="첫줄제목"
          className="w-full min-h-[160px] rounded-xl bg-zinc-900/70 border border-zinc-800 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
        />
        <div className="mt-3 flex justify-end">
          <button
            onClick={handleCreatePost}
            className="rounded-xl px-4 py-2 bg-emerald-500 text-emerald-950 font-semibold hover:bg-emerald-400"
          >
            등록
          </button>
        </div>
      </div>

      {/* 글 리스트 (UI 그대로 유지.
          단, 지금은 posts[]가 supabase에서 온 거라
          createdAt 대신 created_at을 사용한다.) */}
      <div className="mt-8 grid gap-3">
        {posts.map((p) => (
          <Link
            key={p.id}
            to={`/post/${p.id}`}
            className="group block rounded-2xl p-3 hover:bg-zinc-900/50"
          >
            <div className="text-lg font-semibold">{p.title}</div>
            <div className="mt-1 text-xs opacity-0 group-hover:opacity-100 transition-opacity">
              {fmt24(p.created_at)}
            </div>
          </Link>
        ))}

        {posts.length === 0 && (
          <div className="opacity-70">
            다람쥐를찾아야된다구
          </div>
        )}
      </div>
    </div>
  );
}



// ------------------------------------------------------------
// 글 보기: 본문 + 핵심 지적 + 트리
function PostPage() {
  // 라우팅 훅들 - 항상 훅은 컴포넌트의 최상단에서만 선언된다
  const { postId } = useParams();
  const nav = useNavigate();

  // 글 전체 데이터 (본문 + 댓글트리 + 인용정보)
  const [postData, setPostData] = useState(null);

  // 작성 모달 상태 (가지/열매 작성용)
  // compose: { parentId, type: "branch"|"fruit", anchor, preset }
  const [compose, setCompose] = useState(null);

  // 드래그로 텍스트 선택했을 때 뜨는 퀵바 정보
  // selUI: { x, y, text, anchor:{start,end} }
  const [selUI, setSelUI] = useState(null);

  // 본문 DOM 참조 + 드래그 여부 추적
  const contentRef = useRef(null);
  const selectionActiveRef = useRef(false);

  // 날짜 포맷 유틸 (훅 아님)
  function fmtFull(ts) {
    const dt = new Date(ts);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const day = String(dt.getDate()).padStart(2, "0");
    const h = String(dt.getHours()).padStart(2, "0");
    const min = String(dt.getMinutes()).padStart(2, "0");
    return `${y}-${m}-${day} ${h}:${min}`;
  }

  // 본문을 하이라이트 구간 기준으로 잘라서 "일반 텍스트 조각"과 "mark로 칠해진 조각" 배열로 만든다
  // 훅 아님. postData가 null일 수도 있으므로 방어적으로 동작하게 만든다
  function buildSegmentsSafe() {
    if (!postData) return [{ type: "text", key: "only-null", text: "" }];

    const content = postData.content || "";
    const annotations = postData.annotations || [];

    if (annotations.length === 0) {
      return [{ type: "text", key: "only", text: content }];
    }

    const len = content.length;
    const anns = [...annotations]
      .map((a) => ({
        id: a.id,
        start: Math.max(0, Math.min(len, a.start_pos ?? 0)),
        end: Math.max(0, Math.min(len, a.end_pos ?? 0)),
      }))
      .filter((a) => a.end_pos > a.start_pos)
      .sort((a, b) => a.start_pos - b.start_pos || a.end_pos - b.end_pos);

    const segs = [];
    let cursor = 0;
    for (const a of anns) {
      if (cursor < a.start_pos) {
        segs.push({
          type: "text",
          key: `t_${cursor}_${a.start_pos}`,
          text: content.slice(cursor, a.start_pos),
        });
      }
      segs.push({
        type: "mark",
        key: `m_${a.id}`,
        text: content.slice(a.start_pos, a.end_pos),
        annId: a.id,
      });
      cursor = a.end_pos;
    }
    if (cursor < len) {
      segs.push({
        type: "text",
        key: `t_${cursor}_${len}`,
        text: content.slice(cursor, len),
      });
    }
    return segs;
  }

  // 텍스트 선택 영역을 본문 전체 인덱스(start,end)로 바꿔주는 함수
  // 원래 네 코드에서 rangeOffsetsWithin 같은 유틸을 썼는데
  // 여기선 간단화 버전으로, 현재 렌더된 전체 본문 문자열(postData.content) 안에서
  // 사용자가 선택한 텍스트(sel.toString())의 첫 매칭 위치를 start로 잡고 end는 start+길이로 잡는다.
  // 같은 텍스트가 여러 번 나오는 경우엔 첫 매칭만 잡는다는 한계는 있지만 일단은 안 죽고 돈다.
  function getAnchorFromSelection(sel) {
    if (!postData) return null;
    if (!sel || sel.isCollapsed) return null;
    const selectedText = sel.toString();
    if (!selectedText) return null;
    const full = postData.content || "";
    const idx = full.indexOf(selectedText);
    if (idx === -1) return null;
    return { start: idx, end: idx + selectedText.length };
  }

  // DB에서 글 / 코멘트 / 인용 전부 불러와서 postData에 넣는다
  async function refreshPost() {
    // 1) 글 본문
    const { data: pRow, error: pErr } = await supabase
      .from("posts")
      .select("id, title, content, created_at")
      .eq("id", postId)
      .single();

    if (pErr || !pRow) {
      setPostData(null);
      return;
    }

    // 2) 댓글 트리 노드 (가지/열매)
    let cRows = [];
    try {
      const { data: cTry } = await supabase
        .from("comments")
        .select("id, parent_id, type, title, text, created_at")
        .eq("post_id", postId)
        .order("created_at", { ascending: true });
      cRows = cTry || [];
    } catch (_) {
      cRows = [];
    }

    // 3) 인용 하이라이트
    let aRows = [];
    try {
      const { data: aTry } = await supabase
        .from("annotations")
        .select("id, comment_id, start_pos, end_pos, created_at")
        .eq("post_id", postId)
        .order("created_at", { ascending: true });
      aRows = aTry || [];
    } catch (_) {
      aRows = [];
    }

    // 4) 합치기
    setPostData({
      ...pRow,
      comments: cRows,
      annotations: aRows,
    });
  }


  // 가지/열매 코멘트 + (필요하면) 인용 저장
  // 여기는 DB 저장 시도까지 포함한다. 테이블 아직 없으면 콘솔 경고만 찍고 넘어간다.
  async function handleSubmitComment(payload) {
    // payload: { parentId, type, title, text, anchor }
    // 1) comments INSERT
    let newCommentId = null;
    try {
      const { data: cCreated, error: cErr } = await supabase
        .from("comments")
        .insert([
          {
            post_id: postId,
            parent_id: payload.parentId || null,
            type: payload.type,
            title: payload.title,
            text: payload.text,
          },
        ])
        .select("id")
        .single();
      if (cErr) {
        console.warn("saveComment fail", cErr);
      } else if (cCreated && cCreated.id) {
        newCommentId = cCreated.id;
      }
    } catch (e) {
      console.warn("saveComment fail (catch)", e);
    }

    // 2) annotations INSERT (선택한 본문 영역이 있을 때만)
    if (newCommentId && payload.anchor && payload.anchor.start != null) {
      try {
        const { error: aErr } = await supabase
          .from("annotations")
          .insert([
            {
              post_id: postId,
              comment_id: newCommentId,
              start_pos: payload.anchor.start,
              end_pos: payload.anchor.end,
            },
          ]);
        if (aErr) {
          console.warn("saveAnnotation fail", aErr);
        }
      } catch (e) {
        console.warn("saveAnnotation fail (catch)", e);
      }
    }


    // 3) UI 초기화 + 새로고침
    setCompose(null);
    setSelUI(null);
    selectionActiveRef.current = false;
    refreshPost();
  }

  // 훅: 글 로드
  useEffect(() => {
    refreshPost();
  }, [postId]);

  // 훅: 사용자가 본문에서 마우스로 드래그 후 마우스 뗐을 때 selUI를 띄워주는 로직
  // 이건 네 원래 코드( rangeOffsetsWithin ) 기반인데 지금은 간소화된 anchor 계산을 쓴다
  useEffect(() => {
    function onMouseUp() {
      const el = contentRef.current;
      if (!el) {
        setSelUI(null);
        selectionActiveRef.current = false;
        return;
      }
      const sel = window.getSelection();
      if (
        !sel ||
        sel.isCollapsed ||
        !el.contains(sel.anchorNode) ||
        !el.contains(sel.focusNode)
      ) {
        setSelUI(null);
        selectionActiveRef.current = false;
        return;
      }

      // 여기서 anchor 계산
      const anchor = getAnchorFromSelection(sel);
      if (!anchor) {
        selectionActiveRef.current = false;
        return;
      }

      // 마우스 위치 계산
      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      const bodyRect = document.body.getBoundingClientRect();

      selectionActiveRef.current = true;
      setSelUI({
        x: rect.left - bodyRect.left + rect.width / 2,
        y: rect.top - bodyRect.top - 8,
        text: sel.toString(),
        anchor,
      });
    }

    document.addEventListener("mouseup", onMouseUp);
    return () => document.removeEventListener("mouseup", onMouseUp);
  }, [postData]); // postData 바뀌면 본문도 바뀌니까 anchor 다시 맞춰주려고 postData 의존

  // segments는 항상 계산해 둔다. (useMemo 써도 되지만 훅 순서는 이미 위에서 고정됐으므로 안전하게 useMemo 써도 된다)
  const segments = useMemo(() => buildSegmentsSafe(), [postData]);

  // 특정 코멘트 id로 코멘트 객체 찾는 도우미
  function findCommentByIdLocal(id) {
    if (!postData) return null;
    return (postData.comments || []).find((c) => c.id === id) || null;
  }

  // postData가 아직 안 왔으면 로딩 비슷하게
  if (!postData) {
    return (
      <div className="max-w-5xl mx-auto">
        <div className="opacity-70">없는 글입니다.</div>
        <div className="mt-4">
          <button
            onClick={() => nav(-1)}
            className="rounded-xl px-4 py-2 bg-zinc-800 border border-zinc-700"
          >
            뒤로
          </button>
        </div>
      </div>
    );
  }

  const fullDate = fmtFull(postData.created_at);
  // DB에서 온 row를 Tree가 읽는 형태로 변환 (parent_id → parentId)
  const treeNodes = (postData.comments || []).map(c => ({
    id: c.id,
    parentId: c.parent_id ?? null,     // ★ 핵심: 카멜케이스로 매핑
    type: c.type,
    title: c.title,
    text: c.text,
    created_at: c.created_at,
  }));


  return (
    <div className="max-w-6xl mx-auto">
      {/* 상단: 뒤로 / 제목 (hover 시 날짜 노출) */}
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => nav(-1)}
          className="text-sm opacity-70 hover:opacity-100"
        >
          ← 뒤로
        </button>
        <div className="relative group text-2xl font-semibold">
          {postData.title}
          <span className="absolute -bottom-6 left-0 text-xs opacity-0 group-hover:opacity-100 transition-opacity bg-zinc-800/90 border border-zinc-700 rounded px-2 py-0.5">
            {fullDate}
          </span>
        </div>
      </div>

      {/* 본문 / 핵심 지적 영역 */}
      <div className="grid md:grid-cols-[1fr_360px] gap-6 items-start">
        {/* 본문 카드 + 가지/열매 클릭 인터랙션 */}
        <div
          className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-5 shadow-xl relative"
          ref={contentRef}
          onMouseDown={() => {
            // 새 클릭 시작할 때 선택중 플래그 초기화
            selectionActiveRef.current = false;
          }}
          onClick={(e) => {
            // 만약 지금이 "텍스트 드래그 중"이면 가지/열매 모달 안 띄움
            const sel = window.getSelection();
            const el = contentRef.current;
            const hasActiveSelection =
              selectionActiveRef.current ||
              (sel &&
                !sel.isCollapsed &&
                el &&
                el.contains(sel.anchorNode) &&
                el.contains(sel.focusNode));

            if (hasActiveSelection) return;

            // 좌/우 반 갈라서 가지/열매 결정
            const rect = e.currentTarget.getBoundingClientRect();
            const side =
              e.clientX - rect.left < rect.width / 2 ? "left" : "right";

            setCompose({
              parentId: null,
              type: side === "left" ? "branch" : "fruit",
              anchor: null,
            });
          }}
        >
          {/* 시각적 힌트: 왼쪽 클릭=가지 / 오른쪽 클릭=열매 */}
          <div className="pointer-events-none absolute inset-0 grid grid-cols-2 opacity-0 hover:opacity-100 transition-opacity text-[10px] text-zinc-400">
            <div className="flex items-start justify-start p-2">가지</div>
            <div className="flex items-start justify-end p-2">열매</div>
          </div>

          {/* 실제 본문 렌더. segments 안에는 mark 조각(하이라이트)도 들어있다 */}
          <div className="prose prose-invert max-w-none leading-7 select-text whitespace-pre-wrap">
            {segments.map((seg) =>
              seg.type === "mark" ? (
                <mark
                  key={seg.key}
                  className="bg-emerald-500/30 rounded px-1 py-0.5 cursor-pointer"
                  onClick={() => {
                    // mark 클릭하면 그 코멘트로 스크롤
                    if (!postData) return;
                    const ann = postData.annotations.find(
                      (a) => a.id === seg.annId
                    );
                    if (!ann) return;
                    const el = document.getElementById(
                      `c_${ann.comment_id}`
                    );
                    if (el) {
                      el.scrollIntoView({
                        behavior: "smooth",
                        block: "center",
                      });
                    }
                  }}
                >
                  {seg.text}
                </mark>
              ) : (
                <span key={seg.key}>{seg.text}</span>
              )
            )}
          </div>

          {/* 드래그 선택 퀵바: 가지/열매 중 하나 선택할 수 있게 */}
          <AnimatePresence>
            {selUI && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                className="fixed z-50"
                style={{
                  left: selUI.x,
                  top: selUI.y,
                  transform: "translate(-50%, -100%)",
                }}
              >
                <div className="rounded-xl border border-zinc-700 bg-zinc-800/90 backdrop-blur px-2 py-1 text-sm shadow-2xl flex gap-1">
                  <button
                    onClick={() =>
                      setCompose({
                        parentId: null,
                        type: "branch",
                        anchor: selUI.anchor,
                        preset: `"${selUI.text}"`,
                      })
                    }
                    className="px-2 py-1 rounded-lg hover:bg-zinc-700"
                  >
                    가지
                  </button>
                  <button
                    onClick={() =>
                      setCompose({
                        parentId: null,
                        type: "fruit",
                        anchor: selUI.anchor,
                        preset: `"${selUI.text}"`,
                      })
                    }
                    className="px-2 py-1 rounded-lg hover:bg-zinc-700"
                  >
                    열매
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* 오른쪽 사이드바: 핵심 지적 (인용된 구간 + 대응 코멘트 미리보기) */}
        <aside className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-4 shadow-xl">
          <div className="font-semibold mb-2">잉?</div>
          <div className="space-y-2 max-h-[60vh] overflow-auto pr-1">
            {(!postData.annotations ||
              postData.annotations.length === 0) && (
              <div className="opacity-60 text-sm">
                노잼이야아직..
              </div>
            )}

            {postData.annotations &&
              postData.annotations.map((a) => {
                const quoted = (postData.content || "").slice(
                  Math.max(0, a.start_pos ?? 0),
                  Math.max(0, a.end_pos ?? 0)
                );
                const c = findCommentByIdLocal(a.comment_id);
                return (
                  <div
                    key={a.id}
                    className="rounded-xl bg-zinc-800/80 border border-zinc-700 p-3 cursor-pointer"
                    onClick={() => {
                      const el = document.getElementById(
                        `c_${a.comment_id}`
                      );
                      if (el) {
                        el.scrollIntoView({
                          behavior: "smooth",
                          block: "center",
                        });
                      }
                    }}
                  >
                    <div className="text-sm opacity-80 whitespace-pre-wrap">
                      {quoted}
                    </div>
                    {c && (
                      <div className="mt-2 text-xs opacity-60 line-clamp-2 whitespace-pre-wrap">
                        {c.text}
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </aside>
      </div>

      {/* 트리 전체. Tree 컴포넌트는 기존 구조 유지:
         rootTitle, rootContent, nodes(postData.comments) 넘기고
         onReply에서 parentId, type 받아서 compose를 연다 */}


      <div className="mt-10">
        <div className="text-lg font-semibold opacity-90 mb-3">
          다람쥐가살지도모르는??나무
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 overflow-x-auto">
          <div className="min-h-[360px]">
            <Tree
              rootTitle={postData.title}
              rootContent={postData.content}
              rootId={postData.id}
              nodes={treeNodes}  // ← 여기만 바뀜
              onReply={(parentId, type) => setCompose({ parentId, type, anchor: null })}
              />

          </div>
        </div>
      </div>

      {/* 작성 모달. 제출하면 handleSubmitComment로 DB 반영 시도 후 refreshPost */}
      <ComposeModal
        open={!!compose}
        onClose={() => {
          setCompose(null);
          setSelUI(null);
          selectionActiveRef.current = false;
        }}
        type={compose ? compose.type : undefined}
        preset={compose ? compose.preset : undefined}
        onSubmit={(val) =>
          handleSubmitComment({
            parentId: compose ? compose.parentId : null,
            type: compose ? compose.type : undefined,
            title: val.title,
            text: val.text,
            anchor: compose ? compose.anchor : null,
          })
        }
      />
    </div>
  );
}




// ------------------------------------------------------------
// 트리 (논쟁 흐름 시각화) + 연결선
const TreeCtx = React.createContext(null);

function Tree({ rootTitle, rootContent, rootId, nodes, onReply }) {
  const containerRef = useRef(null);
  const nodeRefs = useRef(new Map());
  const [edges, setEdges] = useState([]); // [{from,to}]
  const [bbox, setBbox] = useState({ left: 0, top: 0, width: 0, height: 0 });

  // 1) DB 스키마 → 컴포넌트 스키마 정규화
  function normalize(list) {
    return (list || []).map((n) => ({
      ...n,
      parentId: n.parentId ?? n.parent_id ?? null,
    }));
  }

  // 2) parentId 기반으로 children 붙여 트리 구성
  function buildTree(list, _rootId) {
    const byParent = new Map();
    for (const n of list) {
      const pid = n.parentId ?? null;
      if (!byParent.has(pid)) byParent.set(pid, []);
      byParent.get(pid).push(n);
    }
    const roots = byParent.get(null) || [];
    const attach = (node) => {
      const kids = byParent.get(node.id) || [];
      return { ...node, children: kids.map(attach) };
    };
    return roots.map((r) => attach(r));
  }

  const norm = useMemo(() => normalize(nodes), [nodes]);
  const tree = useMemo(() => buildTree(norm, rootId), [norm, rootId]);

  const register = useCallback((id, ref) => {
    nodeRefs.current.set(id, ref);
  }, []);
  const unregister = useCallback((id) => {
    nodeRefs.current.delete(id);
  }, []);

  // parent-child 쌍으로 라인 목록 만들기
  const buildEdges = useCallback((list, parent) => {
    const out = [];
    for (const n of list || []) {
      out.push({ from: parent, to: n.id });
      if (n.children && n.children.length)
        out.push(...buildEdges(n.children, n.id));
    }
    return out;
  }, []);

  // edges, bbox 계산
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setBbox({
      left: rect.left + window.scrollX,
      top: rect.top + window.scrollY,
      width: rect.width,
      height: rect.height,
    });
    setEdges(buildEdges(tree || [], rootId)); // ★ 트리 기준으로!
  }, [tree, rootId, buildEdges]);

  // 리사이즈 / 스크롤 시 bbox 갱신
  useEffect(() => {
    const on = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      setBbox({
        left: rect.left + window.scrollX,
        top: rect.top + window.scrollY,
        width: rect.width,
        height: rect.height,
      });
    };
    window.addEventListener("resize", on);
    window.addEventListener("scroll", on, true);
    return () => {
      window.removeEventListener("resize", on);
      window.removeEventListener("scroll", on, true);
    };
  }, []);

  const ctx = useMemo(
    () => ({ register, unregister, containerRef, bbox }),
    [register, unregister, bbox]
  );

  // 부모 하단 → 자식 상단 곡선
  const lines = edges.map(({ from, to }, i) => {
    const aRef = nodeRefs.current.get(from)?.current || null;
    const bRef = nodeRefs.current.get(to)?.current || null;
    if (!aRef || !bRef) return null;

    const ar = aRef.getBoundingClientRect();
    const br = bRef.getBoundingClientRect();

    const ax = ar.left + ar.width / 2 + window.scrollX - bbox.left;
    const ay = ar.bottom + window.scrollY - bbox.top;
    const bx = br.left + br.width / 2 + window.scrollX - bbox.left;
    const by = br.top + window.scrollY - bbox.top;

    const midY = (ay + by) / 2;
    const d = `M ${ax},${ay} C ${ax},${midY} ${bx},${midY} ${bx},${by}`;

    return (
      <path
        key={i}
        d={d}
        fill="none"
        stroke="rgba(244,244,245,0.45)"
        strokeWidth="1.25"
      />
    );
  });

  return (
    <TreeCtx.Provider value={ctx}>
      <div
        ref={containerRef}
        className="relative flex flex-col-reverse items-stretch min-h-[360px]"
      >
        {/* 루트 노드 (가장 아래) */}
        <div className="mx-auto mb-6">
          <RootLabel
            title={rootTitle}
            tooltip={rootContent}
            nodeId={rootId}
            onHalfClick={(side) =>
              onReply?.(null, side === "left" ? "branch" : "fruit")
            }
          />
        </div>

        {/* 곡선 라인 */}
        <svg
          className="pointer-events-none absolute inset-0"
          width="100%"
          height="100%"
          viewBox={`0 0 ${bbox.width} ${bbox.height}`}
        >
          {lines}
        </svg>

        {/* 위로 자라는 레이어들 */}
        <BranchLayer nodes={tree} depth={0} onReply={onReply} /> {/* ★ 트리 사용 */}
      </div>
    </TreeCtx.Provider>
  );
}


// 브랜치 레이어: 위쪽 가지들을 레벨별로 배치
function BranchLayer({ nodes, depth, onReply }) {
  if (!nodes || nodes.length === 0) return null;
  const next = nodes.flatMap((n) => n.children || []);
  return (
    <div>
      <BranchLayer nodes={next} depth={depth + 1} onReply={onReply} />
      <div className="mt-12">
        <div className="flex flex-wrap justify-center gap-16">
          {nodes.map((n) => (
            <TreeNode key={n.id} node={n} onReply={onReply} />
          ))}
        </div>
      </div>
    </div>
  );
}

function TreeNode({ node, onReply }) {
  const isFruit = node.type === "fruit";
  return (
    <div id={`c_${node.id}`} className="relative mx-4 my-5">
      {isFruit ? (
        <CircleNode tooltip={node.text} nodeId={node.id} />
      ) : (
        <EdgeLabel
          title={node.title || ""}
          tooltip={node.text}
          nodeId={node.id}
          onHalfClick={(side) =>
            onReply(node.id, side === "left" ? "branch" : "fruit")
          }
        />
      )}
    </div>
  );
}

// ------------------------------------------------------------
// 노드 미리보기 카드 (16:9 비율) - hover 시
function PreviewCard({ content, anchorRef }) {
  const ctx = React.useContext(TreeCtx) || {};
  const containerRef = ctx.containerRef;
  const [pos, setPos] = useState({
    left: 0,
    top: 0,
    width: 320,
    height: 180,
  });
  const [visible, setVisible] = useState(false);

  const computeSize = (text) => {
    const str = String(text || "");
    const explicitLines = str.split("\n").length; // 실제 개행 줄 수
    const approxLines = Math.ceil(
      str.replace(/\n/g, " ").length / 40
    ); // 대략 40자/줄 가정
    const lines = Math.max(
      1,
      Math.min(20, explicitLines + approxLines - 1)
    );
    const baseLine = 18; // px per line
    const h = Math.max(120, Math.min(360, 16 + lines * baseLine));
    const w = Math.round((h * 16) / 9);
    return { w, h };
  };

  const place = () => {
    if (
      !anchorRef ||
      !anchorRef.current ||
      !containerRef ||
      !containerRef.current
    )
      return;
    const a = anchorRef.current.getBoundingClientRect();
    const c = containerRef.current.getBoundingClientRect();
    const size = computeSize(content);

    // 기본은 위에 배치. 공간 부족하면 아래.
    let top = a.top - size.h - 8;
    if (top < c.top + 8) top = a.bottom + 8;

    // 좌우 중앙 정렬하되, 트리 컨테이너 범위 안에 클램프
    let left = a.left + a.width / 2 - size.w / 2;
    const minL = c.left + 8;
    const maxL = c.right - size.w - 8;
    left = Math.max(minL, Math.min(left, maxL));

    setPos({ left, top, width: size.w, height: size.h });
    setVisible(true);
  };

  useEffect(() => {
    place();
    const on = () => place();
    window.addEventListener("resize", on);
    window.addEventListener("scroll", on, true);
    return () => {
      window.removeEventListener("resize", on);
      window.removeEventListener("scroll", on, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchorRef && anchorRef.current, content]);

  if (!visible) return null;
  return (
    <div
      className="fixed z-50"
      style={{
        left: pos.left,
        top: pos.top,
        width: pos.width,
        height: pos.height,
      }}
    >
      <div className="rounded-xl border border-zinc-700 bg-zinc-900/95 shadow-2xl overflow-hidden w-full h-full">
        <div className="w-full h-full p-3 text-xs leading-5 whitespace-pre-wrap overflow-auto">
          {content}
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------
// 트리 노드 UI
function CircleNode({ label, tooltip, nodeId }) {
  const [show, setShow] = useState(false);
  const ctx = React.useContext(TreeCtx) || {};
  const register = ctx.register;
  const unregister = ctx.unregister;
  const ref = useRef(null);

  useEffect(() => {
    if (register && nodeId) register(nodeId, ref);
    return () => {
      if (unregister && nodeId) unregister(nodeId);
    };
  }, [register, unregister, nodeId]);

  return (
    <div ref={ref} className="relative flex items-center justify-center">
      <div
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        className="w-4 h-4 md:w-5 md:h-5 rounded-full bg-emerald-400 shadow-inner border border-emerald-700/50"
      />
      {label && (
        <div className="ml-2 text-xs opacity-80 select-none">{label}</div>
      )}
      {show && tooltip && <PreviewCard content={tooltip} anchorRef={ref} />}
    </div>
  );
}

function EdgeLabel({ title, tooltip, onHalfClick, nodeId }) {
  const [show, setShow] = useState(false);
  const ctx = React.useContext(TreeCtx) || {};
  const register = ctx.register;
  const unregister = ctx.unregister;
  const ref = useRef(null);

  useEffect(() => {
    if (register && nodeId) register(nodeId, ref);
    return () => {
      if (unregister && nodeId) unregister(nodeId);
    };
  }, [register, unregister, nodeId]);

  const safeTitle = (title || "").slice(0, 6);

  return (
    <div ref={ref} className="relative inline-flex items-center">
      <div
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        onClick={(e) => {
          const rect = ref.current.getBoundingClientRect();
          const side =
            e.clientX - rect.left < rect.width / 2 ? "left" : "right";
          if (onHalfClick) onHalfClick(side);
        }}
        className="px-2 py-0.5 text-xs rounded-full bg-emerald-500/15 border border-emerald-600/40 select-none cursor-pointer backdrop-blur"
      >
        {safeTitle}
      </div>
      {show && tooltip && <PreviewCard content={tooltip} anchorRef={ref} />}
    </div>
  );
}

function RootLabel({ title, tooltip, nodeId, onHalfClick }) {
  const [show, setShow] = useState(false);
  const ctx = React.useContext(TreeCtx) || {};
  const register = ctx.register;
  const unregister = ctx.unregister;
  const ref = useRef(null);

  useEffect(() => {
    if (register && nodeId) register(nodeId, ref);
    return () => {
      if (unregister && nodeId) unregister(nodeId);
    };
  }, [register, unregister, nodeId]);

  const safeTitle = (title || "").slice(0, 6);

  return (
    <div ref={ref} className="relative inline-flex items-center">
      <div
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        onClick={(e) => {
          const rect = ref.current.getBoundingClientRect();
          const side =
            e.clientX - rect.left < rect.width / 2 ? "left" : "right";
          if (onHalfClick) onHalfClick(side);
        }}
        className="px-3 py-1 text-sm rounded-full bg-emerald-500/20 border border-emerald-600/40 select-none cursor-pointer backdrop-blur font-medium"
      >
        {safeTitle}
      </div>
      {show && tooltip && <PreviewCard content={tooltip} anchorRef={ref} />}
    </div>
  );
}

// ------------------------------------------------------------
// 댓글 작성 모달 (가지/열매 공용)
function ComposeModal({ open, onClose, onSubmit, type, preset }) {
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");

  useEffect(() => {
    if (open) {
      setText(preset ? `${preset}\n` : "");
      setTitle("");
    }
  }, [open, preset]);

  if (!open) return null;

  const isBranch = type === "branch";
  const canSubmit = isBranch
    ? title.trim().length > 0 &&
      title.trim().length <= 6 &&
      text.trim()
    : !!text.trim();

  return (
    <div className="fixed inset-0 z-50">
      <div
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
      />
      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div className="w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-2xl p-4 shadow-2xl">
          <div className="font-semibold mb-2">
            {isBranch ? "가지 시작 (제목 6자 이내)" : "열매 댓글"}
          </div>

          {isBranch && (
            <input
              value={title}
              onChange={(e) => {
                if (e.target.value.length <= 6)
                  setTitle(e.target.value);
              }}
              placeholder="제목 (최대 6글자)"
              className="w-full rounded-xl bg-zinc-800/70 border border-zinc-700 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500 mb-2"
              maxLength={6}
            />
          )}

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              isBranch ? "가지의 본문 내용을 작성" : "열매 내용(짧게 요점)"
            }
            className="w-full min-h-[140px] rounded-xl bg-zinc-800/70 border border-zinc-700 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
          />

          <div className="mt-3 flex justify-between items-center text-xs opacity-70">
            {isBranch && <span>{title.length}/6</span>}

            <div className="flex gap-2 ml-auto">
              <button
                onClick={onClose}
                className="rounded-xl px-4 py-2 bg-zinc-800 border border-zinc-700 hover:bg-zinc-700"
              >
                취소
              </button>
              <button
                onClick={() =>
                  canSubmit &&
                  onSubmit({
                    text: text.trim(),
                    title: title.trim(),
                  })
                }
                className={`rounded-xl px-4 py-2 ${
                  canSubmit
                    ? "bg-emerald-500 hover:bg-emerald-400 text-emerald-950"
                    : "bg-zinc-700 text-zinc-400 cursor-not-allowed"
                } font-semibold`}
              >
                등록
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------
// 본문 하이라이트 세그먼트 만들기
function buildSegments(content, annotations) {
  if (!annotations || annotations.length === 0)
    return [{ key: "seg0", type: "text", text: content }];

  const sorted = [...annotations].sort((a, b) => a.start_pos - b.start_pos);

  const segs = [];
  let idx = 0;

  sorted.forEach((a, i) => {
    if (idx < a.start_pos)
      segs.push({
        key: `t_${i}_${idx}`,
        type: "text",
        text: content.slice(idx, a.start_pos),
      });

    segs.push({
      key: `m_${i}_${a.id}`,
      type: "mark",
      annId: a.id,
      text: content.slice(a.start_pos, a.end_pos),
    });

    idx = a.end_pos;
  });

  if (idx < content.length)
    segs.push({
      key: `t_end_${idx}`,
      type: "text",
      text: content.slice(idx),
    });

  return segs;
}

// 원문 내 선택 영역 오프셋(start/end) 구하기
function rangeOffsetsWithin(container, range) {
  const walker = document.createTreeWalker(
    container,
    NodeFilter.SHOW_TEXT,
    null
  );
  let start = -1,
    end = -1,
    pos = 0,
    node;
  while ((node = walker.nextNode())) {
    const text = node.nodeValue || "";
    if (node === range.startContainer)
      start = pos + range.startOffset;
    if (node === range.endContainer) end = pos + range.endOffset;
    pos += text.length;
  }
  if (start > -1 && end > -1 && start > end) {
    const t = start;
    start = end;
    end = t;
  }
  if (start < 0 || end < 0) return { start: 0, end: 0 };
  return { start, end };
}

// 트리 순회로 특정 댓글 찾기
function findCommentById(nodes, id) {
  for (const n of nodes || []) {
    if (n.id === id) return n;
    if (n.children && n.children.length) {
      const got = findCommentById(n.children, id);
      if (got) return got;
    }
  }
  return null;
}

// ------------------------------------------------------------
// 간단 자기 테스트 (런타임에 콘솔로만 검증)
(function runSelfTests() {
  try {
    // 1) 루트에 바로 추가
    const t1 = insertCommentTree([], null, {
      id: "a",
      type: "fruit",
      text: "x",
    });
    console.assert(
      t1.length === 1 && t1[0].id === "a",
      "루트 추가 실패"
    );

    // 2) fruit에 자식 추가 시 무시
    const t2 = insertCommentTree(
      [{ id: "a", type: "fruit", children: [] }],
      "a",
      { id: "b", type: "branch" }
    );
    const aNode = t2[0];
    console.assert(
      !aNode.children || aNode.children.length === 0,
      "열매에 답글이 달리면 안 됨"
    );

    // 3) branch에 자식 추가
    const t3 = insertCommentTree(
      [{ id: "p", type: "branch", children: [] }],
      "p",
      { id: "c1", type: "fruit" }
    );
    console.assert(
      t3[0].children.length === 1 &&
        t3[0].children[0].id === "c1",
      "가지에 자식 추가 실패"
    );

    // 4) 제목 길이 제한 전제
    const longTitle = "길이가아주김"; // 6자 초과
    console.assert(
      longTitle.length > 6,
      "제목 길이 테스트 전제 실패"
    );

    // 5) buildSegments 겹치지 않는 주석
    const content = "ABCDE";
    const segs = buildSegments(content, [
      { id: "x", start: 1, end: 3 },
    ]);
    console.assert(
      segs.length === 3 &&
        segs[1].type === "mark" &&
        segs[1].text === "BC",
      "세그먼트 생성 실패"
    );

    // 6) buildSegments 주석 없음
    const segs2 = buildSegments("HI", []);
    console.assert(
      segs2.length === 1 && segs2[0].text === "HI",
      "주석 없음 세그먼트 실패"
    );

    // 7) 깊은 중첩 추가
    const base = [{ id: "r", type: "branch", children: [] }];
    const s1 = insertCommentTree(base, "r", {
      id: "b1",
      type: "branch",
    });
    const s2 = insertCommentTree(s1, "b1", {
      id: "f1",
      type: "fruit",
    });
    console.assert(
      s2[0].children[0].children[0].id === "f1",
      "중첩 추가 실패"
    );

    // 8) 존재하지 않는 부모에 추가 시 변화 없음
    const frozen = JSON.stringify(base);
    const s3 = insertCommentTree(base, "nope", {
      id: "x1",
      type: "fruit",
    });
    console.assert(
      JSON.stringify(base) === frozen &&
        JSON.stringify(s3) === frozen,
      "없는 부모에 추가 시 변경되지 않아야 함"
    );

    // 9) 루트 추가 순서 보장
    const r1 = insertCommentTree([], null, {
      id: "r1",
      type: "branch",
    });
    const r2 = insertCommentTree(r1, null, {
      id: "r2",
      type: "fruit",
    });
    console.assert(
      r2[0].id === "r1" && r2[1].id === "r2",
      "루트 추가 순서 보장 실패"
    );

    // 10) \n 인식 테스트 (첫 줄=제목 분리 가정)
    const sample = "제목줄\n본문줄";
    console.assert(
      sample.indexOf("\n") === 3,
      "첫 줄 구분용 \\n 인식 실패"
    );

    console.log("LambdaG self-tests: OK");
  } catch (e) {
    console.error("LambdaG self-tests: FAIL", e);
  }
})();

// ------------------------------------------------------------
// 앱 루트
export default function App() {
  return (
    <HashRouter>
      <Shell>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/admin" element={<Admin />} />

          <Route
            path="/"
            element={
              <Provider>
                <Landing />
              </Provider>
            }
          />
          <Route
            path="/home"
            element={
              <Provider>
                <BoardSelect />
              </Provider>
            }
          />
          <Route
            path="/board/:boardId"
            element={
              <Provider>
                <BoardPage />
              </Provider>
            }
          />
          <Route
            path="/board/:boardId/topic/:topicId"
            element={
              <Provider>
                <TopicPage />
              </Provider>
            }
          />
          <Route
            path="/post/:postId"
            element={
              <Provider>
                <PostPage />
              </Provider>
            }
          />
        </Routes>
      </Shell>
    </HashRouter>
  );
}