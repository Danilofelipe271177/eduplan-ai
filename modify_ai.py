#!/usr/bin/env python3
import sys

with open('app/routes/ai.py', 'r', encoding='utf-8', errors='ignore') as f:
    content = f.read()

# Add document_text to GenerateObjectivesRequest
old_class = 'class GenerateObjectivesRequest(BaseModel):'
new_class = 'class GenerateObjectivesRequest(BaseModel):\n    document_text: str = Field(default="", max_length=10000, description="Texto de contexto RAG do documento curricular")'

content = content.replace(old_class, new_class)

with open('app/routes/ai.py', 'w', encoding='utf-8', errors='ignore') as f:
    f.write(content)

print('Done: Added document_text to GenerateObjectivesRequest')
PYEOF