#!/usr/bin/env python3
"""Build the game's few MAIN bundle files from the original per-file sources.

Lossless build: every source file is copied byte-for-byte into its bundle, in
the exact order its <script>/<link> tags appeared in the page, separated only
by a section comment, a newline and a ';' (JS) so adjacent files can never
merge into one expression. Nothing is minified, re-encoded or dropped, so the
bundled game behaves exactly like the multi-file original (same globals, same
execution order, same points/quality).

Usage (from the repository root, before the original sources were deleted in
the compression PR this script shipped with):
    python3 tools/build-bundles.py            # build bundles + rewrite pages

After hand-editing a section inside a committed bundle, refresh its
content-hash filename, the pages that reference it, and sw.js/vercel.json:
    python3 tools/build-bundles.py --repack

Bundle map (each bundle is served with a 1-year immutable Cache-Control
header and cached on-device by sw.js, so repeat visits transfer ~nothing):
    main.<hash>.js        index.html  - all classic scripts, in tag order
    main-late.<hash>.js   index.html  - the two originally-defer scripts
    main.<hash>.css       index.html  - all stylesheets, in link order
    games.<hash>.js       originalgames/*.html - shared defer scripts
    games.<hash>.css      originalgames/*.html - game.css+casino-sheen+fonts
    combo.<hash>.js/css   combo-lab.html
    cabinet.<hash>.js/css cabinet pages (prism-lock.html etc.)
    recovery.<hash>.js    manual-recovery.html - middle scripts only; the
                          first (data-manual-model pin) and last
                          (manual-recovery-host pin) script tags stay
                          separate because the host reads its own tag's
                          data-sha256 via document.currentScript.
    view-options-r172.js is likewise kept separate in originalgames pages:
    it is the one non-defer script there and must run during parsing,
    before the deferred bundle executes.
"""
import base64
import hashlib
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent

SCRIPT_TAG_RE = re.compile(r'<script\b[^>]*\bsrc="([^"]+)"[^>]*>(?:\s*</script>)?')
LINK_TAG_RE = re.compile(r'<link\b[^>]*\bhref="([^"]+)"[^>]*>')
INTEGRITY_RE = re.compile(r'integrity="[^"]*"')


def sha384_sri(data: bytes) -> str:
    return 'sha384-' + base64.b64encode(hashlib.sha384(data).digest()).decode()


