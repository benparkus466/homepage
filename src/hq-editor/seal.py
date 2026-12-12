"""Run locally with the private editor HTML and owner file outside the checkout.
Only the sealing step needs the cryptography package. Normal builds use stdlib.
"""
from pathlib import Path
from base64 import b64encode, b64decode
from secrets import token_bytes
import sys
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

if __name__ == '__main__':
    editor, access = map(Path, sys.argv[1:])
    html = editor.read_bytes()
    if b'<script id="sealed" type="application/json">null</script>' not in html:
        sys.exit('Expected a blank editor, not a draft backup.')
    prefix, key = access.read_text().strip().split('.')
    if prefix != 'PARKUS-HQ-1' or len(b64decode(key,validate=True)) != 32:
        sys.exit('Invalid owner file.')
    iv = token_bytes(12)
    sealed = iv + AESGCM(b64decode(key)).encrypt(iv, html, None)
    Path(__file__).with_name('editor.b64').write_bytes(b64encode(sealed) + b'\n')
