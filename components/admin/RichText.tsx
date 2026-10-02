"use client";

import { useEffect, useRef, useState } from "react";

// Lightweight WYSIWYG for product descriptions. Outputs HTML (Shopify
// descriptionHtml). Controlled via `onChange`, or drops a hidden <input name>
// so it also works inside plain FormData submits.
export default function RichText({
  value,
  onChange,
  name,
  placeholder,
  hidePreview,
}: {
  value?: string;
  onChange?: (html: string) => void;
  name?: string;
  placeholder?: string;
  hidePreview?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const hidden = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);

  // Sync external value changes (e.g. AI fills the draft) into the editor —
  // but never while the user is actively typing in it (would jump the cursor).
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (document.activeElement === el) return;
    if (value != null && el.innerHTML !== value) el.innerHTML = value;
    if (hidden.current) hidden.current.value = value ?? "";
  }, [value]);

  const sync = () => {
    const html = ref.current?.innerHTML ?? "";
    onChange?.(html);
    if (hidden.current) hidden.current.value = html;
  };

  const cmd = (command: string, arg?: string) => {
    ref.current?.focus();
    document.execCommand(command, false, arg);
    sync();
  };

  const link = () => {
    const url = window.prompt("Link URL (https://…)");
    if (url) cmd("createLink", url);
  };

  const Btn = ({ on, label, title }: { on: () => void; label: string; title: string }) => (
    <button type="button" title={title} onMouseDown={(e) => e.preventDefault()} onClick={on}>{label}</button>
  );

  return (
    <div className="rte">
      <div className="rte-tools">
        <Btn on={() => cmd("bold")} label="B" title="Bold" />
        <Btn on={() => cmd("italic")} label="I" title="Italic" />
        <Btn on={() => cmd("underline")} label="U" title="Underline" />
        <span className="rte-sep" />
        <Btn on={() => cmd("formatBlock", "H2")} label="H2" title="Heading" />
        <Btn on={() => cmd("formatBlock", "H3")} label="H3" title="Subheading" />
        <Btn on={() => cmd("formatBlock", "P")} label="¶" title="Paragraph" />
        <span className="rte-sep" />
        <Btn on={() => cmd("insertUnorderedList")} label="• List" title="Bulleted list" />
        <Btn on={() => cmd("insertOrderedList")} label="1. List" title="Numbered list" />
        <span className="rte-sep" />
        <Btn on={link} label="Link" title="Insert link" />
        <Btn on={() => cmd("unlink")} label="Unlink" title="Remove link" />
        <Btn on={() => cmd("removeFormat")} label="Clear" title="Clear formatting" />
        {hidePreview ? null : (
          <button type="button" className="rte-preview-btn" title="Expand preview"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setPreview(ref.current?.innerHTML || "<p style='color:#b3aac0'>Nothing to preview yet.</p>")}>
            ⤢ Preview
          </button>
        )}
      </div>
      <div
        ref={ref}
        className="rte-area"
        contentEditable
        suppressContentEditableWarning
        onInput={sync}
        onBlur={sync}
        data-placeholder={placeholder || "Write a description…"}
      />
      {name ? <input ref={hidden} type="hidden" name={name} /> : null}

      {preview !== null ? (
        <div className="rte-modal" role="dialog" aria-modal="true" onClick={() => setPreview(null)}>
          <div className="rte-modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="rte-modal-head">
              <span>Description preview</span>
              <button type="button" onClick={() => setPreview(null)} aria-label="Close">✕</button>
            </div>
            <div className="rte-modal-body pdx-desc" dangerouslySetInnerHTML={{ __html: preview }} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
