/**
 * Copy and download helpers (Member 3).
 * Both run only in the browser.
 */

/** Copy text to the clipboard. Returns true when it worked. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the older method below
  }

  // Fallback for pages where the Clipboard API is blocked (for example plain http).
  try {
    const box = document.createElement("textarea");
    box.value = text;
    box.setAttribute("readonly", "");
    box.style.position = "fixed";
    box.style.opacity = "0";
    document.body.appendChild(box);
    box.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(box);
    return ok;
  } catch {
    return false;
  }
}

/** Download text or bytes as a file. The link is added to the page first so Firefox works too. */
export function downloadFile(
  filename: string,
  text: string | Uint8Array<ArrayBuffer>,
  mime = "text/markdown;charset=utf-8",
): void {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
