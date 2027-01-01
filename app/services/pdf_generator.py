# -*- coding: utf-8 -*-
"""
Geração de PDF do plano de aula com reportlab (Platypus).

Sucessor moderno do html2pdf client-side: o PDF nasce vetorial (texto pesquisável,
links clicáveis, bookmarks, numeração "Página X de Y", metadata) em vez de uma
foto do DOM renderizada em canvas.

O cabeçalho (série/componente, linha de auditoria `Habilidades: ... — ...`) usa
as MESMAS funções do DOCX (app.services.plan_fields), garantindo paridade total
entre os dois formatos de impressão.
"""
import io
import logging
import re
from typing import Any, Dict, List, Optional
from xml.sax.saxutils import escape as _xml_escape

from reportlab.lib.colors import HexColor, white
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas as pdf_canvas
from reportlab.platypus import (
    Flowable,
    KeepTogether,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)

from app.services.plan_fields import (
    as_list,
    audit_line_skills,
    derive_componente,
    normalize_rubrica,
    plan_skills,
    resolve_serie_componente,
)
from app.services.recursos_catalog import formatar_status_link, recursos_com_status
from bncc_mcp.matriz_edm import linhas_alinhamento_exportacao

logger = logging.getLogger("eduplan-ai.pdf")

# ── Tokens de design (mesma família visual do app: indigo/escuro + slate) ─────
PAGE_W, PAGE_H = A4
MARGIN_X = 16 * mm
MARGIN_TOP = 20 * mm
MARGIN_BOTTOM = 18 * mm
CONTENT_W = PAGE_W - 2 * MARGIN_X

INK = HexColor('#0F1419')
BODY = HexColor('#1E293B')
MUTED = HexColor('#64748B')
BORDER = HexColor('#E2E8F0')
SLATE_BG = HexColor('#F8FAFC')

PRIMARY = HexColor('#4F46E5')
PRIMARY_DARK = HexColor('#312E81')
PRIMARY_SOFT = HexColor('#EEF2FF')
HEADER_BG = HexColor('#1E1B4B')
HEADER_META = HexColor('#E0E7FF')
HEADER_BADGE = HexColor('#A5B4FC')

AMBER_BG = HexColor('#FFFBEB')
AMBER_BORDER = HexColor('#FDE68A')
AMBER_INK = HexColor('#92400E')

GREEN_BG = HexColor('#ECFDF5')
GREEN_BORDER = HexColor('#A7F3D0')
GREEN_INK = HexColor('#065F46')

LINK_BLUE = HexColor('#2563EB')

RUBRIC_LEVELS = (
    ('Em Desenvolvimento', HexColor('#FEE2E2'), HexColor('#B91C1C')),
    ('Básico', HexColor('#FEF9C3'), HexColor('#A16207')),
    ('Proficiente', HexColor('#DCFCE7'), HexColor('#15803D')),
    ('Avançado', HexColor('#DBEAFE'), HexColor('#1D4ED8')),
)

# ── Estilos ──────────────────────────────────────────────────────────────────
def _style(name, **kw):
    base = dict(
        fontName='Helvetica',
        fontSize=9.5,
        leading=13.5,
        textColor=BODY,
        wordWrap='LTR',
        splitLongWords=1,
        spaceAfter=0,
        spaceBefore=0,
    )
    base.update(kw)
    return ParagraphStyle(name, **base)


