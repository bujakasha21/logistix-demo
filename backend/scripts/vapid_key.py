"""Prints a new VAPID_PRIVATE_KEY for backend/.env or Vercel. A new key turns notifications off on all devices.

    python -m scripts.vapid_key
"""

from cryptography.hazmat.primitives.asymmetric import ec

from app.push import encode

print(encode(ec.generate_private_key(ec.SECP256R1()).private_numbers().private_value.to_bytes(32)))
