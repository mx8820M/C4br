/**
 * G1 prefill: put approved text into one box, then read it back.
 *
 * It NEVER clicks, presses Enter, or submits. The user clicks the site's own Post button.
 */
import { countWords, currentText, type Limit } from './limits';
import { fieldKind, isUsable } from './fields';

export type ReadBack = 'exact' | 'normalized' | 'mismatch';

export type FillResult =
  | { ok: true; chars: number; readBack: ReadBack }
  | { ok: false; reason: 'field_gone' | 'not_editable' | 'too_long' | 'readback_mismatch'; detail?: string };

/** NFC, non-breaking spaces as spaces, LF line ends, no trailing whitespace per line or at the end. */
export function normalize(s: string): string {
  return s
    .normalize('NFC')
    .replace(/ /g, ' ')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.replace(/[ \t]+$/, ''))
    .join('\n')
    .replace(/\n+$/, '');
}

export async function sha256(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Set a value the way frameworks (React, Vue…) notice: through the native setter, then events. */
function setNativeValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (setter) setter.call(el, value);
  else el.value = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

/** Rich-text editors: select everything inside, then insert as if typed (one undo step). */
function setEditable(el: HTMLElement, value: string) {
  el.focus();
  const doc = el.ownerDocument;
  const sel = doc.getSelection();
  if (sel) {
    const range = doc.createRange();
    range.selectNodeContents(el);
    sel.removeAllRanges();
    sel.addRange(range);
  }
  let inserted = false;
  try {
    inserted = typeof doc.execCommand === 'function' && doc.execCommand('insertText', false, value);
  } catch {
    inserted = false;
  }
  if (!inserted || normalize(currentText(el)) !== normalize(value)) {
    el.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType: 'insertText', data: value }));
    // Lines as text separated by <br>, the way editors represent a soft line break.
    el.replaceChildren();
    value.split('\n').forEach((line, i) => {
      if (i > 0) el.appendChild(doc.createElement('br'));
      if (line) el.appendChild(doc.createTextNode(line));
    });
    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: value }));
  }
}

export async function fillField(el: Element | undefined, text: string, limit: Limit): Promise<FillResult> {
  if (!el || !el.isConnected) return { ok: false, reason: 'field_gone' };
  const kind = fieldKind(el);
  if (!kind || !isUsable(el)) return { ok: false, reason: 'not_editable' };
  if (limit.maxChars !== null && text.length > limit.maxChars) return { ok: false, reason: 'too_long', detail: `${text.length}/${limit.maxChars}` };
  if (limit.maxWords !== null && countWords(text) > limit.maxWords) return { ok: false, reason: 'too_long', detail: `${countWords(text)}/${limit.maxWords} words` };

  if (kind === 'contenteditable') setEditable(el as HTMLElement, text);
  else setNativeValue(el as HTMLInputElement | HTMLTextAreaElement, text);

  (el as HTMLElement).scrollIntoView?.({ block: 'center' });
  (el as HTMLElement).focus?.();

  const back = currentText(el);
  if ((await sha256(back)) === (await sha256(text))) return { ok: true, chars: text.length, readBack: 'exact' };
  if ((await sha256(normalize(back))) === (await sha256(normalize(text)))) return { ok: true, chars: text.length, readBack: 'normalized' };
  return { ok: false, reason: 'readback_mismatch' };
}