S = {
    'title': _style('PdfTitle', fontName='Helvetica-Bold', fontSize=17, leading=20,
                    textColor=white),
    'badge': _style('PdfBadge', fontName='Helvetica-Bold', fontSize=7.5, leading=10,
                    textColor=HEADER_BADGE),
    'meta': _style('PdfMeta', fontSize=8.5, leading=12, textColor=HEADER_META),
    'meta_small': _style('PdfMetaSmall', fontSize=8, leading=11, textColor=HEADER_BADGE),
    'pill': _style('PdfPill', fontName='Helvetica-Bold', fontSize=7, leading=9,
                   textColor=HexColor('#C7D2FE'), alignment=TA_CENTER),
    'section': _style('PdfSection', fontName='Helvetica-Bold', fontSize=10.5, leading=13,
                      textColor=INK),
    'body': _style('PdfBody', alignment=TA_JUSTIFY),
    'body_left': _style('PdfBodyLeft', alignment=TA_LEFT),
    'bullet': _style('PdfBullet', leftIndent=11, bulletIndent=1, spaceAfter=3),
    'small': _style('PdfSmall', fontSize=8.5, leading=12, textColor=MUTED),
    'label': _style('PdfLabel', fontName='Helvetica-Bold', fontSize=9, leading=12,
                    textColor=INK),
    'code': _style('PdfCode', fontName='Courier-Bold', fontSize=8.5, leading=11,
                   textColor=HexColor('#4338CA'), alignment=TA_CENTER),
    'activity_title': _style('PdfActivityTitle', fontName='Helvetica-Bold', fontSize=10,
                             leading=13, textColor=HexColor('#3730A3')),
    'badge_num': _style('PdfBadgeNum', fontName='Helvetica-Bold', fontSize=8.5, leading=11,
                        textColor=white, alignment=TA_CENTER),
    'box_amber': _style('PdfBoxAmber', fontSize=8.5, leading=12, textColor=AMBER_INK,
                        alignment=TA_JUSTIFY),
    'box_green': _style('PdfBoxGreen', fontSize=8.5, leading=12, textColor=GREEN_INK,
                        alignment=TA_JUSTIFY),
    'assess': _style('PdfAssess', fontSize=9, leading=13, textColor=BODY,
                     alignment=TA_JUSTIFY),
    'sign_label': _style('PdfSignLabel', fontName='Helvetica-Bold', fontSize=8.5,
                         leading=11, textColor=HexColor('#475569'), alignment=TA_CENTER),
    'sign_sub': _style('PdfSignSub', fontSize=7.5, leading=10, textColor=MUTED,
                       alignment=TA_CENTER),
    'rubric_head': _style('PdfRubricHead', fontName='Helvetica-Bold', fontSize=8,
                          leading=10, alignment=TA_CENTER),
    'rubric_cell': _style('PdfRubricCell', fontSize=7.5, leading=9.5, alignment=TA_LEFT),
    'rubric_crit': _style('PdfRubricCrit', fontName='Helvetica-Bold', fontSize=8,
                          leading=10, textColor=HexColor('#334155')),
    'box_label': _style('PdfBoxLabel', fontName='Helvetica-Bold', fontSize=7.5,
                        leading=10, textColor=HexColor('#4338CA')),
}


# ── Texto: sanitização WinAnsi + escape XML ──────────────────────────────────
_CONTROL_RE = re.compile(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]')
# Código de habilidade BNCC/EQN no padrão EF07CI01, EM01MA02, BR01AR01...
_CODE_RE = re.compile(r'^[A-Za-z]{2}\d{2}[A-Za-z]{2}\d{2}$')


def _clean(value: Any) -> str:
    """Texto seguro para as fontes base-14 (WinAnsi/cp1252) do reportlab.

    Remove controles e descarta caracteres fora de cp1252 (ex.: emoji), que
    virariam '?' impressos. Acentuação, º/ª, travessão (U+2014) e • são
    preservados.
    """
    if value is None:
        return ''
    text = str(value).replace('\u00a0', ' ').replace('\u202f', ' ')
    text = _CONTROL_RE.sub('', text)
    return text.encode('cp1252', 'ignore').decode('cp1252')


def _esc(value: Any) -> str:
    return _xml_escape(_clean(value))


def _para(text: Any, style: ParagraphStyle, **kw) -> Optional[Paragraph]:
    """Paragraph a partir de texto simples (preserva quebras de linha simples)."""
    cleaned = _clean(text)
    if not cleaned.strip():
        return None
    html = '<br/>'.join(_xml_escape(line) for line in cleaned.split('\n'))
    return Paragraph(html, style, **kw)


def _bullet(text: Any, style: ParagraphStyle = None) -> Optional[Paragraph]:
    return _para(text, style or S['bullet'], bulletText='\u2022')


def _rich_para(html: str, style: ParagraphStyle) -> Paragraph:
    return Paragraph(html, style)


# ── Flowable: bookmark/outline de seção ──────────────────────────────────────
class _Bookmark(Flowable):
    """Registra âncora + entrada de outline no ponto exato em que é desenhado."""

    def __init__(self, title: str, key: str, level: int = 0):
        Flowable.__init__(self)
        self.title = _clean(title)[:110] or 'Seção'
        self.key = key
        self.level = level
        self.width = 0
        self.height = 0

    def wrap(self, availWidth, availHeight):
        return 0, 0

    def draw(self):
        self.canv.bookmarkPage(self.key)
        try:
            self.canv.addOutlineEntry(self.title, self.key, level=self.level, closed=False)
        except Exception as exc:
            logger.debug("entrada de sumário do PDF falhou; seguindo sem ela: %s", exc)


