"""Genere la fiche fonctionnelle au format DOCX (noir et blanc, sobre).

Usage : python md2docx.py Fiche_Fonctionnalites.md Fiche_Fonctionnalites.docx
"""

import re
import sys
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

BLACK = RGBColor(0, 0, 0)
BODY_FONT = "Arial"
CODE_FONT = "Consolas"
TOKEN_RE = re.compile(r"(\*\*.+?\*\*|`[^`]+`)")


def set_run_font(run, size=10.5, bold=False, name=BODY_FONT):
    run.font.name = name
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = BLACK
    run._element.rPr.rFonts.set(qn("w:eastAsia"), name)


def add_inline(paragraph, text, size=10.5, base_bold=False):
    for part in TOKEN_RE.split(text):
        if not part:
            continue
        if part.startswith("`") and part.endswith("`") and len(part) > 2:
            run = paragraph.add_run(part[1:-1])
            set_run_font(run, size=size - 1, name=CODE_FONT)
            continue
        bold = base_bold or part.startswith("**")
        content = part[2:-2] if part.startswith("**") else part
        run = paragraph.add_run(content)
        set_run_font(run, size=size, bold=bold)


def _insert_pBdr(p_pr, borders):
    """Insere w:pBdr a la position attendue par le schema OOXML."""
    head = {
        qn("w:pStyle"),
        qn("w:keepNext"),
        qn("w:keepLines"),
        qn("w:pageBreakBefore"),
        qn("w:framePr"),
        qn("w:widowControl"),
        qn("w:numPr"),
        qn("w:suppressLineNumbers"),
    }
    position = 0
    for child in p_pr:
        if child.tag in head:
            position += 1
        else:
            break
    p_pr.insert(position, borders)


def add_left_border(paragraph):
    p_pr = paragraph._p.get_or_add_pPr()
    for existing in p_pr.findall(qn("w:pBdr")):
        p_pr.remove(existing)
    borders = OxmlElement("w:pBdr")
    left = OxmlElement("w:left")
    left.set(qn("w:val"), "single")
    left.set(qn("w:sz"), "6")
    left.set(qn("w:space"), "6")
    left.set(qn("w:color"), "000000")
    borders.append(left)
    _insert_pBdr(p_pr, borders)


def add_bottom_border(paragraph):
    p_pr = paragraph._p.get_or_add_pPr()
    for existing in p_pr.findall(qn("w:pBdr")):
        p_pr.remove(existing)
    borders = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), "8")
    bottom.set(qn("w:space"), "4")
    bottom.set(qn("w:color"), "000000")
    borders.append(bottom)
    _insert_pBdr(p_pr, borders)


def set_cell_margins(cell, top=60, bottom=60, left=90, right=90):
    tc_pr = cell._tc.get_or_add_tcPr()
    mar = OxmlElement("w:tcMar")
    for tag, value in (("top", top), ("bottom", bottom), ("start", left), ("end", right)):
        node = OxmlElement(f"w:{tag}")
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")
        mar.append(node)
    tc_pr.append(mar)


def mark_header_row(row):
    tr_pr = row._tr.get_or_add_trPr()
    header = OxmlElement("w:tblHeader")
    header.set(qn("w:val"), "true")
    tr_pr.append(header)


def add_table(doc, rows):
    header, body = rows[0], rows[1:]
    table = doc.add_table(rows=len(rows), cols=len(header))
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.LEFT
    table.autofit = True

    # Largeur de la premiere colonne pour les tables de reference.
    narrow_first = header[0].strip().lower() in {
        "ref.",
        "acteur",
        "statut",
        "lot",
        "projet",
    }

    for r_index, cells in enumerate(rows):
        row = table.rows[r_index]
        for c_index, value in enumerate(cells):
            cell = row.cells[c_index]
            cell.text = ""
            paragraph = cell.paragraphs[0]
            paragraph.paragraph_format.space_before = Pt(0)
            paragraph.paragraph_format.space_after = Pt(0)
            add_inline(paragraph, value, size=9.5, base_bold=(r_index == 0))
            set_cell_margins(cell)
            if narrow_first and c_index == 0:
                cell.width = Cm(2.8)
    for row in table.rows:
        tr_pr = row._tr.get_or_add_trPr()
        no_split = OxmlElement("w:cantSplit")
        no_split.set(qn("w:val"), "true")
        tr_pr.append(no_split)
    mark_header_row(table.rows[0])
    return table


def add_footer(section, label):
    paragraph = section.footer.paragraphs[0]
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER

    def field(instr):
        run = paragraph.add_run()
        begin = OxmlElement("w:fldChar")
        begin.set(qn("w:fldCharType"), "begin")
        text = OxmlElement("w:instrText")
        text.set(qn("xml:space"), "preserve")
        text.text = f" {instr} "
        end = OxmlElement("w:fldChar")
        end.set(qn("w:fldCharType"), "end")
        run._r.append(begin)
        run._r.append(text)
        run._r.append(end)
        set_run_font(run, size=8)

    lead = paragraph.add_run(f"{label} — page ")
    set_run_font(lead, size=8)
    field("PAGE")
    of = paragraph.add_run(" sur ")
    set_run_font(of, size=8)
    field("NUMPAGES")