def content_hash(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()[:12]


def resolve(page_dir: str, url: str) -> pathlib.Path:
    """Resolve a tag URL (relative to its page) to a repo path."""
    url = url.split('?')[0].split('#')[0]
    parts = []
    for seg in ((page_dir + '/' + url) if page_dir else url).split('/'):
        if seg in ('', '.'):
            continue
        if seg == '..':
            if parts:
                parts.pop()
        else:
            parts.append(seg)
    return ROOT.joinpath(*parts)


def page_dir(page: str) -> str:
    parent = pathlib.PurePosixPath(page).parent.as_posix()
    return '' if parent == '.' else parent


def collect_tags(html: str, pattern):
    return list(pattern.finditer(html))


def make_js_bundle(sources):
    out = [
        '/* Poker Table - main bundle. Verbatim concatenation of the original\n'
        '   classic scripts in their original <script> tag order (see\n'
        '   tools/build-bundles.py). Generated file: edit the marked section\n'
        '   for a source file, then run build-bundles.py --repack. */\n'
    ]
    for src in sources:
        text = src.read_text(encoding='utf-8')
        out.append(f'\n/* ==== {src.relative_to(ROOT).as_posix()} ==== */\n')
        out.append(text if text.endswith('\n') else text + '\n')
        out.append(';\n')
    return ''.join(out).encode('utf-8')


def make_css_bundle(sources):
    out = [
        '/* Poker Table - main stylesheet bundle. Verbatim concatenation of the\n'
        '   original stylesheets in their original <link> order (see\n'
        '   tools/build-bundles.py). */\n'
    ]
    for src in sources:
        text = src.read_text(encoding='utf-8')
        out.append(f'\n/* ==== {src.relative_to(ROOT).as_posix()} ==== */\n')
        out.append(text if text.endswith('\n') else text + '\n')
    return ''.join(out).encode('utf-8')


class Bundle:
    def __init__(self, family, ext, pages, kind, skip_urls=(), keep_first=0, keep_last=0):
        self.family = family          # e.g. 'main'
        self.ext = ext                # 'js' | 'css'
        self.pages = pages            # html files (repo-relative)
        self.kind = kind              # 'js' | 'css'
        self.skip_urls = skip_urls    # url substrings excluded (games view-options)
        self.keep_first = keep_first  # manual-recovery model pin tag
        self.keep_last = keep_last    # manual-recovery host pin tag
        self.filename = None
        self.sources = []

    def tag_urls(self, html):
        pattern = SCRIPT_TAG_RE if self.kind == 'js' else LINK_TAG_RE
        urls = []
        for m in pattern.finditer(html):
            url = m.group(1)
            if url.startswith(('http', 'data:')):
                continue
            if self.kind == 'css' and 'stylesheet' not in m.group(0):
                continue
            if self.family == 'main' and ' defer' in m.group(0):
                continue  # defer scripts go into main-late.js (timing preserved)
            if self.family == 'main-late' and ' defer' not in m.group(0):
                continue
            if any(s in url for s in self.skip_urls):
                continue
            urls.append(url)
        return urls

    def plan(self):
        """Collect sources from the first page; verify every page matches."""
        first = self.pages[0]
        html = (ROOT / first).read_text(encoding='utf-8')
        urls = self.tag_urls(html)
        if self.keep_first:
            urls = urls[self.keep_first:]
        if self.keep_last:
            urls = urls[:-self.keep_last]
        d = page_dir(first)
        self.sources = [resolve(d, u) for u in urls]
        for s in self.sources:
            assert s.is_file(), f'missing source {s}'
        for page in self.pages[1:]:
            other = self.tag_urls((ROOT / page).read_text(encoding='utf-8'))
            if self.keep_first:
                other = other[self.keep_first:]
            if self.keep_last:
                other = other[:-self.keep_last]
            assert other == urls, f'{page} tag list differs from {first}'
        return urls

    def build(self):
        data = make_js_bundle(self.sources) if self.kind == 'js' else make_css_bundle(self.sources)
        self.filename = f'{self.family}.{content_hash(data)}.{self.ext}'
        (ROOT / self.filename).write_bytes(data)
        self.data = data
        return self.filename

    def bundle_tag(self, page):
        d = page_dir(page)
        prefix = '../' * len(pathlib.PurePosixPath(d).parts) if d else ''
        # root bundles are referenced from originalgames/ as ../<file>
        href = f'{prefix}{self.filename}'
        sri = sha384_sri(self.data)
        if self.kind == 'css':
            boot_id = ' id="table-boot-style"' if self.family == 'main' else ''
            return f'<link rel="stylesheet" href="{href}"{boot_id} integrity="{sri}" crossorigin="anonymous">'
        defer = ''
        if self.family in ('games', 'combo', 'cabinet') or self.family == 'main-late':
            defer = ' defer'
        boot_id = ' id="table-boot-entry"' if self.family == 'main' else ''
        return f'<script{defer} src="{href}" integrity="{sri}" crossorigin="anonymous"{boot_id}></script>'

    def rewrite_page(self, page):
        path = ROOT / page
        html = path.read_text(encoding='utf-8')
        pattern = SCRIPT_TAG_RE if self.kind == 'js' else LINK_TAG_RE
        matches = []
        for m in pattern.finditer(html):
            url = m.group(1)
            if url.startswith(('http', 'data:')):
                continue
            if self.kind == 'css' and 'stylesheet' not in m.group(0):
                continue
            if self.family == 'main' and ' defer' in m.group(0):
                continue
            if self.family == 'main-late' and ' defer' not in m.group(0):
                continue
            if any(s in url for s in self.skip_urls):
                continue
            matches.append(m)
        if self.keep_first:
            matches = matches[self.keep_first:]
        if self.keep_last:
            matches = matches[:-self.keep_last]
        assert matches, f'no tags to bundle in {page}'
        # Replace first match with the bundle tag, delete the rest (backwards
        # so offsets stay valid).
        for i, m in enumerate(reversed(matches)):
            start, end = m.span()
            replacement = self.bundle_tag(page) if i == len(matches) - 1 else ''
            html = html[:start] + replacement + html[end:]
        path.write_text(html, encoding='utf-8')


def spec_pages():
    og_pages = sorted(p.relative_to(ROOT).as_posix()
                        for p in (ROOT / 'originalgames').glob('*.html'))
    cabinet_pages = ['cloud-banner.html', 'emerald-horde.html', 'number-foundry.html',
                     'palabra-patrol.html', 'prism-lock.html']
    return [
        Bundle('main', 'css', ['index.html'], 'css'),
        Bundle('main', 'js', ['index.html'], 'js'),
        Bundle('games', 'css', og_pages, 'css'),
        Bundle('games', 'js', og_pages, 'js', skip_urls=('view-options-r172.js',)),
        Bundle('combo', 'css', ['combo-lab.html'], 'css'),
        Bundle('combo', 'js', ['combo-lab.html'], 'js'),
        Bundle('cabinet', 'css', cabinet_pages, 'css'),
        Bundle('cabinet', 'js', cabinet_pages, 'js'),
        Bundle('recovery', 'js', ['manual-recovery.html'], 'js', keep_first=1, keep_last=1),
    ]


def split_defer_main(main_js: Bundle, late_js: Bundle):
    """index.html: last two scripts are defer; bundle them separately so
    their execution timing (after parsing) is preserved exactly."""
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    tags = [m for m in SCRIPT_TAG_RE.finditer(html) if not m.group(1).startswith(('http', 'data:'))]
    defer = [m for m in tags if ' defer' in m.group(0)]
    assert len(defer) == 2, f'expected 2 defer scripts in index.html, found {len(defer)}'
    late_js.sources = [resolve('', m.group(1)) for m in defer]
    main_js.sources = [s for s in main_js.sources if s not in late_js.sources]


def patch_index_boot(main_css: Bundle, main_js: Bundle):
    path = ROOT / 'index.html'
    html = path.read_text(encoding='utf-8')
    new_files = (
        "const files={\n"
        f"  'table-boot-style':['LINK','href','{main_css.filename}'],\n"
        f"  'table-boot-entry':['SCRIPT','src','{main_js.filename}']\n"
        ' };'
    )
    html2, n = re.subn(r'const files=\{.*?\n \};', new_files, html, count=1, flags=re.S)
    assert n == 1 and 'table-boot-engine' not in html2.split('const resources')[0], 'boot files patch failed'
    html2, n = re.subn(r'const required=\{.*?\n \};', 'const required={\n };', html2, count=1, flags=re.S)
    assert n == 1, 'boot required patch failed'
    # User-visible load-failure copy names the old entry file; use the bundle name.
    for locale_old, locale_new in [
        ('Could not load table-app-r172.js.', f'Could not load {main_js.filename}.'),
        ('No se pudo cargar table-app-r172.js.', f'No se pudo cargar {main_js.filename}.'),
        ('Impossible de charger table-app-r172.js.', f'Impossible de charger {main_js.filename}.'),
    ]:
        assert locale_old in html2, locale_old
        html2 = html2.replace(locale_old, locale_new)
    path.write_text(html2, encoding='utf-8')


def build():
    bundles = spec_pages()
    by_key = {(b.family, b.ext): b for b in bundles}
    for b in bundles:
        b.plan()
    split_defer_main(by_key[('main', 'js')], _add_late(bundles, by_key))
    # Merge the late (defer) bundle into main so the shipped game is a
    # single JS file: its two scripts register/mount only, and run at the
    # end of the bundle in the same order (verified by differential tests).
    late = by_key[('main-late', 'js')]
    main_bundle = by_key[('main', 'js')]
    main_bundle.sources = main_bundle.sources + late.sources
    bundles.remove(late)
    for b in bundles:
        b.build()
        raw = sum(s.stat().st_size for s in b.sources)
        print(f'{b.filename}: {len(b.sources)} files, {raw/1e6:.2f} MB -> {len(b.data)/1e6:.2f} MB')
    for b in bundles:
        for page in b.pages:
            b.rewrite_page(page)
    patch_index_boot(by_key[('main', 'css')], by_key[('main', 'js')])
    print('Pages rewritten. Now run the jsdom differential tests and delete the bundled sources.')


def _add_late(bundles, by_key):
    late = Bundle('main-late', 'js', ['index.html'], 'js')
    bundles.append(late)
    by_key[('main-late', 'js')] = late
    return late


def repack():
    """After hand-edits inside a bundle: re-hash filenames and patch pages,
    sw.js and vercel.json references (filenames + SRI integrity)."""
    families = [('main', 'js'), ('main', 'css'),
                ('games', 'js'), ('games', 'css'), ('combo', 'js'), ('combo', 'css'),
                ('cabinet', 'js'), ('cabinet', 'css'), ('recovery', 'js')]
    changed = []
    for family, ext in families:
        found = sorted(ROOT.glob(f'{family}.*.{ext}'))
        # exclude e.g. main-late files when globbing 'main'
        found = [p for p in found if not (family == 'main' and p.name.startswith('main-late.'))]
        if not found:
            print(f'WARNING: no {family}*.{ext} bundle found, skipped')
            continue
        if len(found) > 1:
            print(f'WARNING: multiple {family}*.{ext} bundles {found}, skipped')
            continue
        path = found[0]
        data = path.read_bytes()
        new_name = f'{family}.{content_hash(data)}.{ext}'
        if new_name == path.name:
            continue
        new_path = ROOT / new_name
        path.rename(new_path)
        changed.append((path.name, new_name, data))
        print(f'{path.name} -> {new_name}')
    if not changed:
        print('All bundle names already match their content hash.')
        return
    sri_by_new = {new: sha384_sri(data) for _, new, data in changed}
    targets = list(ROOT.glob('*.html')) + list((ROOT / 'originalgames').glob('*.html')) + [ROOT / 'sw.js', ROOT / 'vercel.json']
    for target in targets:
        if not target.is_file():
            continue
        text = target.read_text(encoding='utf-8')
        original = text
        for old, new, _data in changed:
            text = text.replace(old, new)
        # refresh integrity on tags that reference a changed bundle
        def fix_tag(m):
            tag = m.group(0)
            for new, sri in sri_by_new.items():
                if new in tag:
                    tag = INTEGRITY_RE.sub(f'integrity="{sri}"', tag)
            return tag
        text = re.sub(r'<(?:script|link)\b[^>]*>', fix_tag, text)
        if text != original:
            target.write_text(text, encoding='utf-8')
            print(f'patched {target.relative_to(ROOT).as_posix()}')
    print('Repack done. Bump the VERSION string in sw.js if the main bundle changed.')




# ---------------------------------------------------------------------------
# Packing: every file except the few physical entry files is stored
# byte-for-byte inside game-1.pack / game-2.pack and served at its original
# URL by sw.js (see PACK_INDEX in sw.js). --unpack restores plain files.
# ---------------------------------------------------------------------------
import json as _json
import struct as _struct

PACK_PHYSICAL = {
    'index.html', 'sw.js', 'vercel.json', 'manifest.webmanifest',
    'icon-192.png', 'icon-512.png', 'icon-apple-180.png',
    'README.md', 'LICENSES.md', '.vercelignore', 'tools/build-bundles.py',
}
PACK_MIME = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript',
    '.css': 'text/css', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4',
    '.mp4': 'video/mp4', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
    '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.png': 'image/png',
    '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml',
    '.json': 'application/json', '.webmanifest': 'application/manifest+json',
    '.txt': 'text/plain', '.md': 'text/plain',
}


