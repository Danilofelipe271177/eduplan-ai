#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Gera dataset de fine-tuning a partir do corpus de PDFs do Currículo RN.
Formato Alpaca: {instruction, input, output}
"""
import json
import os
import re

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Carregar corpus
with open(os.path.join(BASE_DIR, '..', 'data', 'rag', 'pdf_corpus.json'), 'r', encoding='utf-8') as f:
    corpus = json.load(f)

pairs = []
used_sources = set()

for filename, text in corpus.items():
    fname = os.path.splitext(filename)[0]

    def get_instruction(f, fname=fname):
        if 'Ensino Fundamental' in fname:
            return 'Explique a habilidade RN para o Ensino Fundamental'
        elif 'Ensino Médio' in fname:
            return 'Explique a habilidade RN para o Ensino Médio'
        elif 'Diretrizes' in fname:
            return 'Descreva as Diretrizes Curriculares do RN'
        elif 'Referencial' in fname:
            return 'Descreva o Referencial Curricular do Ensino Médio'
        return 'Resuma o conteúdo do documento curricular'

    instruction = get_instruction(filename)

    # Dividir em sentenças e pegar a cada 20ª
    sentences = re.split(r'[.!?]+', text)
    sentences = [s.strip() for s in sentences if len(s.strip()) > 50]

    count = 0
    for _i, sent in enumerate(sentences[::20]):
        if count >= 15:
            break
        if len(sent) > 100:
            pair = {
                "instruction": instruction,
                "input": "",
                "output": sent.strip()
            }
            pair_key = sent.strip()[:80]
            if pair_key not in used_sources:
                used_sources.add(pair_key)
                pairs.append(pair)
                count += 1

# Salvar dataset
with open(os.path.join(BASE_DIR, '..', 'data', 'finetune', 'rn_finetune_dataset.jsonl'), 'w', encoding='utf-8') as out:
    for p in pairs:
        out.write(json.dumps(p, ensure_ascii=False) + '\n')

print(f'Total pairs: {len(pairs)}')
print(f'Unique sources: {len(used_sources)}')
