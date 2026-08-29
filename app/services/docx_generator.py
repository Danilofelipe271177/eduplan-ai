# -*- coding: utf-8 -*-
"""
Serviço de Exportação DOCX Nativo OpenXML Profissional (python-docx).
Gera arquivos Microsoft Word (.docx) diagramados com cabeçalho oficial, tabelas e caixas temáticas.
"""
import io
from typing import Dict, Any
from docx import Document
from docx.shared import Pt, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import parse_xml
from docx.oxml.ns import nsdecls


def generate_docx_plan(plan_data: Dict[str, Any]) -> io.BytesIO:
    """Gera um documento Microsoft Word nativo (.docx) estilizado para o plano de aula."""
    doc = Document()

    # 1. Configuração da Página A4 e Margens Elegantes (2.0 cm)
    section = doc.sections[0]
    section.page_width = Cm(21.0)
    section.page_height = Cm(29.7)
    section.top_margin = Cm(2.0)
    section.bottom_margin = Cm(2.0)
    section.left_margin = Cm(2.0)
    section.right_margin = Cm(2.0)

    # 2. Definição do Estilo Normal
    normal_style = doc.styles['Normal']
    normal_style.font.name = 'Calibri'
    normal_style.font.size = Pt(10.5)
    normal_style.font.color.rgb = RGBColor(30, 41, 59)
    normal_style.paragraph_format.line_spacing = 1.15
    normal_style.paragraph_format.space_after = Pt(4)

    def _set_cell_bg(cell, hex_color: str):
        tcPr = cell._tc.get_or_add_tcPr()
        for child in list(tcPr):
            if child.tag.endswith('shd'):
                tcPr.remove(child)
        tcPr.append(parse_xml(f'<w:shd {nsdecls("w")} w:fill="{hex_color}"/>'))

    def _set_cell_margins(cell, top=140, bottom=140, left=180, right=180):
        tcPr = cell._tc.get_or_add_tcPr()
        for child in list(tcPr):
            if child.tag.endswith('tcMar'):
                tcPr.remove(child)
        tcPr.append(parse_xml(
            f'<w:tcMar {nsdecls("w")}>'
            f'<w:top w:w="{top}" w:type="dxa"/>'
            f'<w:left w:w="{left}" w:type="dxa"/>'
            f'<w:bottom w:w="{bottom}" w:type="dxa"/>'
            f'<w:right w:w="{right}" w:type="dxa"/>'
            f'</w:tcMar>'
        ))

    def _set_cell_borders(cell, top=None, bottom=None, left=None, right=None):
        tcPr = cell._tc.get_or_add_tcPr()
        for child in list(tcPr):
            if child.tag.endswith('tcBorders'):
                tcPr.remove(child)
        tcBorders = parse_xml(f'<w:tcBorders {nsdecls("w")}/>')
        borders = {'top': top, 'bottom': bottom, 'left': left, 'right': right}
        for side, spec in borders.items():
            if spec:
                val, sz, col = spec
                el = parse_xml(f'<w:{side} {nsdecls("w")} w:val="{val}" w:sz="{sz}" w:space="0" w:color="{col}"/>')
                tcBorders.append(el)
            else:
                el = parse_xml(f'<w:{side} {nsdecls("w")} w:val="none"/>')
                tcBorders.append(el)
        tcPr.append(tcBorders)

    # Coleta de dados
    title = plan_data.get('title') or plan_data.get('tema') or 'Plano de Aula Pedagógico'
    serie_comp = plan_data.get('serie_componente') or f"{plan_data.get('serie', '')} - {plan_data.get('disciplina', '')}".strip(' -')
    duracao = plan_data.get('duration') or plan_data.get('duracao') or '2 Aulas (100 min)'
    metodologia = plan_data.get('methodology') or 'Investigativa / Problematizadora'
    visao_geral = plan_data.get('visao_geral') or ''
    objetivos = plan_data.get('objetivos') or []
    habilidades = plan_data.get('skills') or plan_data.get('habilidades') or []
    materiais = plan_data.get('materiais_necessarios') or []
    preparacao = plan_data.get('preparacao_necessaria') or []
    equivocos = plan_data.get('equivocos_comuns') or []
    atividades = plan_data.get('atividades') or []
    avaliacao = plan_data.get('avaliacao') or {}

    # Cabeçalho Oficial
    header_tbl = doc.add_table(rows=1, cols=1)
    header_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = header_tbl.rows[0].cells[0]
    cell.width = Cm(17.0)
    _set_cell_bg(cell, '1E1B4B')
    _set_cell_margins(cell, top=200, bottom=200, left=240, right=240)

    p_badge = cell.paragraphs[0]
    p_badge.paragraph_format.space_after = Pt(2)
    run_badge = p_badge.add_run('EDUPLAN AI • PLANEJAMENTO CURRICULAR BNCC')
    run_badge.font.size = Pt(8.5)
    run_badge.font.bold = True
    run_badge.font.color.rgb = RGBColor(165, 180, 252)

    p_title = cell.add_paragraph()
    p_title.paragraph_format.space_after = Pt(4)
    run_title = p_title.add_run(title)
    run_title.font.size = Pt(14)
    run_title.font.bold = True
    run_title.font.color.rgb = RGBColor(255, 255, 255)

    p_meta = cell.add_paragraph()
    p_meta.paragraph_format.space_after = Pt(0)
    run_meta = p_meta.add_run(f'Série/Componente: {serie_comp} | Duração: {duracao} | Metodologia: {metodologia}')
    run_meta.font.size = Pt(9)
    run_meta.font.color.rgb = RGBColor(224, 231, 255)

    doc.add_paragraph()

    # Seções
    def _add_section_heading(text: str, hex_color: str = '3730A3'):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(12)
        p.paragraph_format.space_after = Pt(4)
        run = p.add_run(f'■  {text.upper()}')
        run.font.size = Pt(11)
        run.font.bold = True
        run.font.color.rgb = RGBColor(55, 48, 163)

    if visao_geral:
        _add_section_heading('Visão Geral e Contexto Pedagógico')
        p_vg = doc.add_paragraph()
        p_vg.paragraph_format.line_spacing = 1.2
        r_vg = p_vg.add_run(visao_geral)
        r_vg.font.size = Pt(10)

    if habilidades:
        _add_section_heading('Habilidades Curriculares Mobilizadas')
        hab_tbl = doc.add_table(rows=1, cols=2)
        hab_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
        hdr_cells = hab_tbl.rows[0].cells
        hdr_cells[0].width = Cm(3.2)
        hdr_cells[1].width = Cm(13.8)
        _set_cell_bg(hdr_cells[0], 'F1F5F9')
        _set_cell_bg(hdr_cells[1], 'F1F5F9')
        hdr_cells[0].paragraphs[0].add_run('Código').font.bold = True
        hdr_cells[1].paragraphs[0].add_run('Descrição da Habilidade').font.bold = True

        for h in habilidades:
            row_cells = hab_tbl.add_row().cells
            row_cells[0].width = Cm(3.2)
            row_cells[1].width = Cm(13.8)
            _set_cell_bg(row_cells[0], 'F8FAFC')
            _set_cell_bg(row_cells[1], 'FFFFFF')
            _set_cell_margins(row_cells[0], top=100, bottom=100, left=120, right=120)
            _set_cell_margins(row_cells[1], top=100, bottom=100, left=120, right=120)
            
            c_code = h.get('codigo') or h.get('código') or 'BNCC'
            c_desc = h.get('habilidade') or h.get('descricao') or ''
            
            r_c = row_cells[0].paragraphs[0].add_run(c_code)
            r_c.font.bold = True
            r_c.font.size = Pt(9.5)
            r_c.font.color.rgb = RGBColor(67, 56, 202)
            
            r_d = row_cells[1].paragraphs[0].add_run(c_desc)
            r_d.font.size = Pt(9.5)

    if atividades:
        _add_section_heading('Momentos Pedagógicos & Sequência Didática')
        for idx, atv in enumerate(atividades, 1):
            t_atv = atv.get('titulo') or f'Atividade {idx}'
            d_atv = atv.get('descricao') or ''
            dif_atv = atv.get('diferenciacao') or ''

            p_at = doc.add_paragraph()
            p_at.paragraph_format.space_before = Pt(8)
            p_at.paragraph_format.space_after = Pt(2)
            r_at = p_at.add_run(f'Momento {idx}: {t_atv}')
            r_at.font.bold = True
            r_at.font.size = Pt(10.5)
            r_at.font.color.rgb = RGBColor(30, 41, 59)

            if d_atv:
                p_desc = doc.add_paragraph()
                p_desc.paragraph_format.line_spacing = 1.15
                r_desc = p_desc.add_run(d_atv)
                r_desc.font.size = Pt(9.5)

            if dif_atv:
                diff_tbl = doc.add_table(rows=1, cols=1)
                c_diff = diff_tbl.rows[0].cells[0]
                c_diff.width = Cm(17.0)
                _set_cell_bg(c_diff, 'F0FDF4')
                _set_cell_borders(c_diff, left=('single', '18', '22C55E'))
                _set_cell_margins(c_diff, top=80, bottom=80, left=140, right=140)
                p_dif = c_diff.paragraphs[0]
                r_dl = p_dif.add_run('Diferenciação (DUA / AEE): ')
                r_dl.font.bold = True
                r_dl.font.size = Pt(8.5)
                r_dl.font.color.rgb = RGBColor(22, 101, 52)
                r_dt = p_dif.add_run(dif_atv)
                r_dt.font.size = Pt(8.5)
                r_dt.font.color.rgb = RGBColor(22, 101, 52)

    if avaliacao:
        _add_section_heading('Instrumento Avaliativo & Ticket de Saída')
        t_av = avaliacao.get('tarefa') or ''
        r_av = avaliacao.get('resposta_exemplar') or ''
        
        if t_av:
            p_t = doc.add_paragraph()
            r_th = p_t.add_run('Questão Formativa (Ticket de Saída): ')
            r_th.font.bold = True
            p_t.add_run(t_av)
            
        if r_av:
            p_r = doc.add_paragraph()
            r_rh = p_r.add_run('Resposta Exemplar Esperada: ')
            r_rh.font.bold = True
            r_rh.font.color.rgb = RGBColor(79, 70, 229)
            p_r.add_run(r_av)

    out = io.BytesIO()
    doc.save(out)
    out.seek(0)
    return out