def _is_physical(rel):
    if rel in PACK_PHYSICAL:
        return True
    if re.fullmatch(r'main\.[0-9a-f]{12}\.(js|css)', rel):
        return True
    if re.fullmatch(r'game-\d+\.pack', rel):
        return True
    return False


def _pack_files():
    out = []
    for path in sorted(ROOT.rglob('*')):
        if not path.is_file() or '.git' in path.parts:
            continue
        rel = path.relative_to(ROOT).as_posix()
        if not _is_physical(rel):
            out.append(path)
    return out


def pack():
    files = _pack_files()
    if not files:
        print('Nothing to pack.')
        return
    # Balance two packs greedily by size (each stays well under GitHub's
    # 100 MB single-file limit).
    packs = [[], []]
    totals = [0, 0]
    for path in sorted(files, key=lambda p: -p.stat().st_size):
        i = 0 if totals[0] <= totals[1] else 1
        packs[i].append(path)
        totals[i] += path.stat().st_size
    index = {}
    for pi, group in enumerate(packs):
        if not group:
            continue
        group.sort(key=lambda p: p.relative_to(ROOT).as_posix())
        rel_offsets = {}
        offset = 0
        for path in group:
            rel = path.relative_to(ROOT).as_posix()
            rel_offsets[rel] = [offset, path.stat().st_size,
                                PACK_MIME.get(path.suffix.lower(), 'application/octet-stream')]
            offset += path.stat().st_size
        header = _json.dumps({'files': rel_offsets}, separators=(',', ':'), sort_keys=True).encode('utf-8')
        prefix_len = 8 + len(header)
        pack_name = f'game-{pi + 1}.pack'
        with open(ROOT / pack_name, 'wb') as fh:
            fh.write(b'PKT1' + _struct.pack('>I', len(header)) + header)
            for path in group:
                rel = path.relative_to(ROOT).as_posix()
                fh.write(path.read_bytes())
                rel_offsets[rel][0] += prefix_len
                index[rel] = [pack_name, rel_offsets[rel][0], rel_offsets[rel][1], rel_offsets[rel][2]]
        print(f'{pack_name}: {len(group)} files, {totals[pi] / 1e6:.1f} MB data')
    # Patch sw.js PACK_INDEX between its markers.
    sw_path = ROOT / 'sw.js'
    sw = sw_path.read_text(encoding='utf-8')
    replacement = '/* PACK_INDEX_START */\nconst PACK_INDEX = ' + _json.dumps(index, separators=(',', ':'), sort_keys=True) + ';\n/* PACK_INDEX_END */'
    sw2, n = re.subn(r'/\* PACK_INDEX_START \*/.*?/\* PACK_INDEX_END \*/', replacement, sw, count=1, flags=re.S)
    assert n == 1, 'sw.js PACK_INDEX markers not found'
    sw_path.write_text(sw2, encoding='utf-8')
    # Delete the packed plain files and prune empty directories.
    for path in files:
        path.unlink()
    for path in sorted(ROOT.rglob('*'), key=lambda p: -len(str(p))):
        if path.is_dir() and path != ROOT and '.git' not in path.parts:
            try:
                path.rmdir()
            except OSError:
                pass
    print(f'Packed {len(files)} files into {sum(1 for g in packs if g)} pack(s); sw.js index patched.')


