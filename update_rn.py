import json
import pandas as pd

# Load excel
df = pd.read_excel('diretrizes-habilidades-rn.xlsx')
cols = df.columns.tolist()

new_skills = []
for idx, row in df.iterrows():
    codigo = str(row.iloc[0]).strip()
    etapa = str(row.iloc[1]).strip()
    ano = str(row.iloc[2]).strip()
    eixo = str(row.iloc[3]).strip()
    objeto = str(row.iloc[4]).strip()
    habilidade = str(row.iloc[5]).strip()
    descricao = str(row.iloc[7]).strip()

    if codigo == 'nan' or not codigo: continue

    skill = {
        "codigo": codigo,
        "etapa": etapa,
        "componente": "Computação",
        "ano_ou_faixa": ano,
        "unidade_tematica": eixo if eixo != 'nan' else "",
        "objeto_conhecimento": objeto if objeto != 'nan' else "",
        "habilidade": habilidade if habilidade != 'nan' else "",
        "em_foco": False,
        "tag": "Diretrizes do RN",
        "descricao": descricao if descricao != 'nan' else ""
    }
    new_skills.append(skill)

with open('app/static/bncc_all_skills.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

print(f"Total old data size: {len(data)}")

# Remove old RN skills
data = [s for s in data if s.get('tag') != 'Diretrizes do RN' and 'RN-COMP' not in str(s.get('codigo', ''))]
print(f"Total data size after removing old RN skills: {len(data)}")

# Add new ones
data.extend(new_skills)
print(f"Total new RN skills added: {len(new_skills)}")
print(f"Total final data size: {len(data)}")

# Save back
with open('app/static/bncc_all_skills.json', 'w', encoding='utf-8') as f:
    json.dump(data, f, ensure_ascii=False, indent=2)

print("Process completed successfully.")