# ── Canvas com rodapé "Página X de Y" + cabeçalho nas páginas seguintes ─────
def _make_canvas(maker_title: str):
    """Canvas que numera as páginas ao final (Página X de Y) e assina o rodapé."""

    class _NumberedCanvas(pdf_canvas.Canvas):
        def __init__(self, *args, **kwargs):
            pdf_canvas.Canvas.__init__(self, *args, **kwargs)
            self._saved_states: List[dict] = []
            self.setTitle(maker_title)
            self.setAuthor('EduPlan AI')
            self.setSubject('Plano de Aula \u2014 BNCC / Diretrizes RN')
            self.setCreator('EduPlan AI (reportlab)')

        def showPage(self):
            self._saved_states.append(dict(self.__dict__))
            self._startPage()

        def save(self):
            total = len(self._saved_states)
            for state in self._saved_states:
                self.__dict__.update(state)
                if self._pageNumber > 1:
                    self._later_header()
                self._footer(total)
                pdf_canvas.Canvas.showPage(self)
            pdf_canvas.Canvas.save(self)

        def _later_header(self):
            y = PAGE_H - 10 * mm
            self.saveState()
            self.setFillColor(INK)
            self.setFont('Helvetica-Bold', 7.5)
            self.drawString(MARGIN_X, y, _clean(maker_title)[:82])
            self.setFillColor(MUTED)
            self.setFont('Helvetica', 7.5)
            self.drawRightString(PAGE_W - MARGIN_X, y, 'Plano de Aula \u2022 BNCC')
            self.setStrokeColor(BORDER)
            self.setLineWidth(0.5)
            self.line(MARGIN_X, y - 3.2 * mm, PAGE_W - MARGIN_X, y - 3.2 * mm)
            self.restoreState()

        def _footer(self, total: int):
            rule_y = 11 * mm
            self.saveState()
            self.setStrokeColor(BORDER)
            self.setLineWidth(0.5)
            self.line(MARGIN_X, rule_y, PAGE_W - MARGIN_X, rule_y)
            self.setFillColor(MUTED)
            self.setFont('Helvetica', 7)
            left = f'EduPlan AI \u2022 {_clean(maker_title)[:70]}'
            self.drawString(MARGIN_X, rule_y - 4.2 * mm, left)
            self.setFont('Helvetica', 7)
            page_no = self._pageNumber
            self.drawRightString(
                PAGE_W - MARGIN_X, rule_y - 4.2 * mm,
                f'P\u00e1gina {page_no} de {total}',
            )
            self.restoreState()

    return _NumberedCanvas


# ── Blocos visuais ───────────────────────────────────────────────────────────
def _heading(title: str, color=PRIMARY, key: Optional[str] = None,
             level: int = 0) -> list:
    """Título de seção: barra vertical colorida + texto em caixa alta."""
    flow: list = []
    if key:
        flow.append(_Bookmark(title, key, level=level))
    label = Paragraph(_esc(title.upper()), S['section'])
    bar = ''
    tbl = Table([[bar, label]], colWidths=[3.2 * mm, CONTENT_W - 3.2 * mm])
    tbl.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (0, 0), color),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (0, 0), 0),
        ('RIGHTPADDING', (0, 0), (0, 0), 0),
        ('TOPPADDING', (0, 0), (0, 0), 0),
        ('BOTTOMPADDING', (0, 0), (0, 0), 0),
        ('LEFTPADDING', (1, 0), (1, 0), 7),
        ('TOPPADDING', (1, 0), (1, 0), 1),
        ('BOTTOMPADDING', (1, 0), (1, 0), 1),
        ('LINEBELOW', (1, 0), (1, 0), 0.5, BORDER),
    ]))
    flow.append(tbl)
    flow.append(Spacer(1, 3.5 * mm))
    return flow


def _card(inner, bg=SLATE_BG, border=BORDER, bar=None, width=CONTENT_W) -> Table:
    """Cartão com fundo suave, moldura fina e opcional barra de acento à esquerda."""
    if not isinstance(inner, list):
        inner = [inner]
    tbl = Table([[inner]], colWidths=[width])
    style = [
        ('BACKGROUND', (0, 0), (-1, -1), bg),
        ('BOX', (0, 0), (-1, -1), 0.6, border),
        ('LEFTPADDING', (0, 0), (-1, -1), 9),
        ('RIGHTPADDING', (0, 0), (-1, -1), 9),
        ('TOPPADDING', (0, 0), (-1, -1), 7),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 7),
    ]
    if bar is not None:
        style.append(('LINEBEFORE', (0, 0), (0, -1), 2.5, bar))
    tbl.setStyle(TableStyle(style))
    return tbl


def _pill(text: str, bg=PRIMARY_DARK, fg_style=None) -> Table:
    pill = Table([[Paragraph(_esc(text), fg_style or S['pill'])]])
    pill.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), bg),
        ('BOX', (0, 0), (-1, -1), 0.5, HexColor('#6366F1')),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
        ('TOPPADDING', (0, 0), (-1, -1), 3),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
    ]))
    return pill


