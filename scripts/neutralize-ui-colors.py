"""Normalize blue/purple CSS paint, preserving red/green semantics and assets."""
from pathlib import Path
import colorsys
import re

ROOTS = ['src', 'clients__calendar/cc_mtr_1/resources', 'viola-ai/app', 'logo-viola/src', 'link-violakrd/app']

def neutral(match):
    value = match.group(0)
    raw = value[1:]
    if len(raw) in (3, 4):
        raw = ''.join(c * 2 for c in raw)
    rgb = [int(raw[i:i+2], 16) / 255 for i in (0, 2, 4)]
    hue, light, saturation = colorsys.rgb_to_hls(*rgb)
    if not (195 <= hue * 360 <= 295 and saturation > .1):
        return value
    gray = round(light * 255)
    return '#' + f'{gray:02x}' * 3 + raw[6:]

assert neutral(re.match(r'.*', '#101521')) == '#181818'
assert neutral(re.match(r'.*', '#ef4444')) == '#ef4444'
assert neutral(re.match(r'.*', '#10b981')) == '#10b981'

if __name__ == '__main__':
    changed = 0
    for root in ROOTS:
        for path in Path(root).rglob('*'):
            if path.suffix not in ('.css', '.tsx', '.ts') or path.name.endswith('.d.ts'):
                continue
            source = path.read_text()
            result = re.sub(r'#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{4}\b|#[0-9a-fA-F]{3}\b', neutral, source)
            if result != source:
                path.write_text(result)
                changed += 1
    print(f'Normalized {changed} source files')
