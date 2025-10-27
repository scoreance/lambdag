// lambda-g/src/api/writeActions.js
import { supabase } from "../supabaseClient.js";

// 현재 로그인된 유저의 id (익명 / 비로그인일 때는 null 가능)
async function getCurrentUserId() {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;
  return user.id;
}

// 주제(토픽) 하나를 보드 안에 만든다.
// boardId: "1" 또는 "2" 같은 문자열
// title: 네가 UI에서 입력한 토픽 제목
export async function saveTopic(boardId, title) {
  const authorId = await getCurrentUserId(); // 로그인 안 돼 있으면 null일 수도 있음

  const { data, error } = await supabase
    .from("topics")
    .insert([
      {
        board_id: boardId,
        title: title,
        // created_at은 DB default now()라 안 넣어도 되고
        // author 추적하려면 topics 테이블에 author_id 칼럼도 추가하고 싶으면 그때 넣으면 됨
      },
    ])
    .select("id, title, created_at, board_id")
    .single();

  return { data, error };
}

// 글(포스트) 하나를 특정 토픽 안에 만든다.
// boardId: "1" / "2"
// topicId: 해당 토픽의 uuid
// title: 글 제목
// content: 글 본문
export async function savePost(boardId, topicId, title, content) {
  const authorId = await getCurrentUserId();

  const { data, error } = await supabase
    .from("posts")
    .insert([
      {
        board_id: boardId,
        topic_id: topicId,
        author_id: authorId,
        title: title,
        content: content,
        // created_at은 DB default now()
      },
    ])
    .select("id, title, content, created_at, board_id, topic_id")
    .single();

  return { data, error };
}
// post에 달리는 가지/열매 코멘트 저장
// postId: 현재 글 id
// parentId: 부모 코멘트 id (최상위면 null)
// type: "branch" | "fruit"
// title: 코멘트의 제목 (ComposeModal에서 받은 값)
// text: 코멘트 본문
export async function saveComment(postId, parentId, type, title, text) {
  const { data, error } = await supabase
    .from("comments")
    .insert([
      {
        post_id: postId,
        parent_id: parentId,
        type: type,
        title: title,
        text: text,
        // created_at은 DB default now()
      },
    ])
    .select("id, post_id, parent_id, type, title, text, created_at")
    .single();

  return { data, error };
}

// 본문 중 특정 구간(start~end)을 comment랑 연결하는 annotation 저장
// postId: 글 id
// commentId: 방금 만든 코멘트 id
// anchor: { start, end } (네가 selUI.anchor로 들고 있던 범위)
export async function saveAnnotation(postId, commentId, anchor) {
  if (!anchor || anchor.start == null || anchor.end == null) {
    // 하이라이트 없이 그냥 댓글만 달 수도 있으니까 anchor 없으면 아무 것도 안 함
    return { data: null, error: null };
  }

  const { data, error } = await supabase
    .from("annotations")
    .insert([
      {
        post_id: postId,
        comment_id: commentId,
        start: anchor.start,
        end: anchor.end,
        // created_at은 DB default now()
      },
    ])
    .select("id, post_id, comment_id, start, end, created_at")
    .single();

  return { data, error };
}
