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
    split_defer_main(by_key[('main', 'js')], by_key[('main-late', 'js')] if ('main-late', 'js') in by_key else _add_late(bundles, by_key))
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
    families = [('main', 'js'), ('main-late', 'js'), ('main', 'css'),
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


if __name__ == '__main__':
    if '--repack' in sys.argv:
        repack()
    else:
        build()
