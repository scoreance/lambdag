import { useEffect, useState } from "react";
import { supabase } from "../supabaseClient.js";

export default function Admin() {
  const [loading, setLoading] = useState(true);     // 이 페이지 준비중?
  const [allowed, setAllowed] = useState(false);    // 관리자냐?
  const [messageText, setMessageText] = useState(""); // 독재자의 말 현재값
  const [saveStatus, setSaveStatus] = useState("");   // 저장 결과 표시

  // 페이지 처음 들어왔을 때: 로그인 유저 확인 → 관리자 여부 확인 → dictator_message 불러오기
  useEffect(() => {
    async function init() {
      setLoading(true);
      setSaveStatus("");

      // 1. 현재 로그인된 유저 가져오기
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        // 로그인 안 된 상태
        setAllowed(false);
        setLoading(false);
        return;
      }

      // 2. 그 유저가 관리자(profiles.is_admin=true)인지 확인
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("is_admin")
        .eq("user_id", user.id)
        .single();

      if (profileError || !profileData || profileData.is_admin !== true) {
        // 관리자 아님
        setAllowed(false);
        setLoading(false);
        return;
      }

      // 3. 관리자면 dictator_message 테이블에서 body 불러오기
      const { data: dictData, error: dictError } = await supabase
        .from("dictator_message")
        .select("body")
        .eq("id", 1)
        .single();

      if (!dictError && dictData && dictData.body != null) {
        setMessageText(dictData.body);
      }

      setAllowed(true);
      setLoading(false);
    }

    init();
  }, []);

  // 저장 버튼 눌렀을 때: dictator_message 업데이트 (관리자만 성공)
  async function handleSave() {
    setSaveStatus("");

    const { error } = await supabase
      .from("dictator_message")
      .update({ body: messageText })
      .eq("id", 1);

    if (error) {
      setSaveStatus("저장 실패 (권한 없음 또는 에러)");
    } else {
      setSaveStatus("저장 완료");
    }
  }

  // 상태별 화면
  if (loading) {
    return (
      <div className="w-screen h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center text-[11px] text-zinc-500">
        로딩중...
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="w-screen h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center text-[11px] text-red-400 text-center px-4">
        권한 없음 / 로그인하거나 관리자 계정인지 확인해라
      </div>
    );
  }

  // allowed === true 인 상태 (관리자 전용 UI)
  return (
    <div className="w-screen h-screen bg-zinc-950 text-zinc-100 flex flex-col p-6 gap-4 text-xs">
      <div className="text-emerald-400 text-sm font-semibold">
        독재자의 말 편집
      </div>

      <textarea
        className="bg-zinc-900 border border-emerald-600/40 rounded-xl p-3 text-zinc-100 text-xs h-32 outline-none focus:border-emerald-400/50"
        value={messageText}
        onChange={(e) => setMessageText(e.target.value)}
      />

      <button
        className="self-start border border-emerald-600/40 text-emerald-400 rounded-lg px-3 py-2 hover:bg-emerald-600/10"
        onClick={handleSave}
      >
        저장
      </button>

      {saveStatus && (
        <div className="text-[10px] text-zinc-400">{saveStatus}</div>
      )}
    </div>
  );
}
