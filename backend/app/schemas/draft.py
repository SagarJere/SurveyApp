"""The builder's draft document (surveys.draft). See docs/03-data-model.md, "Draft JSON shape".

Every save is checked here for structure: types, limits, unique keys, and questions grouped by
section in section order. A draft may still be incomplete or have broken conditions; those are
publish problems, reported by services.survey_logic.validate_draft.
"""

import re
from datetime import date
from typing import Annotated, Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.services.money import MAX_AMOUNT, Currency
from app.services.numbers import MAX_NUMBER, MAX_UNIT_LENGTH
from app.services.rich_text import RichTextError, clean_doc, plain_text

ACCENT_COLOURS = ("#0E7A6A", "#2457A6", "#6447C2", "#B42F5B", "#9A5B00", "#3A7D2C")
BACKGROUND_COLOURS = ("#E8EEF3", "#F2ECE3", "#E4EFEA", "#ECE7F6", "#1E2833", "#13302C")
DEFAULT_ACCENT = ACCENT_COLOURS[0]

MAX_SECTIONS = 50
MAX_QUESTIONS = 300
MAX_OPTIONS = 100

_ASSET_ID = re.compile(r"^[A-Za-z0-9_-]{1,64}$")

Text = Annotated[str, Field(max_length=2000)]
ShortText = Annotated[str, Field(max_length=300)]


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=False)


class Condition(_Model):
    """Show the item only when an earlier answer matches. `val` is an option key or a number."""

    src: UUID
    op: Literal["is", "not", "gte", "lte", "gt", "lt"]
    val: UUID | float | None

    @field_validator("val", mode="before")
    @classmethod
    def _reject_booleans(cls, value: Any) -> Any:
        if isinstance(value, bool):
            msg = "Condition value must be an option or a number"
            raise ValueError(msg)
        return value


class Option(_Model):
    key: UUID
    label: ShortText


class MoneyConfig(_Model):
    currency: Currency = "INR"
    min: Annotated[float, Field(ge=0, le=float(MAX_AMOUNT))] | None = None
    max: Annotated[float, Field(ge=0, le=float(MAX_AMOUNT))] | None = None
    decimals: bool = False


class NumberConfig(_Model):
    # Prefixed keys, so a question switched between Money and Number keeps both settings.
    number_min: Annotated[float, Field(ge=-float(MAX_NUMBER), le=float(MAX_NUMBER))] | None = None
    number_max: Annotated[float, Field(ge=-float(MAX_NUMBER), le=float(MAX_NUMBER))] | None = None
    number_decimals: bool = False
    number_unit: Annotated[str, Field(max_length=MAX_UNIT_LENGTH)] = ""


TYPE_CONFIGS: dict[str, type[_Model]] = {"money": MoneyConfig, "number": NumberConfig}

QuestionType = Literal["single", "multi", "dropdown", "rating", "short", "long", "money", "number"]


class QuizKey(_Model):
    """Trainings: a question's correct answer and points (docs/09-trainings.md).

    Choice questions use `correct_options`; Number uses `correct_min`..`correct_max` (an exact
    value is min = max). A key may be incomplete while HR edits; publish checks it.
    """

    points: Annotated[int, Field(ge=1, le=100)] = 1
    correct_options: Annotated[list[UUID], Field(max_length=MAX_OPTIONS)] = Field(
        default_factory=list
    )
    correct_min: Annotated[float, Field(ge=-float(MAX_NUMBER), le=float(MAX_NUMBER))] | None = None
    correct_max: Annotated[float, Field(ge=-float(MAX_NUMBER), le=float(MAX_NUMBER))] | None = None
    # The person can't go past this question until they answer it correctly (they can try
    # again as often as needed); their final, correct answer is what's scored.
    must_be_correct: bool = False


class Question(_Model):
    key: UUID
    section_key: UUID
    type: QuestionType
    text: Annotated[str, Field(max_length=1000)] = ""
    help: Annotated[str, Field(max_length=500)] = ""
    required: bool = False
    # Options are kept when the type changes away from a choice type, so changing back
    # restores them. Only choice types use them.
    options: Annotated[list[Option], Field(max_length=MAX_OPTIONS)] = Field(default_factory=list)
    config: dict[str, Any] = Field(default_factory=dict)
    condition: Condition | None = None
    quiz: QuizKey | None = None  # trainings only

    @model_validator(mode="after")
    def _check_config(self) -> "Question":
        model = TYPE_CONFIGS.get(self.type)
        if model is not None:
            # Check this type's settings; keep other types' settings so changing back restores
            # them (they're checked again if the question changes back).
            own = {k: v for k, v in self.config.items() if k in model.model_fields}
            self.config = {**self.config, **model.model_validate(own).model_dump()}
        if len(repr(self.config)) > 1000:  # noqa: PLR2004 - settings stay small
            msg = "Question settings are too large"
            raise ValueError(msg)
        return self


MAX_VIDEO_URL_LENGTH = 2000
_VIDEO_URL = re.compile(r"^https?://[^\s]+$", re.IGNORECASE)


class SectionVideo(_Model):
    """Trainings: the video at the top of a section (docs/09-trainings.md)."""

    source: Literal["upload", "link"]
    asset_id: UUID | None = None  # source = "upload": a video_assets row of this survey
    url: Annotated[str, Field(max_length=MAX_VIDEO_URL_LENGTH)] | None = None  # source = "link"
    allow_seek: bool = False
    allow_speed: bool = False
    # Pause when the person clicks elsewhere, leaves the tab or app, or scrolls the video out
    # of view. New videos turn it on in the builder; older ones keep playing as before.
    pause_when_away: bool = False

    @model_validator(mode="after")
    def _check_source(self) -> "SectionVideo":
        if self.source == "upload":
            self.url = None
        else:
            self.asset_id = None
            # A link may be empty while HR is still typing; publish checks it's filled in.
            if self.url is not None:
                self.url = self.url.strip() or None
            if self.url is not None and not _VIDEO_URL.match(self.url):
                msg = "A video link must start with http:// or https://"
                raise ValueError(msg)
        return self


