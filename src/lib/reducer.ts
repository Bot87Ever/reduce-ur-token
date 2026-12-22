import type { TargetModel } from "./tokenizer";

export type ReductionMode = "format_only" | "lossless" | "ultra_dense";

export interface ReductionResult {
  output: string;
  engineUsed: string;
  modelUsed: string;
  apiInputTokens: number;
  apiOutputTokens: number;
  notes: string[];
}

export interface GeneratorResult {
  output: string;
  engineUsed: string;
  modelUsed: string;
  apiInputTokens: number;
  apiOutputTokens: number;
}

/**
 * Stage 1: Deterministic Format-Only Reducer (0 AI cost, 0 words removed).
 * Preserves every meaningful word and fenced code block while stripping
 * token-wasting whitespace, decorative dividers, and pretty-printed JSON.
 */
export function deterministicFormatReduce(raw: string): {
  output: string;
  notes: string[];
} {
  if (!raw.trim()) return { output: "", notes: [] };

  const notes: string[] = [];
  let text = raw.replace(/\r\n/g, "\n").trim();

  // Protect fenced code blocks while cleaning prose around them
  const codeBlocks: string[] = [];
  text = text.replace(/```[\s\S]*?```/g, (block) => {
    const match = block.match(/^```([a-zA-Z0-9_-]*)\n([\s\S]*?)```$/);
    if (match) {
      const lang = match[1]?.toLowerCase() ?? "";
      let body = match[2];
      // Minify JSON code blocks safely without changing keys or values
      if (lang === "json" || (!lang && body.trim().startsWith("{"))) {
        try {
          const parsed = JSON.parse(body);
          const minified = JSON.stringify(parsed);
          if (minified.length < body.length) {
            body = minified;
            notes.push("Minified embedded JSON block");
          }
        } catch {
          // Not valid JSON; keep as-is
        }
      }
      const cleaned = `\`\`\`${match[1]}\n${body.trimEnd()}\n\`\`\``;
      const idx = codeBlocks.push(cleaned) - 1;
      return `__RUT_CODE_BLOCK_${idx}__`;
    }
    const idx = codeBlocks.push(block) - 1;
    return `__RUT_CODE_BLOCK_${idx}__`;
  });

  const beforeLen = text.length;

  // Remove decorative ASCII divider lines (===, ---, ***, ### lines)
  const withoutDividers = text.replace(/^[ \t]*[=\-*_~#]{4,}[ \t]*$/gm, "");
  if (withoutDividers !== text) {
    notes.push("Removed decorative separator lines");
    text = withoutDividers;
  }

  // Collapse repeated punctuation like "!!!" or "???"
  const withoutPunct = text.replace(/([!?])\1{2,}/g, "$1");
  if (withoutPunct !== text) {
    notes.push("Trimmed repeated punctuation");
    text = withoutPunct;
  }

  // Strip trailing spaces per line and collapse multiple spaces inside lines
  text = text
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, "").replace(/ {2,}/g, " "))
    .join("\n");

  // Collapse 2+ consecutive blank lines into at most 1 newline
  text = text.replace(/\n{3,}/g, "\n\n").replace(/\n{2,}/g, "\n");

  // Minify inline standalone JSON objects when safe
  text = text.replace(/\{[\s\S]{10,4000}?\}/g, (candidate) => {
    if (!candidate.includes("\n")) return candidate;
    try {
      const parsed = JSON.parse(candidate);
      const compact = JSON.stringify(parsed);
      if (compact.length < candidate.length) {
        notes.push("Compacted inline JSON");
        return compact;
      }
    } catch {
      // Not valid JSON
    }
    return candidate;
  });

  if (text.length < beforeLen && notes.length === 0) {
    notes.push("Cleaned extra spaces & blank lines");
  }

  // Restore fenced code blocks
  text = text.replace(/__RUT_CODE_BLOCK_(\d+)__/g, (_, idx) => {
    return codeBlocks[Number(idx)] ?? "";
  });

  return { output: text.trim(), notes };
}

/**
 * Rule-based local fallback if no Gemini/Groq API key is configured yet.
 * Removes common conversational filler while keeping core constraints intact.
 */
function heuristicProseReduce(input: string, mode: ReductionMode): string {
  const { output: stage1 } = deterministicFormatReduce(input);
  if (mode === "format_only") return stage1;

  const fillerPatterns: Array<[RegExp, string]> = [
    [/\bplease kindly\b/gi, ""],
    [/\bi would really appreciate it if you could\b/gi, ""],
    [/\bi want you to act as an? (world-class |expert )?/gi, "Role: "],
    [/\bplease make sure (that )?you\b/gi, "Ensure you"],
    [/\bit is very important that you\b/gi, "Must:"],
    [/\bin order to\b/gi, "to"],
    [/\bdue to the fact that\b/gi, "because"],
    [/\bat this point in time\b/gi, "now"],
    [/\bfor the purpose of\b/gi, "for"],
    [/\bthank you so much in advance[.!]*/gi, ""],
    [/\bhello,? ai[,.!]*/gi, ""],
    [/\bhi claude[,.!]*/gi, ""],
    [/\bhi chatgpt[,.!]*/gi, ""],
    [/\bplease\b/gi, ""],
  ];

  let out = stage1;
  for (const [pattern, replacement] of fillerPatterns) {
    out = out.replace(pattern, replacement);
  }

  if (mode === "ultra_dense") {
    out = out
      .replace(/\bmake sure to\b/gi, "must")
      .replace(/\bdo not forget to\b/gi, "must")
      .replace(/\bprovide a detailed explanation of\b/gi, "explain")
      .replace(/\bstep-by-step guide\b/gi, "steps");
  }

  return deterministicFormatReduce(out).output;
}

