# -*- coding: utf-8 -*-
import os
import sys

current_dir = os.path.dirname(os.path.abspath(__file__))
root_dir = os.path.abspath(os.path.join(current_dir, ".."))
if root_dir not in sys.path:
    sys.path.insert(0, root_dir)


# Entrypoint da Vercel: o re-export de `app` e o contrato da plataforma.
from app.web_server import app  # noqa: E402, F401
