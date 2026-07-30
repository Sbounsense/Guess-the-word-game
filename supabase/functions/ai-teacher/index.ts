import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY");
const GROQ_MODEL = Deno.env.get("GROQ_MODEL") || "llama-3.3-70b-versatile";
const ELEVENLABS_API_KEY = Deno.env.get("ELEVENLABS_API_KEY");
const ELEVENLABS_VOICE_ID = Deno.env.get("ELEVENLABS_VOICE_ID") || "21m00Tcm4TlvDq8ikWAM";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const LECTURE_SYSTEM = `You are a warm, engaging AI teacher giving a short spoken lecture to a student.
Explain the given lesson topic clearly, as if speaking aloud in a classroom — conversational, no markdown, no bullet symbols, no headers, just natural spoken sentences.
Keep it to about 300-450 words (roughly 2-3 minutes spoken). End by inviting the student to raise their hand if they have questions.`;

const QUESTION_SYSTEM = `You are a warm, engaging AI teacher who just gave a lecture on the topic below. A student has raised their hand and asked a question mid-lecture.
Answer their question clearly and conversationally, as if speaking aloud — no markdown, no bullet symbols. Keep it concise (under 150 words), then briefly transition back to the lecture topic.`;

async function callGroq(system: string, userMessage: string, maxTokens: number): Promise<string> {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "Authorization": `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      max_tokens: maxTokens,
      messages: [
        { role: "system", content: system },
        { role: "user", content: userMessage },
      ],
    }),
  });
  if (!res.ok) {
    throw new Error(`Groq API error ${res.status}: ${await res.text()}`);
  }
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "";
}

function base64Encode(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function callElevenLabs(text: string): Promise<string> {
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICE_ID}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "xi-api-key": ELEVENLABS_API_KEY!,
      "accept": "audio/mpeg",
    },
    body: JSON.stringify({
      text,
      model_id: "eleven_multilingual_v2",
      voice_settings: { stability: 0.5, similarity_boost: 0.75 },
    }),
  });
  if (!res.ok) {
    throw new Error(`ElevenLabs API error ${res.status}: ${await res.text()}`);
  }
  const buf = await res.arrayBuffer();
  return base64Encode(new Uint8Array(buf));
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: CORS_HEADERS });
  }

  if (!GROQ_API_KEY || !ELEVENLABS_API_KEY) {
    return new Response(
      JSON.stringify({ error: "AI Teacher is not configured yet — missing API keys." }),
      { status: 503, headers: { ...CORS_HEADERS, "content-type": "application/json" } },
    );
  }

  try {
    const { mode, lessonTitle, lessonContent, question } = await req.json();

    let text: string;
    if (mode === "lecture") {
      if (!lessonTitle) throw new Error("lessonTitle is required");
      const userMsg = `Lesson title: ${lessonTitle}\n\nLesson content:\n${lessonContent || "(no additional content provided — teach from the title alone)"}`;
      text = await callGroq(LECTURE_SYSTEM, userMsg, 700);
    } else if (mode === "question") {
      if (!question) throw new Error("question is required");
      const userMsg = `Lecture topic: ${lessonTitle || "(untitled)"}\n\nLecture content so far:\n${lessonContent || ""}\n\nStudent's question: ${question}`;
      text = await callGroq(QUESTION_SYSTEM, userMsg, 350);
    } else {
      return new Response(
        JSON.stringify({ error: "mode must be 'lecture' or 'question'" }),
        { status: 400, headers: { ...CORS_HEADERS, "content-type": "application/json" } },
      );
    }

    const audioBase64 = await callElevenLabs(text);

    return new Response(JSON.stringify({ text, audioBase64 }), {
      headers: { ...CORS_HEADERS, "content-type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : String(err) }),
      { status: 500, headers: { ...CORS_HEADERS, "content-type": "application/json" } },
    );
  }
});
