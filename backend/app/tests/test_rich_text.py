"""Rich-text instructions: only the allowed formatting is kept, and nothing unsafe."""

from typing import Any

import pytest

from app.services.rich_text import MAX_NODES, RichTextError, clean_doc, plain_text


def text(value: str, *marks: dict[str, Any]) -> dict[str, Any]:
    return {"type": "text", "text": value, **({"marks": list(marks)} if marks else {})}


def para(*content: dict[str, Any]) -> dict[str, Any]:
    return {"type": "paragraph", "content": list(content)}


def doc(*content: dict[str, Any]) -> dict[str, Any]:
    return {"type": "doc", "content": list(content)}


def test_keeps_the_allowed_formatting_and_drops_extra_attributes() -> None:
    editor_output = doc(
        {
            "type": "heading",
            "attrs": {"level": 1, "textAlign": "center", "id": "x"},
            "content": [text("Before you start")],
        },
        para(
            text("Watch ", {"type": "italic"}),
            text("every", {"type": "bold"}, {"type": "underline"}),
            {"type": "hardBreak"},
            text(
                "video",
                {
                    "type": "link",
                    "attrs": {
                        "href": " https://intranet/fire ",
                        "target": "_self",
                        "onclick": "x()",
                    },
                },
            ),
        ),
        {
            "type": "orderedList",
            "attrs": {"start": 3, "type": None},
            "content": [{"type": "listItem", "content": [para(text("One"))]}],
        },
        {"type": "bulletList", "content": [{"type": "listItem", "content": [para(text("Two"))]}]},
    )

    cleaned = clean_doc(editor_output)

    assert cleaned == doc(
        {"type": "heading", "attrs": {"level": 3}, "content": [text("Before you start")]},
        para(
            text("Watch ", {"type": "italic"}),
            text("every", {"type": "bold"}, {"type": "underline"}),
            {"type": "hardBreak"},
            text("video", {"type": "link", "attrs": {"href": "https://intranet/fire"}}),
        ),
        {
            "type": "orderedList",
            "attrs": {"start": 3},
            "content": [{"type": "listItem", "content": [para(text("One"))]}],
        },
        {"type": "bulletList", "content": [{"type": "listItem", "content": [para(text("Two"))]}]},
    )
    assert plain_text(cleaned) == "Before you start\nWatch every\nvideo\nOne\nTwo"


@pytest.mark.parametrize(
    ("bad", "message"),
    [
        (doc(para(text("x", {"type": "link", "attrs": {"href": "javascript:alert(1)"}}))), "http"),
        (doc(para(text("x", {"type": "link", "attrs": {"href": "/relative"}}))), "http"),
        (doc(para(text("x", {"type": "strike"}))), "isn't allowed"),
        (doc({"type": "codeBlock", "content": [text("x")]}), "isn't allowed"),
        (doc({"type": "image", "attrs": {"src": "https://x/y.png"}}), "isn't allowed"),
        (doc(para({"type": "text", "text": ""})), "expected format"),
        ({"type": "paragraph"}, "expected format"),
        ("<p>html</p>", "expected format"),
    ],
)
def test_refuses_anything_else(bad: Any, message: str) -> None:
    with pytest.raises(RichTextError, match=message):
        clean_doc(bad)


def test_empty_documents_are_nothing_and_huge_ones_are_refused() -> None:
    assert clean_doc(None) is None
    assert clean_doc(doc()) is None
    assert clean_doc(doc(para(), para(text("   ")))) is None
    with pytest.raises(RichTextError, match="too long"):
        clean_doc(doc(*(para(text("x")) for _ in range(MAX_NODES))))


def test_empty_paragraphs_at_the_start_and_end_are_trimmed() -> None:
    cleaned = clean_doc(doc({"type": "paragraph"}, para(text("Hi")), {"type": "paragraph"}))
    assert cleaned == doc(para(text("Hi")))
