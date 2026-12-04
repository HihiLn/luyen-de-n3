#!/bin/bash
# Nhấp đúp file này để mở web luyện đề (có tua audio từng câu)
cd "$(dirname "$0")"
(sleep 1; open "http://localhost:8765") &
python3 tools/serve.py 8765