def _header_block(serie_comp: str, title: str, duracao: str, metodologia: str,
                  auditoria: str, engine: str, dua_ativo: bool = False) -> Table:
    top = Table(
        [[
            Paragraph('EDUPLAN AI \u2022 PLANEJAMENTO CURRICULAR BNCC', S['badge']),
            _pill('BNCC & DIRETRIZES'),
        ]],
        colWidths=[CONTENT_W * 0.6, CONTENT_W * 0.4],
    )
    top.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('ALIGN', (1, 0), (1, 0), 'RIGHT'),
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('RIGHTPADDING', (0, 0), (-1, -1), 0),
        ('TOPPADDING', (0, 0), (-1, -1), 0),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
    ]))

    inner = [top, Spacer(1, 4 * mm)]
    title_p = _para(title, S['title'])
    if title_p:
        inner.append(title_p)
    inner.append(Spacer(1, 3 * mm))

    meta_bits = [f'S\u00e9rie/Componente: {serie_comp}']
    if duracao:
        meta_bits.append(f'Dura\u00e7\u00e3o: {duracao}')
    if metodologia:
        meta_bits.append(f'Metodologia: {metodologia}')
    inner.append(Paragraph(_esc(' \u2022 '.join(meta_bits)), S['meta']))
    if dua_ativo:
        # Selo do toggle DUA: registra como o plano foi gerado.
        inner.append(Spacer(1, 1.5 * mm))
        inner.append(_pill('DUA ATIVO', bg=HexColor('#00B87A')))
    if auditoria:
        inner.append(Spacer(1, 1.5 * mm))
        inner.append(Paragraph(_esc(auditoria), S['meta_small']))
    if engine:
        inner.append(Spacer(1, 1.5 * mm))
        inner.append(Paragraph(_esc(f'Motor de gera\u00e7\u00e3o: {engine}'), S['meta_small']))

    tbl = Table([[inner]], colWidths=[CONTENT_W])
    tbl.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), HEADER_BG),
        ('LEFTPADDING', (0, 0), (-1, -1), 10),
        ('RIGHTPADDING', (0, 0), (-1, -1), 10),
        ('TOPPADDING', (0, 0), (-1, -1), 9),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 10),
        ('LINEBELOW', (0, 0), (-1, -1), 2.5, PRIMARY),
    ]))
    return tbl


# ── Normalização dos campos do plano (top-level + shape "estágios") ──────────
def _first_text(plan: Dict[str, Any], keys: tuple, default: str = '') -> str:
    for key in keys:
        value = plan.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip()
    return default


# Campos aninhados do shape "estágios" (motor pedagógico) -> fallback do top-level.
_ESTAGIO_FIELDS = {
    'visao_geral': ('estagio_3_plano_aprendizagem', 'visao_geral'),
    'materiais_necessarios': ('estagio_3_plano_aprendizagem', 'materiais_necessarios'),
    'preparacao_necessaria': ('estagio_3_plano_aprendizagem', 'preparacao_necessaria'),
    'equivocos_comuns': ('estagio_3_plano_aprendizagem', 'equivocos_comuns'),
    'atividades': ('estagio_3_plano_aprendizagem', 'atividades'),
    'recursos_digitais': ('estagio_3_plano_aprendizagem', 'recursos_digitais'),
    'objetivos': ('estagio_1_resultados_desejados', 'objetivos_aprendizagem'),
}


def _field_list(plan: Dict[str, Any], keys: tuple) -> list:
    """Lista do plano no formato normalizado, com fallback no shape 'estágios'."""
    for key in keys:
        items = as_list(plan.get(key))
        if items:
            return items
    for key in keys:
        pair = _ESTAGIO_FIELDS.get(key)
        if not pair:
            continue
        container = plan.get(pair[0])
        items = as_list(container.get(pair[1])) if isinstance(container, dict) else []
        if items:
            return items
    return []


def _avaliacao_block(plan: Dict[str, Any]) -> Dict[str, Any]:
    """Avaliação no formato normalizado (tarefa/resposta_exemplar/rubrica)."""
    avaliacao = plan.get('avaliacao')
    if isinstance(avaliacao, str):
        avaliacao = {'tarefa': avaliacao}
    avaliacao = dict(avaliacao) if isinstance(avaliacao, dict) else {}

    e2 = plan.get('estagio_2_evidencias')
    if isinstance(e2, dict):
        instrumento = e2.get('instrumento_avaliativo')
        if isinstance(instrumento, dict):
            for key in ('tarefa', 'resposta_exemplar', 'tipo'):
                if not avaliacao.get(key) and instrumento.get(key):
                    avaliacao[key] = instrumento.get(key)
        if not avaliacao.get('rubrica'):
            rubrica = e2.get('rubrica_analitica')
            if rubrica:
                avaliacao['rubrica'] = rubrica
    return avaliacao


