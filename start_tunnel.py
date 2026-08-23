import subprocess
import re
import time
import os
import sys

sys.stdout.reconfigure(encoding='utf-8')

exe_path = os.path.abspath("cloudflared.exe")
cmd = [exe_path, "tunnel", "--url", "http://localhost:11434"]

print("[Tunnel] Iniciando túnel Cloudflare para Ollama (http://localhost:11434)...")
proc = subprocess.Popen(
    cmd,
    stdout=subprocess.PIPE,
    stderr=subprocess.STDOUT,
    text=True,
    encoding="utf-8",
    errors="replace"
)

url_found = None
start_time = time.time()

# Lê a saída em busca da URL .trycloudflare.com
while time.time() - start_time < 30:
    line = proc.stdout.readline()
    if not line:
        if proc.poll() is not None:
            break
        continue
    
    print(line, end="")
    match = re.search(r"https://[a-zA-Z0-9-]+\.trycloudflare\.com", line)
    if match:
        url_found = match.group(0)
        break

if url_found:
    print("\n" + "=" * 65)
    print("🚀 TÚNEL CLOUDFLARE ATIVO COM SUCESSO!")
    print(f"URL PÚBLICA HTTPS: {url_found}")
    print("=" * 65)
    with open("active_tunnel_url.txt", "w", encoding="utf-8") as f:
        f.write(url_found)
else:
    print("\n[Tunnel] Não foi possível capturar a URL nos primeiros 30s.")
