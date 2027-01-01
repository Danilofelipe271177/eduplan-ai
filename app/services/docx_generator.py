# -*- coding: utf-8 -*-
"""
Serviço de Exportação DOCX Nativo OpenXML Profissional (python-docx).
Gera arquivos Microsoft Word (.docx) diagramados com cabeçalho oficial, tabelas e caixas temáticas.
"""
import io
from typing import Any, Dict, Optional

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import parse_xml
from docx.oxml.ns import nsdecls
from docx.shared import Cm, Pt, RGBColor

from app.services.plan_fields import as_list as _as_list
from app.services.plan_fields import audit_line_skills as _audit_line_skills
from app.services.plan_fields import derive_componente as _derive_componente
from app.services.plan_fields import normalize_rubrica as _normalize_rubrica
from app.services.plan_fields import resolve_serie_componente as _resolve_serie_componente
from app.services.recursos_catalog import formatar_status_link, recursos_com_status
from bncc_mcp.matriz_edm import linhas_alinhamento_exportacao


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


def _setup_docx_a4(doc, font_size: float = 10.5):
    """Configura documento DOCX com formato A4 e margens padrão."""
    section = doc.sections[0]
    section.page_width = Cm(21.0)
    section.page_height = Cm(29.7)
    section.top_margin = Cm(2.0)
    section.bottom_margin = Cm(2.0)
    section.left_margin = Cm(2.0)
    section.right_margin = Cm(2.0)

    normal_style = doc.styles['Normal']
    normal_style.font.name = 'Calibri'
    normal_style.font.size = Pt(font_size)
    normal_style.font.color.rgb = RGBColor(30, 41, 59)
    normal_style.paragraph_format.line_spacing = 1.15
    normal_style.paragraph_format.space_after = Pt(4)


# Campos aninhados do shape "estágios" (motor pedagógico), mesmos fallbacks
# do PDF (pdf_generator._ESTAGIO_FIELDS): DOCX e PDF leem o mesmo plano.
_ESTAGIO_FIELDS = {
    'objetivos': ('estagio_1_resultados_desejados', 'objetivos_aprendizagem'),
    'materiais_necessarios': ('estagio_3_plano_aprendizagem', 'materiais_necessarios'),
    'preparacao_necessaria': ('estagio_3_plano_aprendizagem', 'preparacao_necessaria'),
    'equivocos_comuns': ('estagio_3_plano_aprendizagem', 'equivocos_comuns'),
}


def _plan_field_list(plan_data: Dict[str, Any], key: str, aliases: tuple = ()) -> list:
    """Lista do plano (chave canônica, aliases ou shape 'estágios'); [] sem dado."""
    for campo in (key, *aliases):
        items = _as_list(plan_data.get(campo))
        if items:
            return items
    pair = _ESTAGIO_FIELDS.get(key)
    if pair:
        container = plan_data.get(pair[0])
        if isinstance(container, dict):
            return _as_list(container.get(pair[1]))
    return []


def _item_text(item: Any) -> str:
    """Texto de um item de lista (string ou dict com texto/descrição)."""
    if isinstance(item, dict):
        for campo in ('texto', 'descricao', 'objetivo', 'material', 'item', 'nome', 'titulo'):
            valor = str(item.get(campo) or '').strip()
            if valor:
                return valor
        return ''
    return str(item or '').strip()


def _add_bullets_section(doc, title: str, items: list):
    """Seção com bullets (materiais/preparação/objetivos); só aparece com dado."""
    textos = [t for t in (_item_text(i) for i in items) if t]
    if not textos:
        return
    _add_section_heading(doc, title)
    for texto in textos:
        p = doc.add_paragraph(style='List Bullet')
        p.paragraph_format.space_after = Pt(2)
        run = p.add_run(texto)
        run.font.size = Pt(10)


