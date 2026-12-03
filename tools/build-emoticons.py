#!/usr/bin/env python3
"""
Generate the Steam Live Messenger emoticon pack (assets/emoticons/*.svg).

All artwork is drawn here from simple primitives: original work by the
project, released under CC0 1.0. No third-party or Microsoft artwork is
used or traced. Re-run after editing:  python tools/build-emoticons.py
"""
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "assets" / "emoticons"

FACE_DEFS = """<radialGradient id="f" cx=".38" cy=".3" r=".78"><stop offset="0" stop-color="#fffbe2"/><stop offset=".33" stop-color="#ffe55e"/><stop offset=".8" stop-color="#ffbe0a"/><stop offset="1" stop-color="#e39400"/></radialGradient>"""
ANGRY_DEFS = """<radialGradient id="f" cx=".38" cy=".3" r=".78"><stop offset="0" stop-color="#ffe9dc"/><stop offset=".33" stop-color="#ff9b6b"/><stop offset=".8" stop-color="#f0471f"/><stop offset="1" stop-color="#b8230a"/></radialGradient>"""


def face(features: str, defs: str = FACE_DEFS, stroke: str = "#a36400") -> str:
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">'
        f"<defs>{defs}</defs>"
        f'<circle cx="10" cy="10" r="9" fill="url(#f)" stroke="{stroke}" stroke-width=".9"/>'
        '<ellipse cx="8.4" cy="5.1" rx="4.8" ry="2.5" fill="#fff" opacity=".55"/>'
        f"{features}</svg>\n"
    )


EYES = '<ellipse cx="7.1" cy="8.2" rx=".95" ry="1.45" fill="#3b2200"/><ellipse cx="12.9" cy="8.2" rx=".95" ry="1.45" fill="#3b2200"/>'
INK = 'fill="none" stroke="#3b2200" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"'