function buildReductionSystemPrompt(
  mode: ReductionMode,
  target: TargetModel
): string {
  const targetLabel =
    target === "claude"
      ? "Claude"
      : target === "chatgpt"
        ? "ChatGPT"
        : target === "cursor"
          ? "Cursor AI"
          : "Gemini";

  if (mode === "ultra_dense") {
    return [
      `You are an elite prompt compression engine optimizing prompts for ${targetLabel}.`,
      `Goal: Reduce token count as aggressively as possible (target 40-70% reduction) while keeping 100% of technical requirements, constraints, edge cases, variable names, file paths, and code blocks intact.`,
      `Rules:`,
      `1. Remove all politeness, greetings, filler words, and repetitive explanations.`,
      `2. Convert verbose paragraphs into terse bullet directives or key:value pairs.`,
      `3. NEVER invent new requirements and NEVER drop any actual constraint, API name, URL, or code snippet.`,
      `4. Return ONLY the compressed prompt text. Do NOT add intro, notes, quotes, or markdown wrappers around the whole output.`,
    ].join("\n");
  }

  return [
    `You are a lossless prompt optimizer for ${targetLabel}.`,
    `Goal: Cut unnecessary tokens (typically 25-50%) while preserving every instruction, nuance, example, variable, and code block.`,
    `Rules:`,
    `1. Strip filler phrases ("please", "kindly", "it is important that", conversational fluff) and duplicate sentences.`,
    `2. Replace wordy phrasing with concise wording without losing any meaning or tone constraints.`,
    `3. Keep all technical details, code blocks, JSON keys, and constraints exact.`,
    `4. Return ONLY the optimized prompt text. Do NOT wrap it in commentary or explanations.`,
  ].join("\n");
}

async function callGemini(params: {
  apiKey: string;
  model: string;
  systemPrompt: string;
  userPrompt: string;
}): Promise<{
  text: string;
  inputTokens: number;
  outputTokens: number;
} | null> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    params.model
  )}:generateContent?key=${encodeURIComponent(params.apiKey)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: params.systemPrompt }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: params.userPrompt }],
        },
      ],
      generationConfig: {
        temperature: 0.2,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Gemini error ${res.status}: ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
    usageMetadata?: {
      promptTokenCount?: number;
      candidatesTokenCount?: number;
    };
  };

  const text =
    data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim() ?? "";

  if (!text) return null;

  // Strip outer markdown fence if the LLM wrapped the whole prompt in ```text ... ```
  const unwrapped = text.match(/^```(?:text|markdown|md|prompt)?\s*\n([\s\S]*?)\n```$/i);
  const cleanText = unwrapped ? unwrapped[1].trim() : text;

  return {
    text: cleanText,
    inputTokens: data.usageMetadata?.promptTokenCount ?? 0,
    outputTokens: data.usageMetadata?.candidatesTokenCount ?? 0,
  };
}

