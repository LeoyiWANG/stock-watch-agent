# DeepSeek LLM Setup

The video insight module uses DeepSeek through an OpenAI-compatible Chat Completions API.

Create a local `.env` file in the project root:

```bash
LLM_API_KEY=your_deepseek_api_key
LLM_BASE_URL=https://api.deepseek.com
LLM_MODEL=deepseek-v4-flash
```

`LLM_BASE_URL` defaults to `https://api.deepseek.com`.

`LLM_MODEL` defaults to `deepseek-v4-flash`.

To switch to the pro model later:

```bash
LLM_MODEL=deepseek-v4-pro
```

OpenAI-compatible aliases are also supported:

```bash
OPENAI_API_KEY=your_api_key
OPENAI_BASE_URL=https://api.deepseek.com
OPENAI_MODEL=deepseek-v4-flash
```

Do not commit `.env`. It contains secrets and should stay local.
