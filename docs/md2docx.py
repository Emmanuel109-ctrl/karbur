"""Genere un document DOCX sobre (noir et blanc) depuis un fichier Markdown.

Usage : python md2docx.py SOURCE.md CIBLE.docx [LIBELLE_PIED] [TITRE]

Prise en charge : titres # a ####, tableaux, listes a puces et numerotees,
listes de code, gras **texte**, code `texte`, italique *texte*, liens
[texte](url), citations > texte, sauts de page <!-- pagebreak --> et images
![legende](chemin). Les images larges (diagrammes) sont placees sur une page
en paysage, une par page, avec leur legende.
"""
import re
import sys
from pathlib import Path

from docx import Document
from docx.enum.section import WD_ORIENT, WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.image.image import Image as DocxImage
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

BLACK = RGBColor(0, 0, 0)
BODY_FONT = "Arial"
CODE_FONT = "Consolas"
TOKEN_RE = re.compile(r"(\*\*.+?\*\*|`[^`]+`|\*[^*\s][^*]*\*|\[[^\]]+\]\([^)]+\))")
IMAGE_RE = re.compile(r"^!\[([^\]]*)\]\(([^)]+)\)\s*$")
LINK_RE = re.compile(r"^\[([^\]]+)\]\(([^)]+)\)$")

# Formats de page (cm)
PORTRAIT = {"w": 21.0, "h": 29.7, "top": 2.2, "bottom": 2.0, "left": 2.3, "right": 2.3}
LANDSCAPE = {"w": 29.7, "h": 21.0, "top": 1.8, "bottom": 1.5, "left": 2.2, "right": 2.2}


def set_run_font(run, size=10.5, bold=False, italic=False, name=BODY_FONT):
    run.font.name = name
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = BLACK
    run._element.rPr.rFonts.set(qn("w:eastAsia"), name)


def add_inline(paragraph, text, size=10.5, base_bold=False, base_italic=False):
    for part in TOKEN_RE.split(text):
        if not part:
            continue
        if part.startswith("`") and part.endswith("`") and len(part) > 2:
            run = paragraph.add_run(part[1:-1])
            set_run_font(run, size=size - 1, italic=base_italic, name=CODE_FONT)
            continue
        match = LINK_RE.match(part)
        if match:
            label, url = match.group(1), match.group(2)
            shown = label if (url == label or url.startswith("#")) else f"{label} ({url})"
            run = paragraph.add_run(shown)
            set_run_font(run, size=size, bold=base_bold, italic=base_italic)
            continue
        if part.startswith("**") and part.endswith("**") and len(part) > 4:
            run = paragraph.add_run(part[2:-2])
            set_run_font(run, size=size, bold=True, italic=base_italic)
            continue
        if part.startswith("*") and part.endswith("*") and len(part) > 2:
            run = paragraph.add_run(part[1:-1])
            set_run_font(run, size=size, bold=base_bold, italic=True)
            continue
        run = paragraph.add_run(part)
        set_run_font(run, size=size, bold=base_bold, italic=base_italic)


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


def add_left_border(paragraph, color="000000", sz="6"):
    p_pr = paragraph._p.get_or_add_pPr()
    for existing in p_pr.findall(qn("w:pBdr")):
        p_pr.remove(existing)
    borders = OxmlElement("w:pBdr")
    left = OxmlElement("w:left")
    left.set(qn("w:val"), "single")
    left.set(qn("w:sz"), sz)
    left.set(qn("w:space"), "6")
    left.set(qn("w:color"), color)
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


def apply_page(section, spec, footer_label, add_footer_text=True):
    section.orientation = WD_ORIENT.LANDSCAPE if spec["w"] > spec["h"] else WD_ORIENT.PORTRAIT
    section.page_width = Cm(spec["w"])
    section.page_height = Cm(spec["h"])
    section.top_margin = Cm(spec["top"])
    section.bottom_margin = Cm(spec["bottom"])
    section.left_margin = Cm(spec["left"])
    section.right_margin = Cm(spec["right"])
    section.footer_distance = Cm(0.9)
    if add_footer_text:
        add_footer(section, footer_label)


