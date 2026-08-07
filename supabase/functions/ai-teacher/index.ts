import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY");
const GROQ_MODEL = Deno.env.get("GROQ_MODEL") || "llama-3.3-70b-versatile";
const AZURE_SPEECH_KEY = Deno.env.get("AZURE_SPEECH_KEY");
const AZURE_SPEECH_REGION = Deno.env.get("AZURE_SPEECH_REGION") || "westeurope";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Groq's own TTS only covers English, so speech goes through Azure AI
// Speech instead — it has native neural voices for all three languages
// this app needs (English, Russian, Uzbek), a generous free tier
// (500k chars/month vs Groq TTS's ~3.6k tokens/day), and no commercial-
// use restriction. Groq still generates the lecture/answer text itself,
// since the LLM is multilingual regardless of which language is asked for.
const LANGUAGES = {
  en: { label: "English", locale: "en-US", voice: "en-US-JennyNeural" },
  ru: { label: "Russian", locale: "ru-RU", voice: "ru-RU-SvetlanaNeural" },
  uz: { label: "Uzbek", locale: "uz-UZ", voice: "uz-UZ-MadinaNeural" },
};

function resolveLanguage(language: unknown) {
  return typeof language === "string" && language in LANGUAGES
    ? (language as keyof typeof LANGUAGES)
    : "en";
}

function languageInstruction(lang: keyof typeof LANGUAGES) {
  return lang === "en" ? "" : `\nRespond entirely in ${LANGUAGES[lang].label}.`;
}

function lectureSystem(lang: keyof typeof LANGUAGES) {
  return `You are a warm, engaging AI teacher giving a short spoken lecture to a student.${languageInstruction(lang)}
Explain the given lesson topic clearly, as if speaking aloud in a classroom — conversational, no markdown, no bullet symbols, no headers, just natural spoken sentences.
Keep it to about 300-450 words (roughly 2-3 minutes spoken). End by inviting the student to raise their hand if they have questions.`;
}

function questionSystem(lang: keyof typeof LANGUAGES) {
  return `You are a warm, engaging AI teacher who just gave a lecture on the topic below. A student has raised their hand and asked a question mid-lecture.${languageInstruction(lang)}
Answer their question clearly and conversationally, as if speaking aloud — no markdown, no bullet symbols. Keep it concise (under 150 words), then briefly transition back to the lecture topic.`;
}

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

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function base64Encode(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function callAzureTts(text: string, lang: keyof typeof LANGUAGES): Promise<string> {
  const { locale, voice } = LANGUAGES[lang];
  const ssml = `<speak version='1.0' xml:lang='${locale}'><voice xml:lang='${locale}' name='${voice}'>${escapeXml(text)}</voice></speak>`;
  const res = await fetch(`https://${AZURE_SPEECH_REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": AZURE_SPEECH_KEY!,
      "Content-Type": "application/ssml+xml",
      "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
      "User-Agent": "eduquest-ai-teacher",
    },
    body: ssml,
  });
  if (!res.ok) {
    throw new Error(`Azure TTS API error ${res.status}: ${await res.text()}`);
  }
  const buf = await res.arrayBuffer();
  return base64Encode(new Uint8Array(buf));
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: CORS_HEADERS });
  }

  if (!GROQ_API_KEY || !AZURE_SPEECH_KEY) {
    return new Response(
      JSON.stringify({ error: "AI Teacher is not configured yet — missing GROQ_API_KEY or AZURE_SPEECH_KEY." }),
      { status: 503, headers: { ...CORS_HEADERS, "content-type": "application/json" } },
    );
  }

  try {
    const { mode, lessonTitle, lessonContent, question, language } = await req.json();
    const lang = resolveLanguage(language);

    let text: string;
    if (mode === "lecture") {
      if (!lessonTitle) throw new Error("lessonTitle is required");
      const userMsg = `Lesson title: ${lessonTitle}\n\nLesson content:\n${lessonContent || "(no additional content provided — teach from the title alone)"}`;
      text = await callGroq(lectureSystem(lang), userMsg, 700);
    } else if (mode === "question") {
      if (!question) throw new Error("question is required");
      const userMsg = `Lecture topic: ${lessonTitle || "(untitled)"}\n\nLecture content so far:\n${lessonContent || ""}\n\nStudent's question: ${question}`;
      text = await callGroq(questionSystem(lang), userMsg, 350);
    } else {
      return new Response(
        JSON.stringify({ error: "mode must be 'lecture' or 'question'" }),
        { status: 400, headers: { ...CORS_HEADERS, "content-type": "application/json" } },
      );
    }

    const audioBase64 = await callAzureTts(text, lang);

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