# ── Seções ───────────────────────────────────────────────────────────────────
def _section_text(title: str, text: Any, key: str) -> list:
    body = _para(text, S['body'])
    if not body:
        return []
    return [*_heading(title, key=key), body]


def _bullets_section(title: str, items: list, key: str) -> list:
    paragraphs = [p for p in (_bullet(item) for item in items) if p]
    if not paragraphs:
        return []
    return [*_heading(title, key=key), _card(paragraphs, bg=SLATE_BG)]


def _skills_section(skills: list) -> list:
    cards = []
    for skill in skills:
        if isinstance(skill, dict):
            code = skill.get('codigo') or skill.get('código') or skill.get('code') or ''
            desc = (skill.get('descricao') or skill.get('descrição')
                    or skill.get('habilidade') or skill.get('description') or '')
        else:
            # Cesta só de strings: código BNCC vira chip, o resto vira descrição.
            raw = _clean(skill).strip()
            if _CODE_RE.match(raw):
                code, desc = raw, ''
            else:
                code, desc = '', raw
        code = _clean(code).strip()
        desc = _clean(desc).strip()
        if not code and not desc:
            continue
        code_p = Paragraph(_esc(code) if code else '&#8212;', S['code'])
        desc_p = _para(desc, S['body_left']) or Paragraph('&#8212;', S['body_left'])
        row = Table([[code_p, desc_p]], colWidths=[30 * mm, CONTENT_W - 30 * mm])
        row.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (0, 0), PRIMARY_SOFT),
            ('BACKGROUND', (1, 0), (1, 0), white),
            ('BOX', (0, 0), (-1, -1), 0.6, BORDER),
            ('LINEBEFORE', (0, 0), (0, 0), 2.5, PRIMARY),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('LEFTPADDING', (0, 0), (-1, -1), 7),
            ('RIGHTPADDING', (0, 0), (-1, -1), 7),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ]))
        cards.append(row)
        cards.append(Spacer(1, 2.5 * mm))
    if not cards:
        return []
    cards.pop()
    return _heading('Habilidades da BNCC & Diretrizes do RN', key='habilidades') + cards


def _recursos_section(recursos: list) -> list:
    cards = []
    for recurso in recursos:
        if not isinstance(recurso, dict):
            item = _para(recurso, S['body_left'])
            if item:
                cards.append(_card([item]))
            continue
        titulo = _clean(recurso.get('titulo') or recurso.get('id') or 'Recurso')
        tipo = _clean(recurso.get('tipo')).strip()
        url = _clean(recurso.get('url')).strip()
        descricao = _clean(recurso.get('descricao')).strip()
        dica_prof = _clean(recurso.get('dica_professor')).strip()
        dica_aluno = _clean(recurso.get('dica_aluno')).strip()
        fonte = _clean(recurso.get('fonte')).strip()

        title_html = f'<b>{_esc(titulo)}</b>'
        if tipo:
            title_html += f'&nbsp;&nbsp;<font size="7" color="#64748B">[{_esc(tipo.upper())}]</font>'
        inner = [Paragraph(title_html, S['label'])]
        if url:
            inner.append(Spacer(1, 1.5 * mm))
            inner.append(Paragraph(
                f'<link href="{_esc(url)}" color="#2563EB">{_esc(url)}</link>',
                S['small'],
            ))
        if descricao:
            inner.append(Spacer(1, 1.5 * mm))
            body_p = _para(descricao, S['body_left'])
            if body_p:
                inner.append(body_p)
        if dica_prof:
            inner.append(Spacer(1, 1.5 * mm))
            inner.append(Paragraph(
                f'<b>Dica para o professor:</b> {_esc(dica_prof)}', S['box_amber']))
        if dica_aluno:
            inner.append(Spacer(1, 1.5 * mm))
            inner.append(Paragraph(
                f'<b>Dica para o aluno:</b> {_esc(dica_aluno)}', S['box_green']))
        if fonte:
            inner.append(Spacer(1, 1.5 * mm))
            estado = formatar_status_link(recurso)
            inner.append(Paragraph(
                f'Fonte: {_esc(fonte)}' + (f' · {_esc(estado)}' if estado else ''), S['small']))
        if recurso.get('link_substituido_em'):
            inner.append(Spacer(1, 1.5 * mm))
            inner.append(Paragraph(
                'Link anterior saiu do ar. Um recurso equivalente entrou no lugar — o plano continua o mesmo.',
                S['small']))
        cards.append(_card(inner, bar=PRIMARY))
        cards.append(Spacer(1, 2.5 * mm))
    if not cards:
        return []
    cards.pop()
    return _heading('Recursos Digitais & Sugest\u00f5es', key='recursos') + cards


