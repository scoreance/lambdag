import { createContext, useContext, useEffect, useState } from "react";

const DataContext = createContext(null);

// 첫 로드 시 localStorage에서 복구하거나 시드 데이터를 만든다
function loadInitialState() {
  const raw = localStorage.getItem("lambdaG_state_v1");
  if (raw) {
    try {
      return JSON.parse(raw);
    } catch (_) {
      // 파싱 실패하면 새 시드로 간다
    }
  }

  // 시드 데이터(예시)
  // boards: 1, 2 라고 가정하고, board 1 안에 topic t1 하나 있고, 그 topic 안에 post p1 하나 있는 상태
  const seedTopicId = "t1";
  const seedPostId = "p1";

  return {
    dictatorMessage: "이 커뮤니티는 논쟁으로 정제된다.",

    topics: {
      [seedTopicId]: {
        id: seedTopicId,
        boardId: "1",
        title: "첫 번째 주제",
        postIds: [seedPostId],
        createdAt: Date.now(),
      },
    },

    posts: {
      [seedPostId]: {
        id: seedPostId,
        boardId: "1",
        topicId: seedTopicId,
        title: "첫 글",
        content:
          "여기는 람다쥐 프로토타입입니다. 본문 일부를 드래그해서 반박을 달 수 있게 하는 구조로 갈 예정입니다.",
        // annotations: 본문 특정 구간에 대한 코멘트 하이라이트 정보
        annotations: [],
        // commentTree: 논쟁 트리 구조. 나중에 트리 데이터 옮겨오면 된다.
        commentTree: {
          id: "root",
          type: "root",
          text: "루트 주장",
          children: [],
        },
        createdAt: Date.now(),
      },
    },
  };
}

export function StoreProvider({ children }) {
  const [state, setState] = useState(loadInitialState);

  // 글 추가
  function addPost({ id, boardId, topicId, title, content }) {
    setState((prev) => {
      const newPosts = {
        ...prev.posts,
        [id]: {
          id,
          boardId,
          topicId,
          title,
          content,
          annotations: [],
          commentTree: {
            id: "root-" + id,
            type: "root",
            text: "루트 주장",
            children: [],
          },
          createdAt: Date.now(),
        },
      };

      const oldTopic = prev.topics[topicId];
      const newTopic = {
        ...oldTopic,
        postIds: [...oldTopic.postIds, id],
      };

      return {
        ...prev,
        posts: newPosts,
        topics: {
          ...prev.topics,
          [topicId]: newTopic,
        },
      };
    });
  }

  // 토픽 추가
  function addTopic({ id, boardId, title }) {
    setState((prev) => ({
      ...prev,
      topics: {
        ...prev.topics,
        [id]: {
          id,
          boardId,
          title,
          postIds: [],
          createdAt: Date.now(),
        },
      },
    }));
  }

  // 독재자의 말 변경
  function setDictatorMessage(msg) {
    setState((prev) => ({
      ...prev,
      dictatorMessage: msg,
    }));
  }

  // 나중에: 댓글/트리 조작, annotation 추가 함수 등도 여기에 추가

  // state 바뀔 때마다 localStorage에 저장
  useEffect(() => {
    localStorage.setItem("lambdaG_state_v1", JSON.stringify(state));
  }, [state]);

  const value = {
    state,
    addPost,
    addTopic,
    setDictatorMessage,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useStore() {
  const ctx = useContext(DataContext);
  if (!ctx) {
    throw new Error("useStore must be used inside <StoreProvider>");
  }
  return ctx;
}