def new_section(doc, spec, footer_label):
    section = doc.add_section(WD_SECTION.NEW_PAGE)
    # Le pied de page (libelle + numerotation) est herite de la premiere section.
    apply_page(section, spec, footer_label, add_footer_text=False)
    return section


def add_portrait_picture(doc, path, caption, max_w, max_h):
    """Insere une image en portrait, centree, suivie de sa legende."""
    if not path.is_file():
        paragraph = doc.add_paragraph()
        add_inline(paragraph, f"[Image introuvable : {path.name}]", base_italic=True)
        return
    meta = DocxImage.from_file(str(path))
    aspect = meta.px_width / meta.px_height if meta.px_height else 1.0
    width_cm = min(max_w, max_h * aspect)
    paragraph = doc.add_paragraph()
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    paragraph.paragraph_format.space_before = Pt(4)
    paragraph.paragraph_format.space_after = Pt(4)
    paragraph.paragraph_format.line_spacing = 1
    paragraph.paragraph_format.keep_with_next = bool(caption)
    paragraph.add_run().add_picture(str(path), width=Cm(width_cm))
    if caption:
        cap = doc.add_paragraph()
        cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
        cap.paragraph_format.space_after = Pt(10)
        add_inline(cap, caption, size=9.5, base_italic=True)


def add_landscape_picture(doc, path, caption, first_on_page, reserve_cm=0.0):
    """Insere un diagramme large sur une page en paysage (une figure par page)."""
    if not path.is_file():
        paragraph = doc.add_paragraph()
        add_inline(paragraph, f"[Image introuvable : {path.name}]", base_italic=True)
        return
    meta = DocxImage.from_file(str(path))
    aspect = meta.px_width / meta.px_height if meta.px_height else 1.0
    usable_w = LANDSCAPE["w"] - LANDSCAPE["left"] - LANDSCAPE["right"]
    max_h = LANDSCAPE["h"] - LANDSCAPE["top"] - LANDSCAPE["bottom"] - 1.0 - reserve_cm
    width_cm = min(usable_w, max_h * aspect)
    height_cm = width_cm / aspect
    paragraph = doc.add_paragraph()
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    paragraph.paragraph_format.space_before = Pt(max(0.0, (max_h - height_cm) * 28.35 * 0.42))
    paragraph.paragraph_format.space_after = Pt(6)
    paragraph.paragraph_format.line_spacing = 1
    paragraph.paragraph_format.keep_with_next = bool(caption)
    if not first_on_page:
        paragraph.paragraph_format.page_break_before = True
    paragraph.add_run().add_picture(str(path), width=Cm(width_cm))
    if caption:
        cap = doc.add_paragraph()
        cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
        cap.paragraph_format.space_after = Pt(4)
        add_inline(cap, caption, size=9.5, base_italic=True)


