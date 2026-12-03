import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import {
  BoldIcon,
  Heading3Icon,
  ItalicIcon,
  LinkIcon,
  ListIcon,
  ListOrderedIcon,
  UnderlineIcon,
  type LucideIcon,
} from 'lucide-react'
import { useId, useState, type KeyboardEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { textToDoc, type RichDoc } from '@/lib/rich-doc'
import { cn } from '@/lib/utils'

import { MAX_INSTRUCTIONS } from './constants'

const SAFE_HREF = /^https?:\/\/\S+$/i

export interface RichValue {
  text: string
  doc?: RichDoc | null
}

/** What the editor allows; the server keeps only this (backend/app/services/rich_text.py). */
const EXTENSIONS = [
  StarterKit.configure({
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    strike: false,
    heading: { levels: [3] },
    link: {
      openOnClick: false,
      autolink: true,
      defaultProtocol: 'https',
      isAllowedUri: (url) => SAFE_HREF.test(url),
    },
  }),
]

/** The toolbar's state, read from the editor as the selection moves. */
function useMarks(editor: Editor) {
  return useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      heading: e.isActive('heading'),
      bulletList: e.isActive('bulletList'),
      orderedList: e.isActive('orderedList'),
      link: e.isActive('link'),
      href: (e.getAttributes('link').href as string | undefined) ?? '',
      length: e.getText().length,
      empty: e.isEmpty,
    }),
  })
}

function ToolButton({
  icon: Icon,
  label,
  shortcut,
  active,
  onClick,
}: {
  icon: LucideIcon
  label: string
  shortcut?: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={shortcut ? `${label} (${shortcut})` : label}
      className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground aria-pressed:bg-primary-soft aria-pressed:text-primary-soft-foreground"
      // Keep the editor's selection when the button is pressed.
      onMouseDown={(event) => {
        event.preventDefault()
      }}
      onClick={onClick}
    >
      <Icon className="size-4" aria-hidden="true" />
    </button>
  )
}

/**
 * A rich-text box for instructions: bold, italic, underline, one heading size, bullet and
 * numbered lists, and http(s) links. Saves the editor's JSON document plus its plain text.
 */
export function RichTextEditor({
  label,
  value,
  onChange,
  placeholder,
  hint,
  hideLabel = false,
}: {
  label: string
  value: RichValue
  onChange: (value: { text: string; doc: RichDoc }) => void
  placeholder?: string
  hint?: string
  /** The label is for screen readers only (a visible heading names it already). */
  hideLabel?: boolean
}) {
  const id = useId()
  const editor = useEditor({
    extensions: EXTENSIONS,
    // Older instructions ("- bullets", "**bold**") open as formatted text.
    content: value.doc ?? textToDoc(value.text),
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-labelledby': `${id}-label`,
        ...(hint ? { 'aria-describedby': `${id}-hint` } : {}),
        class:
          'min-h-32 px-3 py-2.5 text-sm outline-none [&_h3]:font-heading [&_h3]:text-base [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_a]:font-semibold [&_a]:text-primary [&_a]:underline',
      },
    },
    onUpdate: ({ editor: e }) => {
      onChange({ doc: e.getJSON() as RichDoc, text: e.getText({ blockSeparator: '\n' }) })
    },
  })
  const marks = useMarks(editor)
  const [linking, setLinking] = useState<string | null>(null)
  const linkInvalid = linking !== null && linking.trim() !== '' && !SAFE_HREF.test(linking.trim())

  const applyLink = () => {
    const href = (linking ?? '').trim()
    if (!href) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run()
    } else if (SAFE_HREF.test(href)) {
      const chain = editor.chain().focus().extendMarkRange('link')
      if (editor.state.selection.empty && !editor.isActive('link')) {
        chain
          .insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] })
          .run()
      } else {
        chain.setLink({ href }).run()
      }
    } else {
      return
    }
    setLinking(null)
  }

  const onLinkKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      applyLink()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      setLinking(null)
      editor.commands.focus()
    }
  }

  const over = marks.length > MAX_INSTRUCTIONS

  return (
    <div className="flex flex-col gap-1.5">
      <span id={`${id}-label`} className={hideLabel ? 'sr-only' : 'text-sm font-semibold'}>
        {label}
      </span>
      <div className="rounded-[10px] border bg-card focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/20">
        <div
          role="toolbar"
          aria-label={`${label}: formatting`}
          className="flex flex-wrap items-center gap-0.5 border-b px-1.5 py-1"
        >
          <ToolButton
            icon={BoldIcon}
            label="Bold"
            shortcut="Ctrl+B"
            active={marks.bold}
            onClick={() => editor.chain().focus().toggleBold().run()}
          />
          <ToolButton
            icon={ItalicIcon}
            label="Italic"
            shortcut="Ctrl+I"
            active={marks.italic}
            onClick={() => editor.chain().focus().toggleItalic().run()}
          />
          <ToolButton
            icon={UnderlineIcon}
            label="Underline"
            shortcut="Ctrl+U"
            active={marks.underline}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
          />
          <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
          <ToolButton
            icon={Heading3Icon}
            label="Heading"
            active={marks.heading}
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          />
          <ToolButton
            icon={ListIcon}
            label="Bullet list"
            active={marks.bulletList}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
          />
          <ToolButton
            icon={ListOrderedIcon}
            label="Numbered list"
            active={marks.orderedList}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
          />
          <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
          <ToolButton
            icon={LinkIcon}
            label="Link"
            active={marks.link || linking !== null}
            onClick={() => {
              setLinking(linking === null ? marks.href : null)
            }}
          />
        </div>
        {linking !== null ? (
          <div className="flex flex-wrap items-start gap-2 border-b bg-muted/40 px-2.5 py-2">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <label htmlFor={`${id}-link`} className="sr-only">
                Link address
              </label>
              <Input
                id={`${id}-link`}
                className="h-9"
                placeholder="https://intranet.example/policy"
                value={linking}
                aria-invalid={linkInvalid || undefined}
                aria-describedby={linkInvalid ? `${id}-link-error` : undefined}
                // Opened from the toolbar on purpose, so typing can start at once.
                // eslint-disable-next-line jsx-a11y/no-autofocus
                autoFocus
                onChange={(event) => {
                  setLinking(event.target.value)
                }}
                onKeyDown={onLinkKey}
              />
              {linkInvalid ? (
                <span id={`${id}-link-error`} className="text-xs font-semibold text-warn">
                  Links must start with http:// or https://
                </span>
              ) : null}
            </div>
            <Button type="button" size="sm" disabled={linkInvalid} onClick={applyLink}>
              {linking.trim() ? 'Apply' : 'Remove link'}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setLinking(null)
                editor.commands.focus()
              }}
            >
              Cancel
            </Button>
          </div>
        ) : null}
        <div className="relative">
          {marks.empty && placeholder ? (
            <p
              aria-hidden="true"
              className="pointer-events-none absolute top-2.5 left-3 m-0 my-1.5 text-sm text-muted-foreground"
            >
              {placeholder}
            </p>
          ) : null}
          <EditorContent editor={editor} />
        </div>
      </div>
      <div className="flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
        {hint ? <span id={`${id}-hint`}>{hint}</span> : <span />}
        <span className={cn('tabular-nums', over && 'font-semibold text-warn')}>
          {marks.length.toLocaleString()} / {MAX_INSTRUCTIONS.toLocaleString()}
        </span>
      </div>
    </div>
  )
}