async function callGroq(params: {
  apiKey: string;
  model: string;
  systemPrompt: string;
  userPrompt: string;
}): Promise<{
  text: string;
  inputTokens: number;
  outputTokens: number;
} | null> {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.apiKey}`,
    },
    body: JSON.stringify({
      model: params.model,
      temperature: 0.2,
      messages: [
        { role: "system", content: params.systemPrompt },
        { role: "user", content: params.userPrompt },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Groq error ${res.status}: ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };

  const text = data.choices?.[0]?.message?.content?.trim() ?? "";
  if (!text) return null;

  return {
    text,
    inputTokens: data.usage?.prompt_tokens ?? 0,
    outputTokens: data.usage?.completion_tokens ?? 0,
  };
}

/**
 * Runs the full prompt reduction pipeline (Stage 1 -> Stage 2 AI -> Stage 1 cleanup).
 */
export async function reducePrompt(params: {
  input: string;
  mode: ReductionMode;
  target: TargetModel;
  byokGeminiKey?: string;
}): Promise<ReductionResult> {
  const stage1 = deterministicFormatReduce(params.input);

  if (params.mode === "format_only") {
    return {
      output: stage1.output,
      engineUsed: "deterministic",
      modelUsed: "stage1-format-only",
      apiInputTokens: 0,
      apiOutputTokens: 0,
      notes:
        stage1.notes.length > 0
          ? stage1.notes
          : ["Zero words altered — formatting optimized"],
    };
  }

  const systemPrompt = buildReductionSystemPrompt(params.mode, params.target);
  const userPrompt = `Compress the prompt below:\n\n${stage1.output}`;

  const geminiKey = params.byokGeminiKey?.trim() || process.env.GEMINI_API_KEY?.trim();
  const geminiModel = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const groqModel = process.env.GROQ_MODEL?.trim() || "llama-3.1-8b-instant";

  if (geminiKey) {
    try {
      const res = await callGemini({
        apiKey: geminiKey,
        model: geminiModel,
        systemPrompt,
        userPrompt,
      });
      if (res && res.text) {
        const cleaned = deterministicFormatReduce(res.text);
        return {
          output: cleaned.output,
          engineUsed: params.byokGeminiKey?.trim() ? "byok" : "gemini",
          modelUsed: geminiModel,
          apiInputTokens: res.inputTokens,
          apiOutputTokens: res.outputTokens,
          notes: [
            ...stage1.notes,
            params.mode === "ultra_dense"
              ? "AI compressed into dense directives"
              : "AI stripped filler while keeping meaning",
          ],
        };
      }
    } catch (err) {
      console.warn("Gemini reduction failed, trying fallback:", err);
    }
  }

  if (groqKey) {
    try {
      const res = await callGroq({
        apiKey: groqKey,
        model: groqModel,
        systemPrompt,
        userPrompt,
      });
      if (res && res.text) {
        const cleaned = deterministicFormatReduce(res.text);
        return {
          output: cleaned.output,
          engineUsed: "groq",
          modelUsed: groqModel,
          apiInputTokens: res.inputTokens,
          apiOutputTokens: res.outputTokens,
          notes: [...stage1.notes, "AI compressed via Groq fallback"],
        };
      }
    } catch (err) {
      console.warn("Groq fallback failed:", err);
    }
  }

  // Graceful fallback when no API key is configured yet (local testing mode)
  const fallback = heuristicProseReduce(params.input, params.mode);
  return {
    output: fallback,
    engineUsed: "deterministic-fallback",
    modelUsed: "local-rule-engine",
    apiInputTokens: 0,
    apiOutputTokens: 0,
    notes: [
      ...stage1.notes,
      "Local rule compressor active (add GEMINI_API_KEY for full AI compression)",
    ],
  };
}

/**
 * Generates an already token-efficient prompt from a rough user idea.
 */
export async function generateOptimizedPrompt(params: {
  idea: string;
  target: TargetModel;
  style: "concise" | "structured" | "coding";
  byokGeminiKey?: string;
}): Promise<GeneratorResult> {
  const targetName =
    params.target === "claude"
      ? "Claude"
      : params.target === "chatgpt"
        ? "ChatGPT"
        : params.target === "cursor"
          ? "Cursor"
          : "Gemini";

  const systemPrompt = [
    `You write ultra-clean, token-efficient prompts tailored for ${targetName}.`,
    `Style requested: ${params.style}.`,
    `Rules:`,
    `1. Turn the user's rough idea into a high-performing prompt with clear Role, Goal, Constraints, and Output Format.`,
    `2. Keep wording tight—zero fluff, zero wasted filler tokens.`,
    `3. Output ONLY the finished prompt so the user can copy-paste it directly.`,
  ].join("\n");

  const geminiKey = params.byokGeminiKey?.trim() || process.env.GEMINI_API_KEY?.trim();
  const geminiModel = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const groqModel = process.env.GROQ_MODEL?.trim() || "llama-3.1-8b-instant";

  if (geminiKey) {
    try {
      const res = await callGemini({
        apiKey: geminiKey,
        model: geminiModel,
        systemPrompt,
        userPrompt: `User idea: ${params.idea.trim()}`,
      });
      if (res?.text) {
        return {
          output: deterministicFormatReduce(res.text).output,
          engineUsed: params.byokGeminiKey?.trim() ? "byok" : "gemini",
          modelUsed: geminiModel,
          apiInputTokens: res.inputTokens,
          apiOutputTokens: res.outputTokens,
        };
      }
    } catch (err) {
      console.warn("Gemini generator failed:", err);
    }
  }

  if (groqKey) {
    try {
      const res = await callGroq({
        apiKey: groqKey,
        model: groqModel,
        systemPrompt,
        userPrompt: `User idea: ${params.idea.trim()}`,
      });
      if (res?.text) {
        return {
          output: deterministicFormatReduce(res.text).output,
          engineUsed: "groq",
          modelUsed: groqModel,
          apiInputTokens: res.inputTokens,
          apiOutputTokens: res.outputTokens,
        };
      }
    } catch (err) {
      console.warn("Groq generator failed:", err);
    }
  }

  // Clean local template fallback if no AI key configured yet
  const cleanIdea = params.idea.trim();
  const template = [
    `Role: Expert ${params.style === "coding" ? "software engineer" : "assistant"} (${targetName})`,
    `Task: ${cleanIdea}`,
    `Constraints:`,
    `- Be accurate, direct, and skip filler.`,
    `- Call out missing inputs or edge cases before assuming.`,
    `Output: Structured, concise answer ready to use.`,
  ].join("\n");

  return {
    output: template,
    engineUsed: "deterministic-fallback",
    modelUsed: "local-template-engine",
    apiInputTokens: 0,
    apiOutputTokens: 0,
  };
}