def _add_equivocos_section(doc, equivocos: list):
    """Equívocos comuns em caixas âmbar, como na impressão paginada/PDF."""
    cards = []
    for eq in equivocos:
        if isinstance(eq, dict):
            titulo = str(eq.get('equivoco') or eq.get('erro') or eq.get('descricao') or '').strip()
            onde = str(eq.get('onde_abordar') or '').strip()
            estrategias = str(
                eq.get('estrategias') or eq.get('intervencao') or eq.get('orientacao') or ''
            ).strip()
        else:
            titulo, onde, estrategias = str(eq or '').strip(), '', ''
        if titulo or estrategias:
            cards.append((titulo, onde, estrategias))
    if not cards:
        return
    _add_section_heading(doc, 'Equívocos Comuns & Estratégias Pedagógicas', hex_color='B45309')
    for titulo, onde, estrategias in cards:
        tbl = doc.add_table(rows=1, cols=1)
        cell = tbl.rows[0].cells[0]
        cell.width = Cm(17.0)
        _set_cell_bg(cell, 'FFFBEB')
        _set_cell_borders(cell, left=('single', '18', 'F59E0B'))
        _set_cell_margins(cell, top=80, bottom=80, left=140, right=140)
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(1)
        if titulo:
            run = p.add_run(titulo)
            run.font.bold = True
            run.font.size = Pt(9.5)
            run.font.color.rgb = RGBColor(146, 64, 14)
        if onde:
            run_onde = p.add_run(f' (abordar em: {onde})')
            run_onde.font.size = Pt(9)
            run_onde.font.color.rgb = RGBColor(180, 83, 9)
        if estrategias:
            p_est = cell.add_paragraph() if titulo else p
            p_est.paragraph_format.space_after = Pt(1)
            run_label = p_est.add_run('Estratégia: ')
            run_label.font.bold = True
            run_label.font.size = Pt(9.5)
            run_label.font.color.rgb = RGBColor(146, 64, 14)
            run_est = p_est.add_run(estrategias)
            run_est.font.size = Pt(9.5)
        doc.add_paragraph().paragraph_format.space_after = Pt(2)


def _render_rubric_table(doc, rubrica: dict, heading_color: str = '4C1D95'):
    """Renderiza tabela de rubrica analítica no documento."""
    rubrica = _normalize_rubrica(rubrica or {})
    _add_section_heading(doc, 'Rubrica Analítica', hex_color=heading_color)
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


