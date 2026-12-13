"""ZooJournal archive v1. Python 3.11+ and cryptography."""
import getpass
import os
import sys
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.scrypt import Scrypt

MAGIC = b'ZJB1'


def cipher(password, salt):
    return AESGCM(Scrypt(salt=salt, length=32, n=2**16, r=8, p=1).derive(password.encode()))


def encrypt(data, password):
    salt, nonce = os.urandom(16), os.urandom(12)
    header = MAGIC + salt + nonce
    return header + cipher(password, salt).encrypt(nonce, data, header)


def decrypt(data, password):
    if data[:4] != MAGIC or len(data) < 48:
        raise ValueError('Invalid archive')
    return cipher(password, data[4:20]).decrypt(data[20:32], data[32:], data[:32])


if __name__ == '__main__':
    source = Path(sys.argv[1])
    plain = decrypt(source.read_bytes(), getpass.getpass('Backup passphrase: '))
    os.umask(0o077)
    with Path(str(source)+'.tar.gz').open('xb') as f:
        f.write(plain)