def _equivocos_section(equivocos: list) -> list:
    cards = []
    for item in equivocos:
        if isinstance(item, dict):
            texto = _clean(item.get('equivoco') or item.get('descricao') or '')
            onde = _clean(item.get('onde_abordar')).strip()
            estrategias = _clean(item.get('estrategias')).strip()
            html = f'<b>\u2022 {_esc(texto)}</b>' if texto else ''
            if onde:
                html += f' Este equ\u00edvoco deve ser abordado na {_esc(onde)}.'
            if not html:
                continue
            inner = [Paragraph(html, S['box_amber'])]
            if estrategias:
                inner.append(Spacer(1, 1.5 * mm))
                inner.append(Paragraph(
                    f'<b>Estrat\u00e9gias:</b> {_esc(estrategias)}', S['box_amber']))
        else:
            body_p = _para(item, S['box_amber'], bulletText='\u2022')
            if not body_p:
                continue
            inner = [body_p]
        cards.append(_card(inner, bg=AMBER_BG, border=AMBER_BORDER,
                           bar=HexColor('#F59E0B')))
        cards.append(Spacer(1, 2.5 * mm))
    if not cards:
        return []
    cards.pop()
    return _heading('Equ\u00edvocos Comuns', color=HexColor('#F59E0B'),
                    key='equivocos') + cards


def _atividades_section(atividades: list) -> list:
    cards = []
    for index, atividade in enumerate(atividades, 1):
        if isinstance(atividade, dict):
            titulo = _clean(atividade.get('titulo') or f'Atividade {index}')
            visao = _clean(atividade.get('visao_geral')).strip()
            descricao = _clean(atividade.get('descricao')).strip()
            equivoco = _clean(atividade.get('equivoco_comum')).strip()
            diferenciacao = _clean(atividade.get('diferenciacao')).strip()
            duracao = _clean(atividade.get('duracao_estimada')).strip()
        else:
            titulo, visao, descricao = f'Atividade {index}', '', _clean(atividade)
            equivoco = diferenciacao = duracao = ''

        badge = Table([[Paragraph(str(index), S['badge_num'])]],
                      colWidths=[6.5 * mm], rowHeights=[6.5 * mm])
        badge.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), PRIMARY),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('LEFTPADDING', (0, 0), (-1, -1), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
            ('TOPPADDING', (0, 0), (-1, -1), 0),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
        ]))

        head_text = _esc(titulo)
        if duracao:
            head_text += (f'&nbsp;&nbsp;<font size="7.5" color="#64748B">'
                          f'{_esc(duracao)}</font>')
        head = Table([[badge, Paragraph(head_text, S['activity_title'])]],
                     colWidths=[9 * mm, CONTENT_W - 9 * mm - 18])
        head.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('LEFTPADDING', (0, 0), (0, 0), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 4),
            ('TOPPADDING', (0, 0), (-1, -1), 0),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
            ('LEFTPADDING', (1, 0), (1, 0), 0),
        ]))

        body: list = [head, Spacer(1, 3 * mm)]
        if visao:
            body.append(Paragraph(f'<b>Vis\u00e3o Geral:</b> {_esc(visao)}', S['assess']))
            body.append(Spacer(1, 2 * mm))
        if descricao:
            desc_p = _para(descricao, S['assess'])
            if desc_p:
                body.append(desc_p)
                body.append(Spacer(1, 2 * mm))
        if equivoco:
            body.append(_card([Paragraph(f'<b>Equ\u00edvoco comum:</b> {_esc(equivoco)}',
                                         S['box_amber'])],
                              bg=AMBER_BG, border=AMBER_BORDER,
                              bar=HexColor('#F59E0B'), width=CONTENT_W - 18))
            body.append(Spacer(1, 2 * mm))
        if diferenciacao:
            body.append(_card([Paragraph(f'<b>Diferencia\u00e7\u00e3o (DUA/AEE):</b> '
                                         f'{_esc(diferenciacao)}', S['box_green'])],
                              bg=GREEN_BG, border=GREEN_BORDER,
                              bar=HexColor('#10B981'), width=CONTENT_W - 18))

        card = Table([[body]], colWidths=[CONTENT_W])
        card.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), white),
            ('BOX', (0, 0), (-1, -1), 0.6, BORDER),
            ('LINEBEFORE', (0, 0), (0, -1), 2.5, PRIMARY),
            ('LEFTPADDING', (0, 0), (-1, -1), 9),
            ('RIGHTPADDING', (0, 0), (-1, -1), 9),
            ('TOPPADDING', (0, 0), (-1, -1), 8),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
        ]))
        cards.append(KeepTogether([card, Spacer(1, 3.5 * mm)]))
    if not cards:
        return []
    return _heading('Momentos Pedag\u00f3gicos & Sequ\u00eancia Did\u00e1tica',
                    key='atividades') + cards