def generate_docx_plan(plan_data: Dict[str, Any]) -> io.BytesIO:
    """Gera um documento Microsoft Word nativo (.docx) estilizado para o plano de aula."""
    doc = Document()

    _setup_docx_a4(doc, font_size=10.5)

    # Coleta de dados
    title = plan_data.get('title') or plan_data.get('tema') or 'Plano de Aula Pedagógico'
    componente = _derive_componente(plan_data)
    serie_comp = _resolve_serie_componente(plan_data)
    auditoria = _audit_line_skills(plan_data, componente)
    duracao = plan_data.get('duration') or plan_data.get('duracao') or '2 Aulas (100 min)'
    metodologia = plan_data.get('methodology') or 'Investigativa / Problematizadora'
    visao_geral = plan_data.get('visao_geral') or ''
    objetivos = _plan_field_list(plan_data, 'objetivos', aliases=('objetivos_aprendizagem',))
    habilidades = plan_data.get('skills') or plan_data.get('habilidades') or []
    materiais = _plan_field_list(plan_data, 'materiais_necessarios', aliases=('materiais',))
    recursos = recursos_com_status(plan_data.get('recursos_digitais') or [])
    preparacao = _plan_field_list(plan_data, 'preparacao_necessaria', aliases=('preparacao',))
    equivocos = _plan_field_list(plan_data, 'equivocos_comuns', aliases=('equivocos',))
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

    if plan_data.get('dua_ativo'):
        # Selo do toggle DUA: registra como o plano foi gerado.
        p_dua = cell.add_paragraph()
        p_dua.paragraph_format.space_before = Pt(4)
        p_dua.paragraph_format.space_after = Pt(0)
        run_dua = p_dua.add_run('DUA ATIVO')
        run_dua.font.size = Pt(9)
        run_dua.font.bold = True
        run_dua.font.color.rgb = RGBColor(0, 184, 122)

    if auditoria:
        p_aud = cell.add_paragraph()
        p_aud.paragraph_format.space_before = Pt(2)
        p_aud.paragraph_format.space_after = Pt(0)
        run_aud = p_aud.add_run(auditoria)
        run_aud.font.size = Pt(9)
        run_aud.font.color.rgb = RGBColor(224, 231, 255)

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

    # Fase 4 MEC: alinhamento recalculado da camada (só nas 109).
    _matriz_linhas = linhas_alinhamento_exportacao(habilidades)
    if _matriz_linhas:
        _add_section_heading(doc, 'Alinhamento — Matriz EDM (MEC/SEB, dez/2026)')
        for _linha in _matriz_linhas[1:]:
            _p = doc.add_paragraph(style='List Bullet')
            _r = _p.add_run(_linha)
            _r.font.size = Pt(9.5)

    # Ordem espelhada da impressão paginada/PDF: Materiais → Recursos →
    # Preparação → Equívocos → Objetivos → Sequência Didática.
    _add_bullets_section(doc, 'Materiais Necessários', materiais)

    if recursos:
        _add_section_heading(doc, 'Recursos Digitais & Sugestões')
        for r in recursos:
            if not isinstance(r, dict):
                r = {'titulo': str(r)}
            titulo = r.get('titulo') or r.get('id') or 'Recurso'
            tipo = str(r.get('tipo') or '').strip()
            url = str(r.get('url') or '').strip()
            descricao = str(r.get('descricao') or '').strip()
            dica_prof = str(r.get('dica_professor') or '').strip()
            dica_aluno = str(r.get('dica_aluno') or '').strip()
            fonte = str(r.get('fonte') or '').strip()

            p_recurso = doc.add_paragraph()
            p_recurso.paragraph_format.space_before = Pt(6)
            p_recurso.paragraph_format.space_after = Pt(1)
            r_titulo = p_recurso.add_run(str(titulo))
            r_titulo.font.bold = True
            r_titulo.font.size = Pt(10.5)
            r_titulo.font.color.rgb = RGBColor(55, 48, 163)
            if tipo:
                r_tipo = p_recurso.add_run(f'  [{tipo}]')
                r_tipo.font.size = Pt(9)
                r_tipo.font.color.rgb = RGBColor(100, 116, 139)
            if url:
                p_url = doc.add_paragraph()
                p_url.paragraph_format.space_after = Pt(1)
                r_url = p_url.add_run(url)
                r_url.font.size = Pt(9)
                r_url.font.color.rgb = RGBColor(37, 99, 235)
            if descricao:
                p_desc = doc.add_paragraph()
                p_desc.paragraph_format.line_spacing = 1.15
                p_desc.paragraph_format.space_after = Pt(1)
                r_desc = p_desc.add_run(descricao)
                r_desc.font.size = Pt(9.5)
            if dica_prof:
                p_dp = doc.add_paragraph()
                p_dp.paragraph_format.space_after = Pt(1)
                r_dpl = p_dp.add_run('Dica para o professor: ')
                r_dpl.font.bold = True
                r_dpl.font.size = Pt(9)
                r_dpl.font.color.rgb = RGBColor(30, 58, 138)
                r_dpt = p_dp.add_run(dica_prof)
                r_dpt.font.size = Pt(9)
            if dica_aluno:
                p_da = doc.add_paragraph()
                p_da.paragraph_format.space_after = Pt(1)
                r_dal = p_da.add_run('Dica para o aluno: ')
                r_dal.font.bold = True
                r_dal.font.size = Pt(9)
                r_dal.font.color.rgb = RGBColor(6, 95, 70)
                r_dat = p_da.add_run(dica_aluno)
                r_dat.font.size = Pt(9)
            if fonte:
                p_fonte = doc.add_paragraph()
                p_fonte.paragraph_format.space_after = Pt(1)
                estado = formatar_status_link(r)
                r_fonte = p_fonte.add_run(f'Fonte: {fonte}' + (f' · {estado}' if estado else ''))
                r_fonte.font.size = Pt(8.5)
                r_fonte.font.color.rgb = RGBColor(100, 116, 139)
            if r.get('link_substituido_em'):
                p_sub = doc.add_paragraph()
                p_sub.paragraph_format.space_after = Pt(1)
                r_sub = p_sub.add_run('Link anterior saiu do ar. Um recurso equivalente entrou no lugar — o plano continua o mesmo.')
                r_sub.font.size = Pt(8.5)
                r_sub.font.color.rgb = RGBColor(146, 64, 14)

    _add_bullets_section(doc, 'Preparação Prévia', preparacao)
    _add_equivocos_section(doc, equivocos)
    _add_bullets_section(doc, 'Objetivos de Aprendizagem', objetivos)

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
            _render_rubric_table(doc, rubrica, heading_color='3730A3')

    out = io.BytesIO()
    doc.save(out)
    out.seek(0)
    return out


