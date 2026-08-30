# -*- coding: utf-8 -*-
"""
Serviço de Exportação DOCX Nativo OpenXML Profissional (python-docx).
Gera arquivos Microsoft Word (.docx) diagramados com cabeçalho oficial, tabelas e caixas temáticas.
"""
import io
from typing import Dict, Any, Optional
from docx import Document
from docx.shared import Pt, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import parse_xml
from docx.oxml.ns import nsdecls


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


def _add_section_heading(doc, text: str, hex_color: str = '3730A3'):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(12)
    p.paragraph_format.space_after = Pt(4)
    run = p.add_run(f'■  {text.upper()}')
    run.font.size = Pt(11)
    run.font.bold = True
    run.font.color.rgb = RGBColor.from_string(hex_color) if hex_color else RGBColor(55, 48, 163)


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

    if visao_geral:
        _add_section_heading(doc, 'Visão Geral e Contexto Pedagógico')
        p_vg = doc.add_paragraph()
        p_vg.paragraph_format.line_spacing = 1.2
        r_vg = p_vg.add_run(visao_geral)
        r_vg.font.size = Pt(10)

    if habilidades:
        _add_section_heading(doc, 'Habilidades Curriculares Mobilizadas')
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
        _add_section_heading(doc, 'Momentos Pedagógicos & Sequência Didática')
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
        _add_section_heading(doc, 'Instrumento Avaliativo & Ticket de Saída')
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

        # 1. Nova seção de Rubrica Analítica logo após a Avaliação
        rubrica = avaliacao.get('rubrica')
        if rubrica:
            _add_section_heading(doc, 'Rubrica Analítica')
            rubric_tbl = doc.add_table(rows=1, cols=4)
            rubric_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
            rubric_tbl.style = 'Table Grid'
            hdr_cells = rubric_tbl.rows[0].cells
            
            headers = [
                ('Em Desenvolvimento', 'FEE2E2', 'B91C1C'), # Vermelho suave
                ('Básico', 'FEF9C3', 'A16207'),          # Amarelo
                ('Proficiente', 'DCFCE7', '15803D'),     # Verde
                ('Avançado', 'DBEAFE', '1D4ED8')         # Azul
            ]
            
            for i, (title_text, bg_color, text_color) in enumerate(headers):
                _set_cell_bg(hdr_cells[i], bg_color)
                _set_cell_margins(hdr_cells[i], top=100, bottom=100, left=100, right=100)
                p = hdr_cells[i].paragraphs[0]
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                r = p.add_run(title_text)
                r.font.bold = True
                r.font.color.rgb = RGBColor.from_string(text_color)
            
            criterios = rubrica.get('criterios', [])
            if not criterios:
                row = rubric_tbl.add_row().cells
                row[0].text = str(rubrica.get('em_desenvolvimento', ''))
                row[1].text = str(rubrica.get('basico', ''))
                row[2].text = str(rubrica.get('proficiente', ''))
                row[3].text = str(rubrica.get('avancado', ''))
                for cell in row:
                    _set_cell_margins(cell, top=100, bottom=100, left=100, right=100)
                    if cell.paragraphs and cell.paragraphs[0].runs:
                        cell.paragraphs[0].runs[0].font.size = Pt(9)
            else:
                for crit in criterios:
                    name = crit.get('criterio')
                    if name:
                        row_name = rubric_tbl.add_row().cells
                        row_name[0].merge(row_name[3])
                        _set_cell_bg(row_name[0], 'F1F5F9')
                        p = row_name[0].paragraphs[0]
                        p.add_run(f"Critério: {name}").font.bold = True
                    
                    row = rubric_tbl.add_row().cells
                    row[0].text = str(crit.get('em_desenvolvimento', ''))
                    row[1].text = str(crit.get('basico', ''))
                    row[2].text = str(crit.get('proficiente', ''))
                    row[3].text = str(crit.get('avancado', ''))
                    for cell in row:
                        _set_cell_margins(cell, top=100, bottom=100, left=100, right=100)
                        if cell.paragraphs and cell.paragraphs[0].runs:
                            cell.paragraphs[0].runs[0].font.size = Pt(9)

    out = io.BytesIO()
    doc.save(out)
    out.seek(0)
    return out


