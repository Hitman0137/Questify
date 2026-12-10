import re

KNOWN_TAGS = (
    "mission_title",
    "mission_description",
    "learner_code",
    "error_output",
    "code_snippet",
    "topic",
    "hint_level",
)

_TAG_NEUTRALIZE_RE = re.compile(
    r"<(/?\s*(?:" + "|".join(KNOWN_TAGS) + r")\b[^>]*)>",
    re.IGNORECASE,
)


def neutralize_tags(text: str) -> str:
    """Neutralize occurrences of our delimiter tags inside untrusted learner text."""
    return _TAG_NEUTRALIZE_RE.sub("\u2039\\1\u203a", text)


def wrap_block(tag: str, text: str) -> str:
    """Wrap untrusted text in a fixed delimiter block after neutralizing internal tags."""
    safe_text = neutralize_tags(text)
    return f"<{tag}>\n{safe_text}\n</{tag}>"


def build_user_message(blocks: list[tuple[str, str]]) -> str:
    """Build a structured user message from (tag, text) pairs."""
    return "\n\n".join(wrap_block(tag, text) for tag, text in blocks)