def generate_student_worksheet_docx(plan_data: Dict[str, Any]) -> io.BytesIO:
    """Gera um documento DOCX com formato de Ficha do Aluno."""
    doc = Document()

    _setup_docx_a4(doc, font_size=11)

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

    recursos = recursos_com_status(plan_data.get('recursos_digitais') or [])
    if recursos:
        _add_section_heading(doc, 'Recursos para acompanhar a aula', hex_color='14532D')
        for r in recursos:
            if not isinstance(r, dict):
                r = {'titulo': str(r)}
            titulo = r.get('titulo') or r.get('id') or 'Recurso'
            url = str(r.get('url') or '').strip()
            dica_aluno = str(r.get('dica_aluno') or '').strip()

            p_recurso = doc.add_paragraph()
            p_recurso.paragraph_format.space_after = Pt(1)
            r_titulo = p_recurso.add_run(f'• {titulo}')
            r_titulo.font.bold = True
            r_titulo.font.size = Pt(11)
            if url:
                r_url = p_recurso.add_run(f' — {url}')
                r_url.font.size = Pt(10)
                r_url.font.color.rgb = RGBColor(22, 101, 52)
            if dica_aluno:
                p_dica = doc.add_paragraph()
                p_dica.paragraph_format.left_indent = Cm(0.5)
                p_dica.paragraph_format.space_after = Pt(4)
                r_dica_label = p_dica.add_run('Dica: ')
                r_dica_label.font.bold = True
                r_dica_label.font.size = Pt(10)
                r_dica_texto = p_dica.add_run(dica_aluno)
                r_dica_texto.font.size = Pt(10)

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

    _setup_docx_a4(doc, font_size=10.5)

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

    materiais = [t for t in (_item_text(m) for m in _as_list(
        plan_data.get('materiais_necessarios'))) if t]
    if materiais:
        p_mat = doc.add_paragraph()
        p_mat.add_run("Materiais Necessários: ").font.bold = True
        p_mat.add_run(", ".join(materiais))

    recursos = recursos_com_status(plan_data.get('recursos_digitais') or [])
    if recursos:
        _add_section_heading(doc, 'Recursos e Ferramentas Sugeridas', hex_color='4C1D95')
        for r in recursos:
            if not isinstance(r, dict):
                r = {'titulo': str(r)}
            titulo = r.get('titulo') or r.get('id') or 'Recurso'
            tipo = str(r.get('tipo') or '').strip()
            url = str(r.get('url') or '').strip()
            dica_prof = str(r.get('dica_professor') or '').strip()

            p_recurso = doc.add_paragraph()
            p_recurso.paragraph_format.space_after = Pt(1)
            r_titulo = p_recurso.add_run(f'• {titulo}')
            r_titulo.font.bold = True
            r_titulo.font.size = Pt(10.5)
            if tipo:
                r_tipo = p_recurso.add_run(f'  [{tipo}]')
                r_tipo.font.size = Pt(9)
                r_tipo.font.color.rgb = RGBColor(109, 40, 217)
            if url:
                r_url = p_recurso.add_run(f' — {url}')
                r_url.font.size = Pt(9.5)
                r_url.font.color.rgb = RGBColor(91, 33, 182)
            if dica_prof:
                p_dica = doc.add_paragraph()
                p_dica.paragraph_format.left_indent = Cm(0.5)
                p_dica.paragraph_format.space_after = Pt(4)
                r_dica_label = p_dica.add_run('Dica para o professor: ')
                r_dica_label.font.bold = True
                r_dica_label.font.size = Pt(9.5)
                r_dica_label.font.color.rgb = RGBColor(76, 29, 149)
                r_dica_texto = p_dica.add_run(dica_prof)
                r_dica_texto.font.size = Pt(9.5)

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
        _render_rubric_table(doc, rubrica, heading_color='4C1D95')

        doc.add_paragraph()

    # Intervention suggestions
    equivocos = plan_data.get('equivocos_comuns') or []
    if equivocos:
        _add_section_heading(doc, 'Sugestões de Intervenção (Erros Comuns)', hex_color='4C1D95')
        for eq in equivocos:
            if not isinstance(eq, dict):
                eq = {'erro': str(eq)}
            erro = eq.get('erro') or eq.get('equivoco') or 'Equívoco conceitual'
            intervencao = (eq.get('intervencao') or eq.get('orientacao')
                           or eq.get('estrategias') or '')
            onde = str(eq.get('onde_abordar') or '').strip()
            p = doc.add_paragraph()
            p.add_run("• Erro comum: ").font.bold = True
            p.add_run(erro)
            if onde:
                p.add_run(f' (abordar em: {onde})')
            if intervencao:
                p_int = doc.add_paragraph()
                p_int.paragraph_format.left_indent = Cm(0.5)
                p_int.add_run("Intervenção: ").font.bold = True
                p_int.add_run(intervencao).font.color.rgb = RGBColor(88, 28, 135)

    out = io.BytesIO()
    doc.save(out)
    out.seek(0)
    return out