def build(md_text: str, out_path: Path, footer_label: str = "Document", base_dir: Path | None = None, title: str = ""):
    base_dir = base_dir or Path.cwd()
    doc = Document()

    section = doc.sections[0]
    apply_page(section, PORTRAIT, footer_label)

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
        ("Heading 3", 10.5, 9, 3),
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

    max_w = PORTRAIT["w"] - PORTRAIT["left"] - PORTRAIT["right"]
    landscape = False
    landscape_used = False
    landscape_reserved = False

    def close_landscape():
        nonlocal landscape, landscape_used, landscape_reserved
        if landscape:
            new_section(doc, PORTRAIT, footer_label)
            landscape = False
            landscape_used = False
            landscape_reserved = False

    def is_block_start(value):
        return bool(
            not value
            or value == "---"
            or value == "<!-- pagebreak -->"
            or IMAGE_RE.match(value)
            or value.startswith("#")
            or value.startswith("|")
            or value.startswith(">")
            or value.startswith("```")
            or value.startswith("- ")
            or re.match(r"^\d+[.)]\s+", value)
        )

    def open_landscape_if_image_follows(pos):
        """Place un titre sur la page paysage quand un diagramme large le suit."""
        nonlocal landscape, landscape_used, landscape_reserved
        look = pos
        while look < len(lines) and not lines[look].strip():
            look += 1
        if look >= len(lines):
            return
        match = IMAGE_RE.match(lines[look].strip())
        if not match:
            return
        rel = match.group(2).strip()
        if rel.startswith("<") and rel.endswith(">"):
            rel = rel[1:-1]
        path = base_dir / rel
        if not path.is_file():
            return
        meta = DocxImage.from_file(str(path))
        aspect = meta.px_width / meta.px_height if meta.px_height else 1.0
        if aspect >= 1.08:
            if landscape:
                # Le titre ouvre une nouvelle page dans la section paysage en cours.
                landscape_used = False
                landscape_reserved = True
            else:
                new_section(doc, LANDSCAPE, footer_label)
                landscape = True
                landscape_used = False
                landscape_reserved = True
            return True
        return False

    def collect_paragraph(first, start_index):
        parts = [first]
        pos = start_index
        while pos < len(lines):
            candidate = lines[pos].strip()
            if is_block_start(candidate):
                break
            parts.append(candidate)
            pos += 1
        return " ".join(parts), pos

    lines = md_text.splitlines()

    def add_cover(block_lines):
        """Petite page de garde : logo, titre, sous-titre, membres, date."""
        for raw in block_lines:
            item = raw.strip()
            if not item:
                continue
            key, _, val = item.partition(":")
            key = key.strip().lower()
            val = val.strip()
            if key == "logo":
                path = base_dir / val
                if path.is_file():
                    p = doc.add_paragraph()
                    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                    p.paragraph_format.space_before = Pt(10)
                    p.paragraph_format.space_after = Pt(8)
                    p.add_run().add_picture(str(path), width=Cm(2.4))
            elif key == "spacer":
                p = doc.add_paragraph()
                p.paragraph_format.space_after = Pt(int(val or "12"))
            elif key == "title":
                p = doc.add_paragraph()
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                p.paragraph_format.space_after = Pt(4)
                r = p.add_run(val)
                set_run_font(r, size=28, bold=True)
            elif key == "subtitle":
                p = doc.add_paragraph()
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                p.paragraph_format.space_after = Pt(10)
                r = p.add_run(val)
                set_run_font(r, size=15, bold=True)
            elif key == "tagline":
                p = doc.add_paragraph()
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                p.paragraph_format.space_after = Pt(6)
                r = p.add_run(val)
                set_run_font(r, size=11, italic=True)
            elif key == "section":
                p = doc.add_paragraph()
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                p.paragraph_format.space_before = Pt(18)
                p.paragraph_format.space_after = Pt(4)
                r = p.add_run(val)
                set_run_font(r, size=11.5, bold=True)
            elif key == "member":
                p = doc.add_paragraph()
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                p.paragraph_format.space_after = Pt(2)
                r = p.add_run(val)
                set_run_font(r, size=11)
            elif key == "meta":
                p = doc.add_paragraph()
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                p.paragraph_format.space_before = Pt(22)
                p.paragraph_format.space_after = Pt(2)
                r = p.add_run(val)
                set_run_font(r, size=10)
        doc.add_page_break()

    index = 0
    if lines and lines[0].strip() == "<!-- cover -->":
        end = next(i for i in range(1, len(lines)) if lines[i].strip() == "<!-- /cover -->")
        add_cover(lines[1:end])
        index = end + 1
    while index < len(lines):
        line = lines[index].rstrip()
        stripped = line.strip()

        if not stripped or stripped == "---":
            index += 1
            continue

        if stripped == "<!-- pagebreak -->":
            close_landscape()
            doc.add_page_break()
            index += 1
            continue

        image = IMAGE_RE.match(stripped)
        if image:
            caption, rel = image.group(1).strip(), image.group(2).strip()
            if rel.startswith("<") and rel.endswith(">"):
                rel = rel[1:-1]
            path = base_dir / rel
            aspect = 1.0
            if path.is_file():
                meta = DocxImage.from_file(str(path))
                aspect = meta.px_width / meta.px_height if meta.px_height else 1.0
            if aspect >= 1.08:
                if not landscape:
                    new_section(doc, LANDSCAPE, footer_label)
                    landscape = True
                    landscape_used = False
                add_landscape_picture(doc, path, caption, first_on_page=not landscape_used, reserve_cm=1.3 if landscape_reserved else 0.0)
                landscape_used = True
                landscape_reserved = False
            else:
                close_landscape()
                add_portrait_picture(doc, path, caption, max_w, 20.5)
            index += 1
            continue

        heading_after_landscape = False
        heading_on_new_landscape = False
        if stripped.startswith("#"):
            heading_after_landscape = landscape
            heading_on_new_landscape = open_landscape_if_image_follows(index + 1)
        if not heading_on_new_landscape:
            close_landscape()
            heading_after_landscape = False

        if stripped.startswith("#### "):
            paragraph = doc.add_paragraph(style="Heading 3")
            if heading_after_landscape:
                paragraph.paragraph_format.page_break_before = True
            add_inline(paragraph, stripped[5:], size=10.5, base_bold=True)
            index += 1
            continue

        if stripped.startswith("### "):
            paragraph = doc.add_paragraph(style="Heading 2")
            if heading_after_landscape:
                paragraph.paragraph_format.page_break_before = True
            add_inline(paragraph, stripped[4:], size=11.5, base_bold=True)
            index += 1
            continue

        if stripped.startswith("## "):
            paragraph = doc.add_paragraph(style="Heading 1")
            if heading_after_landscape:
                paragraph.paragraph_format.page_break_before = True
            add_inline(paragraph, stripped[3:], size=13.5, base_bold=True)
            index += 1
            continue

        if stripped.startswith("# "):
            paragraph = doc.add_paragraph(style="Title")
            if heading_after_landscape:
                paragraph.paragraph_format.page_break_before = True
            add_inline(paragraph, stripped[2:], size=17, base_bold=True)
            add_bottom_border(paragraph)
            index += 1
            continue

        if stripped.startswith(">"):
            block = []
            while index < len(lines) and lines[index].strip().startswith(">"):
                block.append(lines[index].strip()[1:].strip())
                index += 1
            paragraph = doc.add_paragraph()
            fmt = paragraph.paragraph_format
            fmt.left_indent = Cm(0.4)
            fmt.space_before = Pt(3)
            fmt.space_after = Pt(8)
            add_left_border(paragraph, sz="12")
            for line_index, quote_line in enumerate(block):
                if line_index:
                    paragraph.add_run().add_break()
                add_inline(paragraph, quote_line, size=10, base_italic=True)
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

        num = re.match(r"^(\d+)[.)]\s+(.*)$", stripped)
        if num:
            paragraph = doc.add_paragraph(style="List Number")
            paragraph.paragraph_format.space_after = Pt(3)
            paragraph.paragraph_format.line_spacing = 1.12
            body_text, index = collect_paragraph(num.group(2), index + 1)
            add_inline(paragraph, body_text)
            continue

        if stripped.startswith("- "):
            paragraph = doc.add_paragraph(style="List Bullet")
            paragraph.paragraph_format.space_after = Pt(3)
            paragraph.paragraph_format.line_spacing = 1.12
            body_text, index = collect_paragraph(stripped[2:], index + 1)
            add_inline(paragraph, body_text)
            continue

        paragraph = doc.add_paragraph()
        body_text, index = collect_paragraph(stripped, index + 1)
        add_inline(paragraph, body_text)

    # Retire une eventuelle section vide ajoutee a la fin (paysage -> portrait).
    doc.core_properties.title = title or footer_label
    doc.core_properties.author = ""
    doc.save(out_path)


def main():
    source = Path(sys.argv[1] if len(sys.argv) > 1 else "Fiche_Fonctionnalites.md")
    target = Path(sys.argv[2] if len(sys.argv) > 2 else "Fiche_Fonctionnalites.docx")
    label = sys.argv[3] if len(sys.argv) > 3 else "Document"
    title = sys.argv[4] if len(sys.argv) > 4 else label
    build(source.read_text(encoding="utf-8"), target, label, base_dir=source.parent, title=title)
    print(f"OK -> {target}")


if __name__ == "__main__":
    main()
