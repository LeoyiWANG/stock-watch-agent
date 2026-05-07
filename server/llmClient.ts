interface LlmMessage {
  role: "system" | "user";
  content: string;
}

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
}

export class LlmConfigurationError extends Error {}

function readEnv(name: string) {
  if (process.env[name]) return process.env[name];

  const envPath = path.resolve(process.cwd(), ".env");
  if (!existsSync(envPath)) return undefined;

  const line = readFileSync(envPath, "utf-8")
    .split(/\r?\n/)
    .find((entry) => entry.trim().startsWith(`${name}=`));
  if (!line) return undefined;

  return line.slice(name.length + 1).trim().replace(/^["']|["']$/g, "");
}

export async function callLlmJson(messages: LlmMessage[]): Promise<unknown> {
  const apiKey = readEnv("LLM_API_KEY") ?? readEnv("OPENAI_API_KEY");
  if (!apiKey) {
    throw new LlmConfigurationError("missing_llm_api_key");
  }

  const model = readEnv("LLM_MODEL") ?? readEnv("OPENAI_MODEL") ?? "deepseek-v4-flash";
  const baseUrl = (readEnv("LLM_BASE_URL") ?? readEnv("OPENAI_BASE_URL") ?? "https://api.deepseek.com").replace(/\/$/, "");

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.2,
      response_format: { type: "json_object" },
    }),
  });

  if (!response.ok) {
    throw new Error(`llm_http_${response.status}`);
  }

  const data = (await response.json()) as ChatCompletionResponse;
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("llm_empty_response");
  }

  return JSON.parse(content) as unknown;
}
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