# ---------------------------------------------------------------------------
# Exportação DOCX de materiais didáticos
# ---------------------------------------------------------------------------

_MATERIAL_PLACEHOLDER = 'Conteúdo não informado'


def _add_material_header(doc, data: Dict[str, Any], badge_label: str = 'MATERIAL DIDÁTICO'):
    """Cabeçalho oficial índigo + título do material + metadados (tema, BNCC, nível)."""
    data = data if isinstance(data, dict) else {}
    title = data.get('title') or data.get('theme') or data.get('tema') or 'Material Didático'
    tema = data.get('theme') or data.get('tema') or title or '—'
    bncc = (data.get('bncc_code') or data.get('bncc') or data.get('codigo_bncc')
            or data.get('codigo') or 'Geral')
    nivel = (data.get('level') or data.get('nivel') or data.get('education_level')
             or data.get('target_grade') or '—')

    header_tbl = doc.add_table(rows=1, cols=1)
    header_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = header_tbl.rows[0].cells[0]
    cell.width = Cm(17.0)
    _set_cell_bg(cell, '3730A3')
    _set_cell_margins(cell, top=200, bottom=200, left=240, right=240)

    p_badge = cell.paragraphs[0]
    p_badge.paragraph_format.space_after = Pt(2)
    run_badge = p_badge.add_run(f'EDUPLAN AI • {badge_label}')
    run_badge.font.size = Pt(8.5)
    run_badge.font.bold = True
    run_badge.font.color.rgb = RGBColor(165, 180, 252)

    p_title = cell.add_paragraph()
    p_title.paragraph_format.space_after = Pt(4)
    run_title = p_title.add_run(str(title))
    run_title.font.size = Pt(14)
    run_title.font.bold = True
    run_title.font.color.rgb = RGBColor(255, 255, 255)

    p_meta = cell.add_paragraph()
    p_meta.paragraph_format.space_after = Pt(0)
    run_meta = p_meta.add_run(f'Tema: {tema} | BNCC: {bncc} | Nível: {nivel}')
    run_meta.font.size = Pt(9)
    run_meta.font.color.rgb = RGBColor(224, 231, 255)

    doc.add_paragraph()


def _add_material_footer(doc):
    """Rodapé padrão dos materiais didáticos."""
    doc.add_paragraph()
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run('EduPlan AI — Material Didático')
    run.font.size = Pt(8.5)
    run.font.italic = True
    run.font.color.rgb = RGBColor(113, 128, 150)


