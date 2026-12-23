import { jsPDF } from 'jspdf';

const cream = '#fff7f0';
const ink = '#2a1d13';
const orange = '#cc6829';
const margin = 48;
const lineHeight = 17;
const bodyFont = 11;
const fileName = 'nc-safaris-trip-summary.pdf';

// The built-in PDF font covers Western European text and the planner's punctuation.
const pdfText = /^[\n\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026\u20AC]*$/u;

async function loadLogo() {
  const logo = new Image();
  logo.src = '/media/155182aad753fb97.webp';
  await logo.decode();
  const canvas = document.createElement('canvas');
  canvas.width = logo.naturalWidth;
  canvas.height = logo.naturalHeight;
  canvas.getContext('2d')!.drawImage(logo, 0, 0);
  return { png: canvas.toDataURL('image/png'), aspect: canvas.height / canvas.width };
}

// Use the browser's font fallback for guest notes outside the built-in PDF font.
function browserText(value: string, width: number) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d')!;
  const font = `${bodyFont}px Arial, sans-serif`;
  context.font = font;
  const fits = (text: string) => context.measureText(text).width <= width;
  const lines: string[] = [];
  for (const paragraph of value.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (fits(next)) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      line = '';
      for (const character of word) {
        if (line && !fits(line + character)) {
          lines.push(line);
          line = '';
        }
        line += character;
      }
    }
    lines.push(line);
  }
  return {
    lines,
    image(start: number, end: number) {
      const scale = 3;
      canvas.width = Math.ceil(width * scale);
      canvas.height = (end - start) * lineHeight * scale;
      context.scale(scale, scale);
      context.font = font;
      context.fillStyle = ink;
      lines.slice(start, end).forEach((line, index) => context.fillText(line, 0, index * lineHeight + bodyFont));
      return canvas.toDataURL('image/png');
    },
  };
}

export async function downloadTripSummary(rows: readonly { label: string; value: string }[]) {
  const logo = await loadLogo();
  const pdf = new jsPDF({ format: 'a4', unit: 'pt', compress: true, putOnlyUsedFonts: true });
  const width = pdf.internal.pageSize.getWidth();
  const height = pdf.internal.pageSize.getHeight();
  const right = width - margin;
  const bottom = height - 89;
  const headerHeight = 112;
  let y = 0;
  pdf.setProperties({ title: 'Trip request summary', author: 'NC Safaris' });

  function drawPage(isFirst: boolean) {
    pdf.setFillColor(cream).rect(0, 0, width, height, 'F');
    pdf.setFillColor('#ffffff').rect(0, 0, width, headerHeight, 'F');
    pdf.setFillColor(orange).rect(0, headerHeight, width, 4, 'F');
    pdf.addImage(logo.png, 'PNG', margin, 20, 146, 146 * logo.aspect, 'nc-safaris-logo');
    pdf.setTextColor(ink).setFont('helvetica', 'bold').setFontSize(9);
    pdf.text('TANZANIA SAFARI PLANNER', right, 59, { align: 'right' });
    pdf.setTextColor(ink).setFontSize(isFirst ? 32 : 22);
    pdf.text('Trip request summary', margin, 170);
    if (isFirst) {
      pdf.setFont('helvetica', 'normal').setFontSize(11);
      pdf.text('Your preferences for a tailor-made trip with NC Safaris.', margin, 194);
    }
    y = isFirst ? 222 : 196;
  }

  drawPage(true);
  for (const { label, value } of rows) {
    if (!value) continue;
    const notes = label === 'Trip notes';
    const left = notes ? margin : margin + 126;
    const valueWidth = right - left;
    const text = value.replace(/\r\n?/g, '\n').replace(/[\u2011\u2013\u2014]/g, '-');
    const browser = pdfText.test(text) ? undefined : browserText(text, valueWidth);
    pdf.setFont('helvetica', 'normal').setFontSize(bodyFont);
    const lines: string[] = browser?.lines ?? pdf.splitTextToSize(text, valueWidth);
    const topPadding = notes ? 38 : 19;
    let index = 0;

    while (index < lines.length) {
      if (y + topPadding + lineHeight > bottom) {
        pdf.addPage();
        drawPage(false);
      }
      const lineCount = Math.min(lines.length - index, Math.floor((bottom - y - topPadding) / lineHeight));
      pdf.setDrawColor('#d8c9b6').setLineWidth(0.6).line(margin, y, right, y);
      pdf.setTextColor(ink).setFont('helvetica', 'bold').setFontSize(bodyFont);
      pdf.text(index === 0 ? label : `${label} (continued)`, margin, y + 22);
      pdf.setFont('helvetica', 'normal');
      const valueTop = y + topPadding - 8;
      if (browser) {
        pdf.addImage(browser.image(index, index + lineCount), 'PNG', left, valueTop, valueWidth, lineCount * lineHeight);
      } else {
        lines.slice(index, index + lineCount).forEach((line, offset) => {
          pdf.text(line, left, valueTop + bodyFont + offset * lineHeight);
        });
      }
      y += topPadding + lineCount * lineHeight + 7;
      index += lineCount;
    }
  }

  const totalPages = pdf.getNumberOfPages();
  for (let page = 1; page <= totalPages; page++) {
    pdf.setPage(page);
    pdf.setDrawColor('#d8c9b6').line(margin, height - 63, right, height - 63);
    pdf.setTextColor(ink).setFont('helvetica', 'normal').setFontSize(9);
    pdf.textWithLink('ncsafaris.com', margin, height - 42, { url: 'https://ncsafaris.com/' });
    pdf.text(`${page} / ${totalPages}`, right, height - 42, { align: 'right' });
  }
  pdf.save(fileName);
}
