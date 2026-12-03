"""Rich-text instructions (start page, section instructions).

The builder's editor (Tiptap) saves a document as JSON, never HTML. Every save is cleaned
here: only the allowed nodes and marks survive, with only the attributes they need, and
links must be http(s). The respondent form renders this JSON itself, so nothing stored can
run as HTML.

Allowed: paragraphs, one heading size, bullet and numbered lists, line breaks; bold,
italic, underline and links.
"""

import re
from typing import Any

MAX_NODES = 3000
MAX_DEPTH = 8
MAX_HREF = 2000
HEADING_LEVEL = 3
MAX_LIST_START = 10_000
_HREF = re.compile(r"^https?://[^\s]+$", re.IGNORECASE)

BLOCKS = {"paragraph", "heading", "bulletList", "orderedList", "listItem"}
MARKS = {"bold", "italic", "underline", "link"}


class RichTextError(ValueError):
    """The document has something the editor can't produce."""


def _mark(mark: Any) -> dict[str, Any]:
    if not isinstance(mark, dict) or mark.get("type") not in MARKS:
        msg = "Instructions contain formatting that isn't allowed"
        raise RichTextError(msg)
    if mark["type"] != "link":
        return {"type": mark["type"]}
    href = str((mark.get("attrs") or {}).get("href") or "").strip()
    if len(href) > MAX_HREF or not _HREF.match(href):
        msg = "Links must start with http:// or https://"
        raise RichTextError(msg)
    return {"type": "link", "attrs": {"href": href}}


class _Cleaner:
    def __init__(self) -> None:
        self.nodes = 0

    def node(self, node: Any, depth: int) -> dict[str, Any]:
        self.nodes += 1
        if self.nodes > MAX_NODES or depth > MAX_DEPTH:
            msg = "Instructions are too long or too deeply nested"
            raise RichTextError(msg)
        if not isinstance(node, dict):
            msg = "Instructions aren't in the expected format"
            raise RichTextError(msg)
        kind = node.get("type")
        if kind == "text":
            text = node.get("text")
            if not isinstance(text, str) or not text:
                msg = "Instructions aren't in the expected format"
                raise RichTextError(msg)
            marks = [_mark(m) for m in node.get("marks") or []]
            return {"type": "text", "text": text, **({"marks": marks} if marks else {})}
        if kind == "hardBreak":
            return {"type": "hardBreak"}
        if kind not in BLOCKS:
            msg = "Instructions contain formatting that isn't allowed"
            raise RichTextError(msg)
        out: dict[str, Any] = {"type": kind}
        if kind == "heading":
            out["attrs"] = {"level": HEADING_LEVEL}
        elif kind == "orderedList":
            start = (node.get("attrs") or {}).get("start", 1)
            out["attrs"] = {
                "start": start if isinstance(start, int) and 0 < start < MAX_LIST_START else 1
            }
        children = [self.node(child, depth + 1) for child in node.get("content") or []]
        if children:
            out["content"] = children
        return out


def _blank(node: dict[str, Any]) -> bool:
    return node["type"] == "paragraph" and "content" not in node


def clean_doc(value: Any) -> dict[str, Any] | None:
    """A safe copy of an editor document, or None for an empty one."""
    if value is None:
        return None
    if not isinstance(value, dict) or value.get("type") != "doc":
        msg = "Instructions aren't in the expected format"
        raise RichTextError(msg)
    cleaner = _Cleaner()
    content = [cleaner.node(child, 1) for child in value.get("content") or []]
    # The editor keeps an empty paragraph at the end (and one may lead); they'd show as gaps.
    while content and _blank(content[-1]):
        content.pop()
    while content and _blank(content[0]):
        content.pop(0)
    doc = {"type": "doc", "content": content}
    return doc if plain_text(doc).strip() else None


def plain_text(doc: dict[str, Any] | None) -> str:
    """The words of a document: blocks on their own lines (for limits and search)."""
    if not doc:
        return ""
    lines: list[str] = []

    def walk(node: dict[str, Any]) -> str:
        if node["type"] == "text":
            return str(node["text"])
        if node["type"] == "hardBreak":
            return "\n"
        inner = "".join(walk(child) for child in node.get("content", []))
        if node["type"] in ("paragraph", "heading"):
            lines.append(inner)
        return ""

    for block in doc.get("content", []):
        walk(block)
    return "\n".join(lines)