def _render_exercises_docx(doc, data: Dict[str, Any]):
    """Renderiza lista de exercícios: questões numeradas, alternativas a-d e gabarito."""
    _setup_docx_a4(doc)
    data = data if isinstance(data, dict) else {}
    _add_material_header(doc, data, badge_label='LISTA DE EXERCÍCIOS')

    instructions = data.get('instructions') or data.get('instrucoes') or ''
    if instructions:
        p_inst = doc.add_paragraph()
        r_inst_label = p_inst.add_run('Instruções: ')
        r_inst_label.font.bold = True
        r_inst_label.font.size = Pt(10)
        r_inst_text = p_inst.add_run(str(instructions))
        r_inst_text.font.size = Pt(10)

    questions = _as_list(data.get('questions') or data.get('questoes'))
    normalized = []
    for q in questions:
        if isinstance(q, dict):
            normalized.append(q)
        else:
            normalized.append({'statement': str(q)})
    questions = normalized

    _add_section_heading(doc, 'Questões', hex_color='3730A3')
    if not questions:
        doc.add_paragraph(_MATERIAL_PLACEHOLDER)
    else:
        for idx, q in enumerate(questions, 1):
            number = q.get('number') or q.get('numero') or idx
            statement = (q.get('statement') or q.get('enunciado') or q.get('question')
                         or q.get('texto') or '')

            p_q = doc.add_paragraph()
            p_q.paragraph_format.space_before = Pt(8)
            p_q.paragraph_format.space_after = Pt(2)
            r_q = p_q.add_run(f'Questão {number}. {statement}' if statement else f'Questão {number}.')
            r_q.font.bold = True
            r_q.font.size = Pt(10.5)

            options = _as_list(q.get('options') or q.get('alternativas'))
            for o_idx, opt in enumerate(options):
                if isinstance(opt, dict):
                    letter = opt.get('letter') or opt.get('letra') or chr(97 + o_idx)
                    text = (opt.get('text') or opt.get('texto') or opt.get('option')
                            or opt.get('content') or '')
                else:
                    letter = chr(97 + o_idx)
                    text = str(opt)
                p_opt = doc.add_paragraph()
                p_opt.paragraph_format.left_indent = Cm(0.75)
                p_opt.paragraph_format.space_after = Pt(1)
                r_opt = p_opt.add_run(f'{letter}) {text}')
                r_opt.font.size = Pt(10)

    _add_section_heading(doc, 'Gabarito Comentado', hex_color='3730A3')
    if not questions:
        doc.add_paragraph(_MATERIAL_PLACEHOLDER)
    else:
        for idx, q in enumerate(questions, 1):
            number = q.get('number') or q.get('numero') or idx
            answer = (q.get('correct_answer') or q.get('answer') or q.get('resposta')
                      or q.get('gabarito') or q.get('expected_criteria') or '')
            explanation = (q.get('explanation') or q.get('explicacao')
                           or q.get('comment') or q.get('comentario') or '')
            p_g = doc.add_paragraph()
            p_g.paragraph_format.space_after = Pt(2)
            r_g = p_g.add_run(f'Questão {number}: {answer}' if answer else f'Questão {number}:')
            r_g.font.bold = True
            r_g.font.size = Pt(10)
            if explanation:
                r_e = p_g.add_run(f' — {explanation}')
                r_e.font.size = Pt(10)

    _add_material_footer(doc)


def _render_summary_docx(doc, data: Dict[str, Any]):
    """Renderiza resumo: visão geral, conceitos-chave, mapa mental e dicas de estudo."""
    _setup_docx_a4(doc)
    data = data if isinstance(data, dict) else {}
    _add_material_header(doc, data, badge_label='RESUMO DE CONTEÚDO')

    overview = (data.get('overview') or data.get('visao_geral') or data.get('resumo')
                or data.get('summary') or '')
    _add_section_heading(doc, 'Visão Geral', hex_color='3730A3')
    if overview:
        p_ov = doc.add_paragraph()
        p_ov.paragraph_format.line_spacing = 1.2
        r_ov = p_ov.add_run(str(overview))
        r_ov.font.size = Pt(10)
    else:
        doc.add_paragraph(_MATERIAL_PLACEHOLDER)

    concepts = _as_list(data.get('core_concepts') or data.get('conceitos')
                        or data.get('conceitos_chave') or data.get('key_concepts'))
    _add_section_heading(doc, 'Conceitos-chave', hex_color='3730A3')
    if not concepts:
        doc.add_paragraph(_MATERIAL_PLACEHOLDER)
    else:
        for c in concepts:
            if isinstance(c, dict):
                term = (c.get('topic') or c.get('termo') or c.get('term')
                        or c.get('conceito') or c.get('titulo') or '')
                definition = (c.get('content') or c.get('definicao') or c.get('definition')
                              or c.get('descricao') or c.get('description') or '')
            else:
                term, definition = str(c), ''
            p_c = doc.add_paragraph()
            p_c.paragraph_format.space_after = Pt(2)
            if term:
                r_t = p_c.add_run(str(term))
                r_t.font.bold = True
                r_t.font.size = Pt(10)
            if definition:
                r_d = p_c.add_run(f': {definition}' if term else str(definition))
                r_d.font.size = Pt(10)

    mind_map = _as_list(data.get('mind_map_structure') or data.get('mapa_mental')
                        or data.get('mind_map'))
    _add_section_heading(doc, 'Mapa Mental', hex_color='3730A3')
    if not mind_map:
        doc.add_paragraph(_MATERIAL_PLACEHOLDER)
    else:
        box_tbl = doc.add_table(rows=1, cols=1)
        box_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
        box_cell = box_tbl.rows[0].cells[0]
        box_cell.width = Cm(17.0)
        _set_cell_bg(box_cell, 'F8FAFC')
        _set_cell_borders(box_cell, left=('single', '18', '3730A3'))
        _set_cell_margins(box_cell, top=100, bottom=100, left=180, right=180)
        first = True
        for line in mind_map:
            p_m = box_cell.paragraphs[0] if first else box_cell.add_paragraph()
            first = False
            p_m.paragraph_format.space_after = Pt(1)
            p_m.paragraph_format.left_indent = Cm(0.25)
            r_m = p_m.add_run(str(line))
            r_m.font.name = 'Consolas'
            r_m.font.size = Pt(9)
            r_m.font.color.rgb = RGBColor(30, 41, 59)

    tips = _as_list(data.get('quick_tips') or data.get('dicas') or data.get('tips')
                    or data.get('dicas_estudo'))
    _add_section_heading(doc, 'Dicas de Estudo', hex_color='3730A3')
    if not tips:
        doc.add_paragraph(_MATERIAL_PLACEHOLDER)
    else:
        for tip in tips:
            if isinstance(tip, dict):
                tip_text = tip.get('tip') or tip.get('dica') or tip.get('text') or tip.get('texto') or ''
            else:
                tip_text = str(tip)
            doc.add_paragraph(str(tip_text), style='List Bullet')

    _add_material_footer(doc)


