function escapePdf(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function wrap(text: string): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let line = "";
    for (const word of words) {
      const chunk = word.length > 88 ? word.slice(0, 88) : word;
      const next = line ? `${line} ${chunk}` : chunk;
      if (next.length > 88 && line) {
        lines.push(line);
        line = chunk;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

export function buildPdf(title: string, body: string): Buffer {
  const plain = `${title}\n\n${body}`.replace(/[^\x09\x0a\x0d\x20-\x7e]/g, " ");
  const lines = wrap(plain);
  const chunks: string[][] = [];
  const source = lines.length > 0 ? lines : [""];
  for (let index = 0; index < source.length; index += 46) chunks.push(source.slice(index, index + 46));

  const fontId = 3 + chunks.length * 2;
  const objects: string[] = [];
  objects.push("<< /Type /Catalog /Pages 2 0 R >>");
  const kids = chunks.map((_, index) => `${3 + index * 2} 0 R`).join(" ");
  objects.push(`<< /Type /Pages /Count ${chunks.length} /Kids [${kids}] >>`);

  for (const pageLines of chunks) {
    const commands = ["BT", "/F1 11 Tf", "54 750 Td", "14 TL"];
    pageLines.forEach((line, lineIndex) => {
      const shown = `(${escapePdf(line)}) Tj`;
      commands.push(lineIndex === 0 ? shown : `T* ${shown}`);
    });
    commands.push("ET");
    const stream = commands.join("\n");
    const contentId = objects.length + 2;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${fontId} 0 R >> >> >>`,
    );
    objects.push(`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`);
  }
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (const offset of offsets) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf);
}

export function safeFilename(name: string, extension: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${base || "document"}.${extension}`;
}
