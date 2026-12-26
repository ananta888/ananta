"""Rebuild only plain text and inline PNG content before forwarding to a local vision runner."""

import base64

PREFIX = "data:image/png;base64,"


def chat_payload(payload, basalt=False, *, profile=None):
    turns = payload["messages"]
    if not 2 <= len(turns) <= 6 or turns[0]["role"] != "system" or turns[-1]["role"] != "user":
        raise ValueError()
    clean = []
    for i, turn in enumerate(turns[:-1]):
        role, text = turn["role"], turn["content"]
        if (i and role not in ("assistant", "user")) or not isinstance(text, str) or len(text) > 4000:
            raise ValueError()
        clean.append({"role": role, "content": text})
    image, prompt = turns[-1]["content"]
    url = image["image_url"]["url"]
    if (
        not isinstance(url, str)
        or not url.startswith(PREFIX)
        or not base64.b64decode(url[len(PREFIX) :], validate=True).startswith(b"\x89PNG\r\n\x1a\n")
        or not isinstance(prompt["text"], str)
        or len(prompt["text"]) > 9000
    ):
        raise ValueError()
    clean.append(
        {
            "role": "user",
            "content": [{"type": "image_url", "image_url": {"url": url}}, {"type": "text", "text": prompt["text"]}],
        }
    )
    limit = payload["max_tokens"]
    if type(limit) is not int or not 1 <= limit <= 384:
        raise ValueError()
    options = (
        {"model": "qwen4-basalt", "thinking": False}
        if basalt
        else {"cache_prompt": False, "chat_template_kwargs": {"enable_thinking": False}}
    )
    if profile == "inkling" and not basalt:
        # Inkling's embedded template uses reasoning_effort, defaulting to high.
        # With the CPU token cap this could exhaust the budget before the answer.
        options["chat_template_kwargs"] = {"reasoning_effort": "none"}
        # Continue a visible answer block instead of sampling another thought block.
        clean.append({"role": "assistant", "content": "Antwort: "})
        options.update(continue_final_message=True, add_generation_prompt=False)
    if profile == "nanbeige" and not basalt:
        options.update(top_p=0.95, top_k=20, temperature=0.6)
    else:
        options["temperature"] = 0.1
    return dict(messages=clean, stream=False, max_tokens=limit, **options)