ICONS = {
    "smile": face(EYES + f'<path d="M6 11.8q4 3.6 8 0" {INK}/>'),
    "sad": face(EYES + f'<path d="M6.3 14.4q3.7-3 7.4 0" {INK}/>'),
    "wink": face(
        '<path d="M5.9 8.4q1.2-1 2.4 0" fill="none" stroke="#3b2200" stroke-width="1.1" stroke-linecap="round"/>'
        '<ellipse cx="12.9" cy="8.2" rx=".95" ry="1.45" fill="#3b2200"/>'
        f'<path d="M6 11.8q4 3.6 8 0" {INK}/>'
    ),
    "grin": face(
        EYES + '<path d="M5.4 11h9.2q-.4 4.6-4.6 4.6T5.4 11z" fill="#7a2a00" stroke="#3b2200" stroke-width=".8" stroke-linejoin="round"/>'
        '<path d="M6.2 11.2h7.6v1.1H6.2z" fill="#fff"/>'
    ),
    "tongue": face(
        EYES + f'<path d="M6 11.6q4 2.4 8 0" {INK}/>'
        '<path d="M9.2 12.5h3.2v1.6a1.6 1.6 0 0 1-3.2 0z" fill="#f05a78" stroke="#8a1a33" stroke-width=".6"/>'
    ),
    "surprised": face(
        '<ellipse cx="7.1" cy="7.8" rx="1.1" ry="1.6" fill="#3b2200"/><ellipse cx="12.9" cy="7.8" rx="1.1" ry="1.6" fill="#3b2200"/>'
        '<ellipse cx="10" cy="13.4" rx="1.9" ry="2.3" fill="#7a2a00" stroke="#3b2200" stroke-width=".8"/>'
    ),
    "angry": face(
        '<path d="M5.4 6.4 8.6 7.8M14.6 6.4 11.4 7.8" stroke="#3b0a00" stroke-width="1.2" stroke-linecap="round"/>'
        '<ellipse cx="7.3" cy="9" rx=".9" ry="1.2" fill="#3b0a00"/><ellipse cx="12.7" cy="9" rx=".9" ry="1.2" fill="#3b0a00"/>'
        '<path d="M6.4 14.4q3.6-2.4 7.2 0" fill="none" stroke="#3b0a00" stroke-width="1.1" stroke-linecap="round"/>',
        defs=ANGRY_DEFS,
        stroke="#8a1600",
    ),
    "cool": face(
        '<path d="M3.6 7.2h12.8v1.1l-.9.2-.4 1.8q-.4 1.4-2 1.4h-1.2q-1.5 0-1.8-1.6L10 8.6l-.1 1.5Q9.6 11.7 8 11.7H6.8q-1.6 0-2-1.4l-.4-1.8-.8-.2z" fill="#1d1d1d"/>'
        '<path d="M5.4 8.3h2.2l-.6 1.4H5.7z" fill="#fff" opacity=".55"/><path d="M11.6 8.3h2.2l-.6 1.4h-1.3z" fill="#fff" opacity=".55"/>'
        f'<path d="M6.4 13q3.6 2.6 7.6-.6" {INK}/>'
    ),
    "blush": face(
        EYES + '<ellipse cx="5.4" cy="11.6" rx="1.7" ry="1" fill="#ff6f8a" opacity=".7"/><ellipse cx="14.6" cy="11.6" rx="1.7" ry="1" fill="#ff6f8a" opacity=".7"/>'
        '<path d="M7.4 13.2q1.3-1 2.6 0t2.6 0" fill="none" stroke="#3b2200" stroke-width="1" stroke-linecap="round"/>'
    ),
    "confused": face(EYES + f'<path d="M6 13.6q1.4-1.6 2.8-.4t2.8.2 2.4-.8" {INK}/>'),
    "neutral": face(EYES + '<path d="M6.4 13h7.2" stroke="#3b2200" stroke-width="1.1" stroke-linecap="round"/>'),
    "crying": face(
        EYES + f'<path d="M6.3 14.4q3.7-3 7.4 0" {INK}/>'
        '<path d="M13.6 10.2q1.3 2 1.3 2.9a1.3 1.3 0 0 1-2.6 0q0-.9 1.3-2.9z" fill="#5fb6ff" stroke="#1f6fbf" stroke-width=".5"/>'
    ),
    "heart": (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><defs>'
        '<radialGradient id="h" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffd2dc"/><stop offset=".4" stop-color="#ff4d6d"/><stop offset="1" stop-color="#b3001e"/></radialGradient></defs>'
        '<path d="M10 17.6 3.2 10.9Q1 8.6 2.1 5.9 3.4 3.3 6.2 3.4 8.4 3.5 10 5.5q1.6-2 3.8-2.1 2.8-.1 4.1 2.5 1.1 2.7-1.1 5z" fill="url(#h)" stroke="#7a0016" stroke-width=".9" stroke-linejoin="round"/>'
        '<ellipse cx="6.4" cy="6.4" rx="2.2" ry="1.3" fill="#fff" opacity=".6" transform="rotate(-30 6.4 6.4)"/></svg>\n'
    ),
    "brokenheart": (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><defs>'
        '<radialGradient id="h" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#e3d6dc"/><stop offset=".4" stop-color="#b3586b"/><stop offset="1" stop-color="#6b1526"/></radialGradient></defs>'
        '<path d="M9.4 17.2 3.2 10.9Q1 8.6 2.1 5.9 3.4 3.3 6.2 3.4 8.2 3.5 9.6 5.1l-1.2 3 2 1.8-1.4 2.6z" fill="url(#h)" stroke="#4a0010" stroke-width=".9" stroke-linejoin="round"/>'
        '<path d="M10.8 17.4l.8-4.4 1.4-2.6-2-1.8 1.2-2.9q1.4-2.2 3.6-2.3 2.8-.1 4.1 2.5 1.1 2.7-1.1 5z" fill="url(#h)" stroke="#4a0010" stroke-width=".9" stroke-linejoin="round" transform="translate(-1.6 0)"/></svg>\n'
    ),
    "thumbsup": (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><defs>' + FACE_DEFS.replace('id="f"', 'id="t"') + '</defs>'
        '<rect x="2" y="9" width="3.6" height="8.4" rx=".8" fill="#4a7fc1" stroke="#1f4a80" stroke-width=".8"/>'
        '<path d="M6.2 9.4 9.4 3.8q.6-1.3 1.7-.8.9.5.6 2L11 8.4h4.6q1.7.1 1.6 1.7l-1 5.8q-.3 1.6-1.9 1.6H6.2z" fill="url(#t)" stroke="#a36400" stroke-width=".9" stroke-linejoin="round"/></svg>\n'
    ),
    "thumbsdown": (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><defs>' + FACE_DEFS.replace('id="f"', 'id="t"') + '</defs>'
        '<g transform="rotate(180 10 10)"><rect x="2" y="9" width="3.6" height="8.4" rx=".8" fill="#4a7fc1" stroke="#1f4a80" stroke-width=".8"/>'
        '<path d="M6.2 9.4 9.4 3.8q.6-1.3 1.7-.8.9.5.6 2L11 8.4h4.6q1.7.1 1.6 1.7l-1 5.8q-.3 1.6-1.9 1.6H6.2z" fill="url(#t)" stroke="#a36400" stroke-width=".9" stroke-linejoin="round"/></g></svg>\n'
    ),
    "star": (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><defs>' + FACE_DEFS.replace('id="f"', 'id="s"') + '</defs>'
        '<path d="m10 1.6 2.5 5.3 5.8.7-4.3 4 1.1 5.7L10 14.5l-5.1 2.8L6 11.6l-4.3-4 5.8-.7z" fill="url(#s)" stroke="#a36400" stroke-width=".9" stroke-linejoin="round"/></svg>\n'
    ),
    "coffee": (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">'
        '<path d="M7 2.5q-1 1.4 0 2.6t0 2.4M10 2.5q-1 1.4 0 2.6t0 2.4" fill="none" stroke="#9aa6b2" stroke-width=".9" stroke-linecap="round"/>'
        '<path d="M3.5 8.5h11v4.5q0 4-4 4h-3q-4 0-4-4z" fill="#f5f7fa" stroke="#4d5a68" stroke-width=".9"/>'
        '<path d="M14.5 9.6h1.2q1.8 0 1.8 1.8t-1.8 1.8h-1.4" fill="none" stroke="#4d5a68" stroke-width=".9"/>'
        '<path d="M4.4 9.4h9.2v1.2H4.4z" fill="#6b3b12"/></svg>\n'
    ),
}


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, svg in ICONS.items():
        (OUT / f"{name}.svg").write_text(svg, encoding="utf-8")
    print(f"wrote {len(ICONS)} emoticons to {OUT}")


if __name__ == "__main__":
    main()