def _render_lesson_script_docx(doc, data: Dict[str, Any]):
    """Renderiza roteiro de aula: objetivo, materiais, cronograma em tabela e avaliação."""
    _setup_docx_a4(doc)
    data = data if isinstance(data, dict) else {}
    _add_material_header(doc, data, badge_label='ROTEIRO DE AULA')

    objective = (data.get('objectives') or data.get('objetivo') or data.get('objective')
                 or data.get('goal') or '')
    _add_section_heading(doc, 'Objetivo', hex_color='3730A3')
    if objective:
        doc.add_paragraph(str(objective))
    else:
        doc.add_paragraph(_MATERIAL_PLACEHOLDER)

    materials = _as_list(data.get('materials') or data.get('materiais')
                         or data.get('materiais_necessarios'))
    _add_section_heading(doc, 'Materiais', hex_color='3730A3')
    if not materials:
        doc.add_paragraph(_MATERIAL_PLACEHOLDER)
    else:
        for m in materials:
            if isinstance(m, dict):
                m_text = m.get('item') or m.get('material') or m.get('nome') or m.get('text') or ''
            else:
                m_text = str(m)
            doc.add_paragraph(str(m_text), style='List Bullet')

    timeline = _as_list(data.get('timeline') or data.get('cronograma')
                        or data.get('steps') or data.get('etapas'))
    _add_section_heading(doc, 'Cronograma', hex_color='3730A3')
    if not timeline:
        doc.add_paragraph(_MATERIAL_PLACEHOLDER)
    else:
        crono_tbl = doc.add_table(rows=1, cols=3)
        crono_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
        crono_tbl.style = 'Table Grid'
        hdr_cells = crono_tbl.rows[0].cells
        for i, text in enumerate(['Tempo', 'Ação do professor', 'Atividade do aluno']):
            _set_cell_bg(hdr_cells[i], '3730A3')
            _set_cell_margins(hdr_cells[i], top=100, bottom=100, left=100, right=100)
            p_h = hdr_cells[i].paragraphs[0]
            p_h.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r_h = p_h.add_run(text)
            r_h.font.bold = True
            r_h.font.size = Pt(10)
            r_h.font.color.rgb = RGBColor(255, 255, 255)
        for step in timeline:
            if not isinstance(step, dict):
                step = {'time': '', 'teacher_actions': '', 'student_actions': str(step)}
            time = step.get('time') or step.get('tempo') or step.get('duracao') or '—'
            teacher = (step.get('teacher_actions') or step.get('acao_professor')
                       or step.get('teacher') or step.get('professor') or '—')
            student = (step.get('student_actions') or step.get('atividade_aluno')
                       or step.get('student') or step.get('aluno') or '—')
            row = crono_tbl.add_row().cells
            row[0].text = str(time)
            row[1].text = str(teacher)
            row[2].text = str(student)
            for cell in row:
                _set_cell_margins(cell, top=100, bottom=100, left=100, right=100)
                if cell.paragraphs and cell.paragraphs[0].runs:
                    cell.paragraphs[0].runs[0].font.size = Pt(9.5)

    assessment = (data.get('assessment') or data.get('avaliacao')
                  or data.get('avaliacao_formativa') or '')
    if isinstance(assessment, dict):
        assessment = assessment.get('descricao') or assessment.get('description') or assessment.get('texto') or ''
    _add_section_heading(doc, 'Avaliação Formativa', hex_color='3730A3')
    if assessment:
        doc.add_paragraph(str(assessment))
    else:
        doc.add_paragraph(_MATERIAL_PLACEHOLDER)

    _add_material_footer(doc)