def generate_student_worksheet_docx(plan_data: Dict[str, Any]) -> io.BytesIO:
    """Gera um documento DOCX com formato de Ficha do Aluno."""
    doc = Document()

    section = doc.sections[0]
    section.page_width = Cm(21.0)
    section.page_height = Cm(29.7)
    section.top_margin = Cm(2.0)
    section.bottom_margin = Cm(2.0)
    section.left_margin = Cm(2.0)
    section.right_margin = Cm(2.0)

    normal_style = doc.styles['Normal']
    normal_style.font.name = 'Calibri'
    normal_style.font.size = Pt(11)
    normal_style.font.color.rgb = RGBColor(30, 41, 59)
    normal_style.paragraph_format.line_spacing = 1.15
    normal_style.paragraph_format.space_after = Pt(4)

    # Header with "FICHA DE ATIVIDADES DO ALUNO" in dark green
    header_tbl = doc.add_table(rows=1, cols=1)
    header_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = header_tbl.rows[0].cells[0]
    cell.width = Cm(17.0)
    _set_cell_bg(cell, '14532D')
    _set_cell_margins(cell, top=200, bottom=200, left=240, right=240)

    p_badge = cell.paragraphs[0]
    p_badge.paragraph_format.space_after = Pt(4)
    run_badge = p_badge.add_run('FICHA DE ATIVIDADES DO ALUNO')
    run_badge.font.size = Pt(14)
    run_badge.font.bold = True
    run_badge.font.color.rgb = RGBColor(255, 255, 255)

    p_title = cell.add_paragraph()
    title = plan_data.get('title') or plan_data.get('tema') or 'Atividade'
    run_title = p_title.add_run(title)
    run_title.font.size = Pt(11)
    run_title.font.color.rgb = RGBColor(220, 252, 231)

    doc.add_paragraph()

    # Fields
    p_info = doc.add_paragraph()
    p_info.add_run("Nome: ").font.bold = True
    p_info.add_run("________________________________________________________    ")
    p_info.add_run("Turma: ").font.bold = True
    p_info.add_run("__________    ")
    p_info.add_run("Data: ").font.bold = True
    p_info.add_run("___/___/_____")

    doc.add_paragraph()

    # Activities
    atividades = plan_data.get('atividades') or []
    for idx, atv in enumerate(atividades, 1):
        t_atv = atv.get('titulo') or f'Atividade {idx}'
        d_atv = atv.get('descricao') or ''

        p_at = doc.add_paragraph()
        p_at.paragraph_format.space_before = Pt(12)
        r_at = p_at.add_run(f'{idx}. {t_atv}')
        r_at.font.bold = True
        r_at.font.size = Pt(12)

        if d_atv:
            p_desc = doc.add_paragraph()
            p_desc.add_run(d_atv)

        # Dotted space for response
        doc.add_paragraph()
        for _ in range(3):
            p_dot = doc.add_paragraph()
            p_dot.add_run(".........................................................................................................................................................................").font.color.rgb = RGBColor(156, 163, 175)
            p_dot.paragraph_format.line_spacing = 1.5
            p_dot.paragraph_format.space_after = Pt(8)

    # Self-evaluation section
    doc.add_paragraph()
    _add_section_heading(doc, 'Autoavaliação', hex_color='14532D')
    
    objetivos = plan_data.get('objetivos') or ["entender o conteúdo abordado", "aplicar os conceitos na prática"]
    for obj in objetivos:
        p_obj = doc.add_paragraph()
        p_obj.add_run("☐ Consigo explicar e ").font.bold = True
        p_obj.add_run(str(obj))

    out = io.BytesIO()
    doc.save(out)
    out.seek(0)
    return out


