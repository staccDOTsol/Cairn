"""Rebuild a single offline Cairn tracker viewer with the Python standard library."""
import hashlib
import html
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent
NAME = 'pinky-tracker-viewer-1.0.0.html'


def read(name):
    return (ROOT / name).read_bytes().decode('utf-8')


def build():
    text = read('shell.html')
    for marker, value in [
        ('<!--COMPONENT-->', read('component.html')),
        ('/*RENDERER*/', read('tracker.js')),
        ('<!--LICENSE-->', html.escape(read('LICENSE'), quote=False)),
    ]:
        if text.count(marker) != 1:
            raise ValueError(marker)
        text = text.replace(marker, value)
    return text.encode('utf-8')


if __name__ == '__main__':
    dest = Path(sys.argv[1]) if len(sys.argv) == 2 else ROOT / 'dist'
    dest.mkdir(exist_ok=True, parents=True)
    data = build()
    check = hashlib.sha256(data).hexdigest() + '  ' + NAME + '\n'
    (dest / NAME).write_bytes(data)
    (dest / (NAME + '.sha256')).write_bytes(check.encode('ascii'))
    print(check, end='')