def unpack():
    packs = sorted(ROOT.glob('game-*.pack'))
    if not packs:
        print('No packs found.')
        return
    count = 0
    for pack_path in packs:
        data = pack_path.read_bytes()
        assert data[:4] == b'PKT1', f'bad pack magic in {pack_path}'
        header_len = _struct.unpack('>I', data[4:8])[0]
        header = _json.loads(data[8:8 + header_len].decode('utf-8'))
        base = 8 + header_len
        for rel, (offset, length, _mime) in header['files'].items():
            target = ROOT / rel
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data[base + offset: base + offset + length])
            count += 1
        pack_path.unlink()
    sw_path = ROOT / 'sw.js'
    sw = sw_path.read_text(encoding='utf-8')
    sw2, n = re.subn(r'/\* PACK_INDEX_START \*/.*?/\* PACK_INDEX_END \*/',
                     '/* PACK_INDEX_START */\nconst PACK_INDEX = {};\n/* PACK_INDEX_END */',
                     sw, count=1, flags=re.S)
    assert n == 1, 'sw.js PACK_INDEX markers not found'
    sw_path.write_text(sw2, encoding='utf-8')
    print(f'Unpacked {count} files from {len(packs)} pack(s).')


if __name__ == '__main__':
    if '--repack' in sys.argv:
        repack()
    elif '--pack' in sys.argv:
        pack()
    elif '--unpack' in sys.argv:
        unpack()
    else:
        build()