def generate_teacher_guide_docx(plan_data: Dict[str, Any], rubric_data: Optional[Dict[str, Any]] = None) -> io.BytesIO:
    """Gera um documento DOCX com Roteiro do Professor."""
    doc = Document()

    section = doc.sections[0]
    section.page_width = Cm(21.0)
    section.page_height = Cm(29.7)
    section.top_margin = Cm(2.0)
    section.bottom_margin = Cm(2.0)
    section.left_margin = Cm(2.0)
    section.right_margin = Cm(2.0)

    normal_style = doc.styles['Normal']
    normal_style.font.name = 'Calibri'
    normal_style.font.size = Pt(10.5)
    normal_style.font.color.rgb = RGBColor(30, 41, 59)
    normal_style.paragraph_format.line_spacing = 1.15
    normal_style.paragraph_format.space_after = Pt(4)

    # Header with "ROTEIRO DO PROFESSOR" in dark purple
    header_tbl = doc.add_table(rows=1, cols=1)
    header_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = header_tbl.rows[0].cells[0]
    cell.width = Cm(17.0)
    _set_cell_bg(cell, '4C1D95')
    _set_cell_margins(cell, top=200, bottom=200, left=240, right=240)

    p_badge = cell.paragraphs[0]
    p_badge.paragraph_format.space_after = Pt(4)
    run_badge = p_badge.add_run('ROTEIRO DO PROFESSOR — MATERIAL CONFIDENCIAL')
    run_badge.font.size = Pt(14)
    run_badge.font.bold = True
    run_badge.font.color.rgb = RGBColor(255, 255, 255)

    p_title = cell.add_paragraph()
    title = plan_data.get('title') or plan_data.get('tema') or 'Guia do Professor'
    run_title = p_title.add_run(title)
    run_title.font.size = Pt(11)
    run_title.font.color.rgb = RGBColor(237, 233, 254)

    doc.add_paragraph()

    # General orientations
    _add_section_heading(doc, 'Orientações Gerais', hex_color='4C1D95')
    visao_geral = plan_data.get('visao_geral') or 'Este documento contém diretrizes para a condução das atividades.'
    doc.add_paragraph(visao_geral)
    
    materiais = plan_data.get('materiais_necessarios') or []
    if materiais:
        p_mat = doc.add_paragraph()
        p_mat.add_run("Materiais Necessários: ").font.bold = True
        p_mat.add_run(", ".join(materiais))

    doc.add_paragraph()

    # Detailed schedule
    _add_section_heading(doc, 'Cronograma Detalhado', hex_color='4C1D95')
    atividades = plan_data.get('atividades') or []
    if atividades:
        crono_tbl = doc.add_table(rows=1, cols=4)
        crono_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
        crono_tbl.style = 'Table Grid'
        hdr_cells = crono_tbl.rows[0].cells
        headers = ['Momento', 'Ação do Professor', 'Ação dos Estudantes', 'Ponto de Atenção']
        for i, text in enumerate(headers):
            _set_cell_bg(hdr_cells[i], 'EDE9FE')
            _set_cell_margins(hdr_cells[i], top=100, bottom=100, left=100, right=100)
            p = hdr_cells[i].paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r = p.add_run(text)
            r.font.bold = True
            r.font.color.rgb = RGBColor(91, 33, 182)

        for idx, atv in enumerate(atividades, 1):
            row = crono_tbl.add_row().cells
            row[0].text = f"Momento {idx}: {atv.get('titulo', '')}"
            row[1].text = atv.get('acao_professor') or "Orientar a atividade e mediar as discussões."
            row[2].text = atv.get('acao_estudante') or "Participar ativamente da proposta."
            row[3].text = atv.get('ponto_atencao') or atv.get('diferenciacao') or "Observar o engajamento geral."
            for cell in row:
                _set_cell_margins(cell, top=100, bottom=100, left=100, right=100)
                if cell.paragraphs and cell.paragraphs[0].runs:
                    cell.paragraphs[0].runs[0].font.size = Pt(9.5)
        
        doc.add_paragraph()

    # Commented Answers
    avaliacao = plan_data.get('avaliacao') or {}
    t_av = avaliacao.get('tarefa')
    r_av = avaliacao.get('resposta_exemplar')
    if t_av or r_av:
        _add_section_heading(doc, 'Gabarito Comentado', hex_color='4C1D95')
        gab_tbl = doc.add_table(rows=1, cols=1)
        c_gab = gab_tbl.rows[0].cells[0]
        _set_cell_bg(c_gab, 'F5F3FF')
        _set_cell_borders(c_gab, left=('single', '18', '7C3AED'))
        _set_cell_margins(c_gab, top=100, bottom=100, left=140, right=140)
        
        if t_av:
            p1 = c_gab.paragraphs[0]
            p1.add_run("Questão: ").font.bold = True
            p1.add_run(t_av)
            if r_av:
                p2 = c_gab.add_paragraph()
        if r_av:
            p2 = c_gab.paragraphs[-1] if not t_av else c_gab.add_paragraph()
            p2.add_run("Resposta Esperada / Critérios: ").font.bold = True
            p2.add_run(r_av)

        doc.add_paragraph()

    # Complete Analytical Rubric
    rubrica = rubric_data or avaliacao.get('rubrica')
    if rubrica:
        _add_section_heading(doc, 'Rubrica Analítica Completa', hex_color='4C1D95')
        rubric_tbl = doc.add_table(rows=1, cols=4)
        rubric_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
        rubric_tbl.style = 'Table Grid'
        hdr_cells = rubric_tbl.rows[0].cells
        
        headers = [
            ('Em Desenvolvimento', 'FEE2E2', 'B91C1C'),
            ('Básico', 'FEF9C3', 'A16207'),
            ('Proficiente', 'DCFCE7', '15803D'),
            ('Avançado', 'DBEAFE', '1D4ED8')
        ]
        
        for i, (text, bg_color, text_color) in enumerate(headers):
            _set_cell_bg(hdr_cells[i], bg_color)
            _set_cell_margins(hdr_cells[i], top=100, bottom=100, left=100, right=100)
            p = hdr_cells[i].paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r = p.add_run(text)
            r.font.bold = True
            r.font.color.rgb = RGBColor.from_string(text_color)
        
        criterios = rubrica.get('criterios', [])
        if not criterios:
            row = rubric_tbl.add_row().cells
            row[0].text = str(rubrica.get('em_desenvolvimento', ''))
            row[1].text = str(rubrica.get('basico', ''))
            row[2].text = str(rubrica.get('proficiente', ''))
            row[3].text = str(rubrica.get('avancado', ''))
            for cell in row:
                _set_cell_margins(cell, top=100, bottom=100, left=100, right=100)
                if cell.paragraphs and cell.paragraphs[0].runs:
                    cell.paragraphs[0].runs[0].font.size = Pt(9)
        else:
            for crit in criterios:
                name = crit.get('criterio')
                if name:
                    row_name = rubric_tbl.add_row().cells
                    row_name[0].merge(row_name[3])
                    _set_cell_bg(row_name[0], 'F1F5F9')
                    row_name[0].paragraphs[0].add_run(f"Critério: {name}").font.bold = True
                
                row = rubric_tbl.add_row().cells
                row[0].text = str(crit.get('em_desenvolvimento', ''))
                row[1].text = str(crit.get('basico', ''))
                row[2].text = str(crit.get('proficiente', ''))
                row[3].text = str(crit.get('avancado', ''))
                for cell in row:
                    _set_cell_margins(cell, top=100, bottom=100, left=100, right=100)
                    if cell.paragraphs and cell.paragraphs[0].runs:
                        cell.paragraphs[0].runs[0].font.size = Pt(9)
        
        doc.add_paragraph()

    # Intervention suggestions
    equivocos = plan_data.get('equivocos_comuns') or []
    if equivocos:
        _add_section_heading(doc, 'Sugestões de Intervenção (Erros Comuns)', hex_color='4C1D95')
        for eq in equivocos:
            erro = eq.get('erro') or eq.get('equivoco') or 'Equívoco conceitual'
            intervencao = eq.get('intervencao') or eq.get('orientacao') or ''
            p = doc.add_paragraph()
            p.add_run("• Erro comum: ").font.bold = True
            p.add_run(erro)
            if intervencao:
                p_int = doc.add_paragraph()
                p_int.paragraph_format.left_indent = Cm(0.5)
                p_int.add_run("Intervenção: ").font.bold = True
                p_int.add_run(intervencao).font.color.rgb = RGBColor(88, 28, 135)

    out = io.BytesIO()
    doc.save(out)
    out.seek(0)
    return out
