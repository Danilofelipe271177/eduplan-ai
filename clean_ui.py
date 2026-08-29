import re
import os

path = r'c:\Users\danil\OneDrive\Área de Trabalho\BNCC\app\static\app.jsx'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

# Replace all occurrences of aiProvider expressions with just the string
content = re.sub(r'IA: \{[^{}]*\}', 'IA: Gemini & Groq', content)
content = re.sub(r'Motor IA: \{[^{}]*\}', 'Motor IA: Gemini & Groq', content)

# Remove any remaining aiProvider checks just in case
content = content.replace("aiProvider === 'ollama'", "false")
content = content.replace("aiProvider === 'huggingface'", "false")

with open(path, 'w', encoding='utf-8') as f:
    f.write(content)
print("Done")
