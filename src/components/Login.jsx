import { useState } from "react";
import { supabase } from "../supabaseClient.js";

export default function Login() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  async function handleSendLink() {
    setErrorMsg("");

    // 여기 중요: emailRedirectTo 에서 "/#/admin" 없앰
    // 그냥 origin (http://localhost:5173 이런 형태) 로만 돌려보낸다.
    // 그래야 Supabase가 붙이는 #access_token=... 이 첫 번째 해시가 되고
    // supabase-js가 세션을 잡을 수 있다.
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: window.location.origin,
      },
    });

    if (error) {
      setErrorMsg(error.message || "에러");
    } else {
      setSent(true);
    }
  }

  return (
    <div className="w-screen h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center gap-4 text-sm">
      <div className="text-zinc-300 text-[11px]">
        관리자 로그인
      </div>

      {!sent && (
        <>
          <input
            className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-zinc-100 text-xs w-64 outline-none focus:border-emerald-500/50"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <button
            className="border border-emerald-600/40 text-emerald-400 text-xs rounded-lg px-3 py-2 hover:bg-emerald-600/10"
            onClick={handleSendLink}
          >
            메일로 로그인 링크 보내기
          </button>

          {errorMsg && (
            <div className="text-red-400 text-[10px]">{errorMsg}</div>
          )}
        </>
      )}

      {sent && (
        <div className="text-emerald-400 text-[11px] text-center px-4">
          메일함 가서 링크 누르면 로그인 완료됨.
          (로그인 끝나면 네 브라우저는 세션을 가지게 된다)
        </div>
      )}
    </div>
  );
}