def _render_presentation_docx(doc, data: Dict[str, Any]):
    """Renderiza apresentação: um bloco por slide com bullets e notas do orador."""
    _setup_docx_a4(doc)
    data = data if isinstance(data, dict) else {}
    _add_material_header(doc, data, badge_label='APRESENTAÇÃO')

    slides = _as_list(data.get('slides') or data.get('apresentacao'))
    if not slides:
        doc.add_paragraph(_MATERIAL_PLACEHOLDER)
    else:
        for idx, s in enumerate(slides, 1):
            if not isinstance(s, dict):
                s = {'title': str(s)}
            number = s.get('slide_number') or s.get('number') or s.get('numero') or idx
            title = s.get('title') or s.get('titulo') or ''
            subtitle = s.get('subtitle') or s.get('subtitulo') or ''
            bullets = _as_list(s.get('bullets') or s.get('topicos') or s.get('points'))
            notes = (s.get('speaker_notes') or s.get('notas') or s.get('notes')
                     or s.get('orador') or '')

            heading_text = f'Slide {number}: {title}' if title else f'Slide {number}'
            _add_section_heading(doc, heading_text, hex_color='3730A3')

            if subtitle:
                p_sub = doc.add_paragraph()
                r_sub = p_sub.add_run(str(subtitle))
                r_sub.font.size = Pt(10)
                r_sub.font.italic = True
                r_sub.font.color.rgb = RGBColor(71, 85, 105)

            if not bullets:
                doc.add_paragraph(_MATERIAL_PLACEHOLDER)
            else:
                for b in bullets:
                    if isinstance(b, dict):
                        b_text = b.get('text') or b.get('texto') or b.get('point') or ''
                    else:
                        b_text = str(b)
                    doc.add_paragraph(str(b_text), style='List Bullet')

            if notes:
                p_notes = doc.add_paragraph()
                p_notes.paragraph_format.left_indent = Cm(0.5)
                p_notes.paragraph_format.space_before = Pt(2)
                r_label = p_notes.add_run('Notas do orador: ')
                r_label.font.size = Pt(9)
                r_label.font.italic = True
                r_label.font.color.rgb = RGBColor(107, 114, 128)
                r_text = p_notes.add_run(str(notes))
                r_text.font.size = Pt(9)
                r_text.font.italic = True
                r_text.font.color.rgb = RGBColor(107, 114, 128)

    _add_material_footer(doc)


def generate_material_docx(material_data: Dict[str, Any]) -> io.BytesIO:
    """Gera um documento DOCX para o material didático conforme o seu tipo.

    Tipos suportados: 'exercises', 'summary', 'lesson_script' e 'presentation'.
    Tipos desconhecidos usam o renderizador de exercícios como fallback.
    """
    data = material_data if isinstance(material_data, dict) else {}
    raw_type = str(data.get('type') or '').strip().lower().replace('-', '_').replace(' ', '_')

    doc = Document()
    if raw_type in ('exercises', 'exercicio', 'exercicios', 'lista_exercicios',
                    'lista_de_exercicios', 'questions', 'questoes'):
        _render_exercises_docx(doc, data)
    elif raw_type in ('summary', 'resumo', 'overview'):
        _render_summary_docx(doc, data)
    elif raw_type in ('lesson_script', 'lesson_plan', 'lesson', 'roteiro', 'roteiro_aula',
                      'roteiro_de_aula', 'script', 'plano_aula'):
        _render_lesson_script_docx(doc, data)
    elif raw_type in ('presentation', 'apresentacao', 'apresentação', 'slides', 'slide'):
        _render_presentation_docx(doc, data)
    else:
        _render_exercises_docx(doc, data)

    out = io.BytesIO()
    doc.save(out)
    out.seek(0)
    return out
