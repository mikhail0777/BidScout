"""One bounded job per process. Only the parent supplies configuration and operation."""
import io
import json
import os
import re
import sys


def limit_memory():
    if os.name != "nt":
        import resource
        resource.setrlimit(resource.RLIMIT_AS, (768 << 20, 768 << 20))
        return
    # Windows x64 JOBOBJECT_EXTENDED_LIMIT_INFORMATION, process commit limit.
    import ctypes as c
    from ctypes import wintypes as w
    api = c.WinDLL("kernel32", use_last_error=True)
    api.CreateJobObjectW.restype = w.HANDLE
    job = w.HANDLE(api.CreateJobObjectW(None, None))
    limits = c.create_string_buffer(144)
    c.c_uint.from_buffer(limits, 16).value = 0x100
    c.c_size_t.from_buffer(limits, 112).value = 768 << 20
    if not (job and api.SetInformationJobObject(job, 9, limits, len(limits))
            and api.AssignProcessToJobObject(job, w.HANDLE(-1))):
        raise RuntimeError("Memory cap unavailable")


def inspect_pdf(raw):
    import pypdfium2 as pdfium
    from pypdf import PdfReader
    from pypdf.generic import DictionaryObject, ArrayObject, IndirectObject
    if not raw.startswith(b"%PDF-") or not raw.rstrip().endswith(b"%%EOF"):
        raise ValueError()
    reader = PdfReader(io.BytesIO(raw), strict=True)
    if reader.is_encrypted or not 1 <= len(reader.pages) <= 80:
        raise ValueError()
    forbidden = {"/JavaScript", "/JS", "/Launch", "/OpenAction", "/AA", "/RichMedia",
                 "/EmbeddedFiles", "/EF", "/SubmitForm", "/ImportData", "/XFA", "/GoToR"}
    stack, seen = [reader.root_object], set()
    while stack:
        obj = stack.pop()
        if isinstance(obj, IndirectObject):
            if obj.idnum in seen:
                continue
            seen.add(obj.idnum)
            obj = obj.get_object()
        if isinstance(obj, DictionaryObject):
            if forbidden.intersection(obj) or str(obj.get("/S")) in forbidden:
                raise ValueError()
            stack.extend(obj.values())
        elif isinstance(obj, ArrayObject):
            stack.extend(obj)
        if len(seen) > 30000 or len(stack) > 100000:
            raise ValueError()

    pdf = pdfium.PdfDocument(raw)
    if len(pdf) != len(reader.pages) or pdf.count_attachments():
        raise ValueError()
    pages = []
    remaining = 240000
    for page in pdf:
        text = page.get_textpage().get_text_bounded().replace("\r", "").strip()
        status = "Text"
        if len(re.sub(r"\s", "", text)) < 35:
            status = "Possible scan"
            if os.getenv("BIDSCOUT_OCR") == "1":
                try:
                    import tesserocr
                    bitmap = page.render(scale=2100/max(page.get_size()))
                    with tesserocr.PyTessBaseAPI(path=os.path.abspath(".local/ocr"), lang="eng+fra") as api:
                        api.SetImage(bitmap.to_pil())
                        recognized = api.GetUTF8Text().strip()
                    bitmap.close()
                    if recognized:
                        text, status = recognized, "OCR - verify"
                except Exception:
                    status = "OCR failed"
        text = text.replace("\x00", "")
        if len(text) > min(remaining, 20000):
            status = "Truncated"
            text = text[:min(remaining, 20000)]
        remaining -= len(text)
        pages.append(dict(text=text, status=status))
        page.close()
    return json.dumps(pages).encode()


def export_pdf(sections, out):
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.lib.pagesizes import letter
    from reportlab.platypus import SimpleDocTemplate, Paragraph
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from xml.sax.saxutils import escape
    for name, path in [("Body", "arial.ttf"), ("Bold", "arialbd.ttf")]:
        pdfmetrics.registerFont(TTFont(name, os.path.join(os.environ["SystemRoot"], "Fonts", path)))
    doc = SimpleDocTemplate(out, pagesize=letter, title="Proposal draft")
    def style(name, size, color, **opts):
        return ParagraphStyle(name, fontName=name, fontSize=size, leading=size*1.35,
                              textColor=color, spaceAfter=6, **opts)
    title = style("Bold", 22, "#152C32")
    heading = style("Bold", 14, "#086451", spaceBefore=12, keepWithNext=True)
    body = style("Body", 11.5, "#152C32")
    def footer(canvas, doc):
        canvas.setFont("Body", 10)
        canvas.drawString(78, 44, "Draft for review")
        canvas.drawRightString(534, 44, str(doc.page))
    story = [Paragraph("Proposal draft", title)]
    for name, text in sections.items():
        story.append(Paragraph(escape(name), heading))
        story.extend(Paragraph(escape(line), body) for line in text.splitlines() if line.strip())
    doc.build(story, onFirstPage=footer, onLaterPages=footer)


def export_word(sections, out):
    from docx import Document
    from docx.shared import Pt, Inches, RGBColor
    from docx.oxml import OxmlElement, ns
    doc = Document()
    page = doc.sections[0]
    page.left_margin = page.right_margin = Inches(1)
    page.page_height, page.page_width = Inches(11), Inches(8.5)
    for key, size, color in [("Normal", 12, "152C32"), ("Title", 22, "152C32"),
                              ("Heading 1", 15, "086451")]:
        style = doc.styles[key]
        style.font.name, style.font.size = "Arial", Pt(size)
        style.font.color.rgb = RGBColor.from_string(color)
        style.font.bold = key != "Normal"
        for attr in ["asciiTheme", "hAnsiTheme"]:
            style.element.rPr.rFonts.attrib.pop(ns.qn("w:"+attr), None)
        fmt = style.paragraph_format
        fmt.space_before, fmt.space_after, fmt.line_spacing = Pt(12 if key == "Heading 1" else 0), Pt(6), 1.1
        for border in style.element.xpath("./w:pPr/w:pBdr"):
            border.getparent().remove(border)
    doc.add_heading("Proposal draft", 0)
    for name, text in sections.items():
        doc.add_heading(name, 1)
        for line in text.splitlines():
            if line.strip():
                doc.add_paragraph(line)
    footer = page.footer.paragraphs[0]
    footer.add_run("Draft for review      ").font.size = Pt(10)
    field = OxmlElement("w:fldSimple")
    field.set(ns.qn("w:instr"), "PAGE")
    footer._p.append(field)
    doc.save(out)


if __name__ == "__main__":
    limit_memory()
    data = sys.stdin.buffer.read(5242881)
    mode = sys.argv[1]
    if mode == "read":
        sys.stdout.buffer.write(inspect_pdf(data))
    else:
        target = io.BytesIO()
        {"pdf": export_pdf, "docx": export_word}[mode](json.loads(data), target)
        sys.stdout.buffer.write(target.getvalue())