def _avaliacao_section(avaliacao: Dict[str, Any]) -> list:
    tarefa = _clean(avaliacao.get('tarefa')).strip()
    resposta = _clean(avaliacao.get('resposta_exemplar')).strip()
    if not tarefa and not resposta:
        return []
    inner: list = []
    if tarefa:
        inner.append(Paragraph('TAREFA PROPOSTA', S['box_label']))
        inner.append(Spacer(1, 2 * mm))
        body_p = _para(tarefa, S['assess'])
        if body_p:
            inner.append(_card([body_p], bg=white, border=BORDER, width=CONTENT_W - 20))
            inner.append(Spacer(1, 3 * mm))
    if resposta:
        inner.append(Paragraph(
            '<font color="#4338CA"><b>Resposta Exemplar Esperada</b></font>',
            S['label']))
        inner.append(Spacer(1, 2 * mm))
        resp_p = _para(resposta, S['assess'])
        if resp_p:
            inner.append(_card([resp_p], bg=white, border=BORDER, width=CONTENT_W - 20))

    box = _card(inner, bg=PRIMARY_SOFT, border=HexColor('#C7D2FE'), bar=PRIMARY)
    return [*_heading('Avalia\u00e7\u00e3o / Ticket de Sa\u00edda', key='avaliacao'), box]


def _rubric_section(rubrica: Any) -> list:
    rubrica = normalize_rubrica(rubrica if isinstance(rubrica, dict) else {})
    criterios = [c for c in as_list(rubrica.get('criterios')) if isinstance(c, dict)]
    flat = all(not (c.get('criterio') or c.get('dimensao')) for c in criterios)

    if not criterios:
        flat_row = [
            rubrica.get('em_desenvolvimento', ''),
            rubrica.get('basico', ''),
            rubrica.get('proficiente', ''),
            rubrica.get('avancado', ''),
        ]
        if not any(_clean(v).strip() for v in flat_row):
            return []
        criterios = [{}]

    data = [[Paragraph(_esc(title), _style(
        f'rub_{i}', fontName='Helvetica-Bold', fontSize=8, leading=10,
        textColor=ink, alignment=TA_CENTER))
        for i, (title, _bg, ink) in enumerate(RUBRIC_LEVELS)]]
    spans = []
    row_index = 1
    for crit in criterios:
        nome = _clean(crit.get('criterio') or crit.get('dimensao')).strip()
        if nome and not flat:
            data.append([Paragraph(_esc(f'Crit\u00e9rio: {nome}'), S['rubric_crit']),
                         '', '', ''])
            spans.append(('SPAN', (0, row_index), (3, row_index)))
            spans.append(('BACKGROUND', (0, row_index), (3, row_index), SLATE_BG))
            row_index += 1
        data.append([
            Paragraph(_esc(crit.get('em_desenvolvimento', '')), S['rubric_cell']),
            Paragraph(_esc(crit.get('basico', '')), S['rubric_cell']),
            Paragraph(_esc(crit.get('proficiente', '')), S['rubric_cell']),
            Paragraph(_esc(crit.get('avancado', '')), S['rubric_cell']),
        ])
        row_index += 1

    col_w = CONTENT_W / 4.0
    tbl = Table(data, colWidths=[col_w] * 4, repeatRows=1)
    style = [
        ('BACKGROUND', (0, 0), (0, 0), RUBRIC_LEVELS[0][1]),
        ('BACKGROUND', (1, 0), (1, 0), RUBRIC_LEVELS[1][1]),
        ('BACKGROUND', (2, 0), (2, 0), RUBRIC_LEVELS[2][1]),
        ('BACKGROUND', (3, 0), (3, 0), RUBRIC_LEVELS[3][1]),
        ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 5),
        ('RIGHTPADDING', (0, 0), (-1, -1), 5),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        *spans,
    ]
    tbl.setStyle(TableStyle(style))

    titulo = _clean(rubrica.get('titulo')).strip()
    flow = _heading('Rubrica Anal\u00edtica', color=HexColor('#7C3AED'), key='rubrica')
    if titulo:
        flow.append(Paragraph(f'<b>{_esc(titulo)}</b>', S['label']))
        flow.append(Spacer(1, 2 * mm))
    flow.append(tbl)
    return flow


def _objetivos_section(objetivos: list) -> list:
    return _bullets_section('Objetivos de Aprendizagem', objetivos, key='objetivos')


