#!/usr/bin/env python3
"""Export the current Handoff screens from the design canvas into a static demo site.

Usage: python3 export.py <canvas project dir> <output dir>
"""
import hashlib, json, os, re, shutil, sys

SRC_DIR = os.path.dirname(os.path.abspath(__file__)) + '/src'
EXCLUDE = {
    'Handoff-Guide.dc.html', 'Design-Tokens.dc.html', 'Components.dc.html', 'Icons.dc.html',
    'Icons-Talent-Cloud.dc.html', 'States.dc.html', 'States-Basics.dc.html', 'States-Talent-Cloud.dc.html',
    'Emails-Requirement.dc.html', 'Start-Here.dc.html',
}
GUEST = {'Full-Report-Signin.dc.html', 'Submit-Review-Signin.dc.html'}
SUPPORT = '<script src="./support.js"></script>'


def main(proj, out):
    canvas = json.load(open(os.path.join(proj, 'canvas.json')))
    pages = [k for k, v in canvas['boards'].items()
             if v.get('page') == 'handoff' and k not in EXCLUDE and k.endswith('.dc.html')
             and os.path.exists(os.path.join(proj, k))]
    pages.sort()
    # keep the repo's own files (.git, README, .gitattributes), replace the rest
    os.makedirs(out, exist_ok=True)
    for name in os.listdir(out):
        if name in ('.git', 'README.md', '.gitattributes', 'tools', '.vercelignore'):
            continue
        p = os.path.join(out, name)
        shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)

    ver = {}
    for name in ('dc-lite.js', 'demo.js', 'demo.css'):
        ver[name] = hashlib.sha1(open(os.path.join(SRC_DIR, name), 'rb').read()).hexdigest()[:10]
    head_tpl = (
        '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
        '<meta name="robots" content="noindex, nofollow">\n'
        '<link rel="preconnect" href="https://fonts.googleapis.com">\n'
        '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
        '<link rel="stylesheet" href="demo.css?v=%s">\n'
        '<script>window.DEMO_PAGES=%s;window.DEMO_NEXT=%%s;</script>\n'
        '<script src="dc-lite.js?v=%s"></script>\n'
        '<script src="demo.js?v=%s" defer></script>' % (ver['demo.css'], json.dumps(pages), ver['dc-lite.js'], ver['demo.js'])
    )
    missing_links = {}
    for f in pages:
        s = open(os.path.join(proj, f), encoding='utf-8').read()
        if SUPPORT not in s:
            print('WARN no support.js line:', f)
        # every screen this one can lead to (links and script navigation), for loading ahead
        nxt = []
        for m in re.finditer(r'([A-Za-z0-9_.-]+\.dc\.html)', s):
            n = m.group(1)
            if n != f and n in pages and n not in nxt:
                nxt.append(n)
        s = s.replace(SUPPORT, head_tpl % json.dumps(nxt), 1)
        # The canvas still links some buttons to the earlier Browse screen; use the current one
        v = '-guest' if '-guest' in f or f in GUEST else ('-prospect' if '-prospect' in f else '')
        s = s.replace('href="Browse-Talent-Cloud.dc.html"', 'href="Browse-Talent-Cloud-v2%s.dc.html"' % v)
        s = s.replace('<x-dc>', '<template id="dc-tpl">', 1)
        i = s.rfind('</x-dc>')
        s = s[:i] + '</template>' + s[i + len('</x-dc>'):]
        for m in re.finditer(r'href="([^"{}#?:]+\.dc\.html)', s):
            if m.group(1) not in pages:
                missing_links.setdefault(m.group(1), set()).add(f)
        open(os.path.join(out, f), 'w', encoding='utf-8').write(s)

    for name in ('dc-lite.js', 'demo.js', 'demo.css'):
        shutil.copy(os.path.join(SRC_DIR, name), os.path.join(out, name))
    idx = open(os.path.join(SRC_DIR, 'index.html'), encoding='utf-8').read()
    for name, v in ver.items():
        idx = idx.replace("'%s'" % name, "'%s?v=%s'" % (name, v))
    open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(idx)
    if os.path.isdir(os.path.join(proj, 'img')):
        shutil.copytree(os.path.join(proj, 'img'), os.path.join(out, 'img'))
    json.dump({
        'cleanUrls': False,
        'headers': [
            {'source': '/(.*)', 'headers': [{'key': 'X-Robots-Tag', 'value': 'noindex, nofollow'}]},
            {'source': '/(dc-lite\\.js|demo\\.js|demo\\.css)', 'headers': [{'key': 'Cache-Control', 'value': 'public, max-age=31536000, immutable'}]},
            {'source': '/', 'headers': [{'key': 'Cache-Control', 'value': 'public, max-age=300, stale-while-revalidate=86400'}]},
            {'source': '/(.*)\\.html', 'headers': [{'key': 'Cache-Control', 'value': 'public, max-age=300, stale-while-revalidate=86400'}]},
            {'source': '/img/(.*)', 'headers': [{'key': 'Cache-Control', 'value': 'public, max-age=86400, stale-while-revalidate=604800'}]},
        ],
    }, open(os.path.join(out, 'vercel.json'), 'w'), indent=2)
    open(os.path.join(out, 'robots.txt'), 'w').write('User-agent: *\nDisallow: /\n')

    print('exported', len(pages), 'screens')
    for k, v in sorted(missing_links.items()):
        print('  link to screen not in demo:', k, '<-', ', '.join(sorted(v)))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