def build(md_text: str, out_path: Path, footer_label: str = "Document"):
    doc = Document()

    section = doc.sections[0]
    section.page_height = Cm(29.7)
    section.page_width = Cm(21.0)
    section.top_margin = Cm(2.2)
    section.bottom_margin = Cm(2.0)
    section.left_margin = Cm(2.3)
    section.right_margin = Cm(2.3)

    normal = doc.styles["Normal"]
    normal.font.name = BODY_FONT
    normal.font.size = Pt(10.5)
    normal.font.color.rgb = BLACK
    normal.element.rPr.rFonts.set(qn("w:eastAsia"), BODY_FONT)
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.15

    for name, size, before, after in (
        ("Title", 17, 0, 6),
        ("Heading 1", 13.5, 16, 6),
        ("Heading 2", 11.5, 11, 4),
    ):
        style = doc.styles[name]
        style.font.name = BODY_FONT
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = BLACK
        style.font.italic = False
        style.paragraph_format.space_before = Pt(before)
        style.paragraph_format.space_after = Pt(after)
        style.paragraph_format.keep_with_next = True

    title_style = doc.styles["Title"]
    title_p_pr = title_style.element.get_or_add_pPr()
    for border in title_p_pr.findall(qn("w:pBdr")):
        title_p_pr.remove(border)

    add_footer(section, footer_label)

    lines = md_text.splitlines()
    index = 0
    while index < len(lines):
        line = lines[index].rstrip()
        stripped = line.strip()

        if not stripped or stripped == "---":
            index += 1
            continue

        if stripped.startswith("### "):
            paragraph = doc.add_paragraph(style="Heading 2")
            add_inline(paragraph, stripped[4:], size=11.5, base_bold=True)
            index += 1
            continue

        if stripped.startswith("## "):
            paragraph = doc.add_paragraph(style="Heading 1")
            add_inline(paragraph, stripped[3:], size=13.5, base_bold=True)
            index += 1
            continue

        if stripped.startswith("# "):
            paragraph = doc.add_paragraph(style="Title")
            add_inline(paragraph, stripped[2:], size=17, base_bold=True)
            add_bottom_border(paragraph)
            index += 1
            continue

        if stripped.startswith("|"):
            block = []
            while index < len(lines) and lines[index].strip().startswith("|"):
                block.append(lines[index].strip())
                index += 1
            rows = []
            for raw in block:
                if re.fullmatch(r"\|[\s:|-]+\|", raw):
                    continue
                cells = [cell.strip() for cell in raw.strip("|").split("|")]
                rows.append(cells)
            if rows:
                add_table(doc, rows)
                spacer = doc.add_paragraph()
                spacer.paragraph_format.space_after = Pt(4)
                spacer.paragraph_format.line_spacing = 1
            continue

        if stripped.startswith("```"):
            index += 1
            block = []
            while index < len(lines) and not lines[index].strip().startswith("```"):
                block.append(lines[index])
                index += 1
            index += 1
            paragraph = doc.add_paragraph()
            fmt = paragraph.paragraph_format
            fmt.space_before = Pt(4)
            fmt.space_after = Pt(8)
            fmt.line_spacing = 1.0
            fmt.left_indent = Cm(0.3)
            add_left_border(paragraph)
            for line_index, code_line in enumerate(block):
                if line_index:
                    paragraph.add_run().add_break()
                run = paragraph.add_run(code_line)
                set_run_font(run, size=8.5, name=CODE_FONT)
            continue

        if stripped.startswith("- "):
            paragraph = doc.add_paragraph(style="List Bullet")
            paragraph.paragraph_format.space_after = Pt(3)
            paragraph.paragraph_format.line_spacing = 1.12
            add_inline(paragraph, stripped[2:])
            index += 1
            continue

        paragraph = doc.add_paragraph()
        add_inline(paragraph, stripped)
        index += 1

    doc.core_properties.title = "Fiche fonctionnelle"
    doc.core_properties.author = ""
    doc.save(out_path)


def main():
    source = Path(sys.argv[1] if len(sys.argv) > 1 else "Fiche_Fonctionnalites.md")
    target = Path(sys.argv[2] if len(sys.argv) > 2 else "Fiche_Fonctionnalites.docx")
    label = sys.argv[3] if len(sys.argv) > 3 else "Document"
    build(source.read_text(encoding="utf-8"), target, label)
    print(f"OK -> {target}")


if __name__ == "__main__":
    main()