def _assinaturas_block() -> Table:
    labels_1 = [Paragraph('Assinatura do(a) Professor(a)', S['sign_label']),
                Paragraph('Docente respons\u00e1vel', S['sign_sub'])]
    labels_2 = [Paragraph('Coordena\u00e7\u00e3o Pedag\u00f3gica', S['sign_label']),
                Paragraph('Visto / Homologa\u00e7\u00e3o', S['sign_sub'])]
    tbl = Table(
        [[Spacer(1, 13 * mm), Spacer(1, 13 * mm)], [labels_1, labels_2]],
        colWidths=[CONTENT_W / 2.0] * 2,
    )
    tbl.setStyle(TableStyle([
        ('LINEABOVE', (0, 1), (-1, 1), 0.7, HexColor('#94A3B8')),
        ('ALIGN', (0, 1), (-1, 1), 'CENTER'),
        ('VALIGN', (0, 1), (-1, 1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ('RIGHTPADDING', (0, 0), (-1, -1), 8),
        ('TOPPADDING', (0, 1), (-1, 1), 3),
        ('BOTTOMPADDING', (0, 1), (-1, 1), 0),
        ('TOPPADDING', (0, 0), (-1, 0), 0),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 0),
    ]))
    return tbl


# ── Montagem do documento ────────────────────────────────────────────────────
def generate_pdf_plan(plan_data: Dict[str, Any]) -> io.BytesIO:
    """Gera o PDF A4 do plano de aula (vetorial, com bookmarks e rodapé)."""
    plan = plan_data if isinstance(plan_data, dict) else {}

    title = _first_text(plan, ('title', 'tema'), default='Plano de Aula Pedag\u00f3gico')
    componente = derive_componente(plan)
    serie_comp = resolve_serie_componente(plan)
    auditoria = audit_line_skills(plan, componente)
    duracao = _first_text(plan, ('duration', 'duracao'),
                          default='2 aulas (100 min)')
    metodologia = _first_text(plan, ('methodology', 'metodologia'),
                              default='Investigativa / Problematizadora')
    engine = _first_text(plan, ('ai_engine',))
    visao_geral = (_field_list(plan, ('visao_geral',)) or [''])[0]
    skills = plan_skills(plan)
    materiais = _field_list(plan, ('materiais_necessarios',))
    recursos = recursos_com_status(_field_list(plan, ('recursos_digitais',)))
    preparacao = _field_list(plan, ('preparacao_necessaria',))
    equivocos = _field_list(plan, ('equivocos_comuns',))
    atividades = _field_list(plan, ('atividades',))
    objetivos = _field_list(plan, ('objetivos',))
    avaliacao = _avaliacao_block(plan)

    flow: list = [
        _header_block(serie_comp, title, duracao, metodologia, auditoria, engine,
                      dua_ativo=bool(plan.get('dua_ativo'))),
    ]

    def add(section: list) -> None:
        if not section:
            return
        flow.append(Spacer(1, 5 * mm))
        if len(section) >= 4:
            # Título de seção + primeiro bloco juntos (evita heading órfão).
            flow.append(KeepTogether(section[:4]))
            flow.extend(section[4:])
        else:
            flow.extend(section)

    add(_section_text('Vis\u00e3o Geral da Aula', visao_geral, key='visao_geral'))
    add(_skills_section(skills))
    # Fase 4 MEC: linha discreta de alinhamento, recalculada da camada
    # (só habilidades nas 109; fora da matriz, seção ausente).
    _matriz_linhas = linhas_alinhamento_exportacao(skills)
    if _matriz_linhas:
        add(_bullets_section(
            'Alinhamento \u2014 Matriz EDM (MEC/SEB, dez/2026)',
            _matriz_linhas[1:], key='matriz_edm'))
    add(_bullets_section('Materiais Necess\u00e1rios', materiais, key='materiais'))
    add(_recursos_section(recursos))
    add(_bullets_section('Prepara\u00e7\u00e3o Necess\u00e1ria', preparacao, key='preparacao'))
    add(_equivocos_section(equivocos))
    add(_objetivos_section(objetivos))
    add(_atividades_section(atividades))
    add(_avaliacao_section(avaliacao))
    add(_rubric_section(avaliacao.get('rubrica')))
    add([_assinaturas_block()])

    buffer = io.BytesIO()
    _build_document(buffer, flow, title)
    buffer.seek(0)
    return buffer


def _build_document(target: io.BytesIO, flow: list, title: str) -> None:
    """Renderiza a sequência de flowables em A4 com rodapé numerado."""
    from reportlab.platypus import SimpleDocTemplate

    doc = SimpleDocTemplate(
        target,
        pagesize=A4,
        leftMargin=MARGIN_X,
        rightMargin=MARGIN_X,
        topMargin=MARGIN_TOP,
        bottomMargin=MARGIN_BOTTOM,
        title=title,
        author='EduPlan AI',
        subject='Plano de Aula \u2014 BNCC',
        creator='EduPlan AI (reportlab)',
    )
    doc.build(flow, canvasmaker=_make_canvas(title))