MAX_INSTRUCTIONS_LENGTH = 5000
InstructionsText = Annotated[str, Field(max_length=MAX_INSTRUCTIONS_LENGTH)]


class _RichText(_Model):
    """Instructions written in the rich-text editor: `doc` is the editor's document (cleaned
    by services.rich_text), `text` its plain words. Older instructions have text only, in
    the light "- bullet / **bold**" format."""

    text: InstructionsText = ""
    doc: dict[str, Any] | None = None

    @model_validator(mode="after")
    def _clean_doc(self) -> "_RichText":
        if self.doc is None:
            return self
        try:
            self.doc = clean_doc(self.doc)
        except RichTextError as error:
            raise ValueError(str(error)) from error
        self.text = plain_text(self.doc)
        if len(self.text) > MAX_INSTRUCTIONS_LENGTH:
            msg = f"Instructions can be up to {MAX_INSTRUCTIONS_LENGTH:,} characters"
            raise ValueError(msg)
        return self


class SectionInstructions(_RichText):
    """Instructions shown in a section: before its video, or before its questions (once the
    video has ended). Sections without a video show them at the top."""

    placement: Literal["before_video", "before_questions"] = "before_video"


class Section(_Model):
    key: UUID
    title: ShortText = ""
    description: Text = ""
    condition: Condition | None = None
    video: SectionVideo | None = None
    instructions: SectionInstructions | None = None


class QuizSettings(_Model):
    """Trainings: pass mark, what people see after submitting, and retakes."""

    pass_mark: Annotated[int, Field(ge=1, le=100)] | None = 80
    show_pass_mark: bool = True
    show_score: bool = True
    show_answers: Literal["after_pass_or_last", "always", "never"] = "after_pass_or_last"
    retakes: Literal["none", "limit", "until_pass", "until_perfect"] = "limit"
    max_attempts: Annotated[int, Field(ge=2, le=10)] = 3


StartDetail = Literal["questions", "time", "videos", "pass_mark", "attempts", "due_date"]
START_DETAILS: tuple[StartDetail, ...] = (
    "questions",
    "time",
    "videos",
    "pass_mark",
    "attempts",
    "due_date",
)


class StartPage(_RichText):
    """A page shown before the first question: instructions, details worked out from the
    survey (only those listed, and only when they apply), and an optional acknowledgement."""

    enabled: bool = False
    details: Annotated[list[StartDetail], Field(max_length=6)] = Field(
        default_factory=lambda: list(START_DETAILS)
    )
    require_ack: bool = False
    ack_label: Annotated[str, Field(max_length=200)] = "I have read and understood the instructions"


class Settings(_Model):
    layout: Literal["all", "section", "step"] = "step"
    show_navigator: bool = True
    auto_next: bool = False
    one_response: bool = True
    allow_edit: bool = False
    anonymous: bool = False
    opens_at: date | None = None
    closes_at: date | None = None
    due_date: date | None = None  # trainings only
    start_page: StartPage | None = None
    quiz: QuizSettings | None = None  # trainings only


class Theme(_Model):
    cover: Annotated[str, Field(pattern=_ASSET_ID.pattern)] | None = None
    background_style: Literal["none", "color", "image"] = "none"
    background: Annotated[str, Field(pattern=_ASSET_ID.pattern)] | None = None
    background_color: str = BACKGROUND_COLOURS[0]
    blur: bool = True
    overlay: Annotated[int, Field(ge=0, le=60, multiple_of=5)] = 25
    accent: str = DEFAULT_ACCENT

    @field_validator("accent")
    @classmethod
    def _accent_from_palette(cls, value: str) -> str:
        upper = value.upper()
        if upper not in ACCENT_COLOURS:
            msg = "Accent colour must be one of the brand colours"
            raise ValueError(msg)
        return upper

    @field_validator("background_color")
    @classmethod
    def _background_from_palette(cls, value: str) -> str:
        upper = value.upper()
        if upper not in BACKGROUND_COLOURS:
            msg = "Background colour must be one of the palette colours"
            raise ValueError(msg)
        return upper


class Draft(_Model):
    title: ShortText = ""
    description: Text = ""
    settings: Settings = Field(default_factory=Settings)
    theme: Theme = Field(default_factory=Theme)
    sections: Annotated[list[Section], Field(min_length=1, max_length=MAX_SECTIONS)]
    questions: Annotated[list[Question], Field(max_length=MAX_QUESTIONS)] = Field(
        default_factory=list
    )

    @model_validator(mode="after")
    def _check_structure(self) -> "Draft":
        keys: list[UUID] = [s.key for s in self.sections]
        for question in self.questions:
            keys.append(question.key)
            keys.extend(o.key for o in question.options)
        if len(set(keys)) != len(keys):
            msg = "Every section, question and option needs its own key"
            raise ValueError(msg)

        order = {section.key: position for position, section in enumerate(self.sections)}
        last = -1
        for question in self.questions:
            position = order.get(question.section_key)
            if position is None:
                msg = f"Question {question.key} belongs to a section that doesn't exist"
                raise ValueError(msg)
            if position < last:
                msg = "Questions must be grouped by section, in section order"
                raise ValueError(msg)
            last = position
        return self

    def as_logic_dict(self) -> Any:
        """The JSON shape used by services.survey_logic and stored in surveys.draft."""
        return self.model_dump(mode="json")
