import { jsPDF } from 'jspdf';
import type { PortfolioData } from '../types/portfolio';

function sanitizePdfText(input: string | undefined): string {
  if (!input) return '';
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2014/g, ' - ')
    .replace(/\u2013/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\u00B7\u2022]/g, '|')
    .replace(/[^\x20-\x7E\u00A0-\xFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function generateResumePdf(portfolio: PortfolioData): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 46;
  const marginTop = 48;
  const marginBottom = 46;
  const contentWidth = pageWidth - marginX * 2;
  let y = marginTop;

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - marginBottom) {
      doc.addPage();
      y = marginTop;
    }
  };

  const drawHairline = (gapBefore = 6, gapAfter = 14) => {
    y += gapBefore;
    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.75);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += gapAfter;
  };

  const drawSectionHeading = (title: string) => {
    ensureSpace(34);
    y += 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(17, 18, 20);
    doc.text(sanitizePdfText(title), marginX, y);

    const textWidth = doc.getTextWidth(sanitizePdfText(title));
    doc.setDrawColor(37, 99, 235);
    doc.setLineWidth(1.4);
    doc.line(marginX, y + 4, marginX + Math.min(textWidth, 42), y + 4);

    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.6);
    doc.line(marginX + Math.min(textWidth, 42) + 4, y + 4, pageWidth - marginX, y + 4);
    y += 18;
  };

  const drawWrappedText = (
    text: string,
    fontSize: number,
    color: [number, number, number],
    fontStyle: 'normal' | 'bold' | 'italic' = 'normal',
    lineHeightRatio = 1.4,
    indent = 0
  ) => {
    const clean = sanitizePdfText(text);
    if (!clean) return;
    doc.setFont('helvetica', fontStyle);
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(clean, contentWidth - indent) as string[];
    const step = fontSize * lineHeightRatio;
    for (const line of lines) {
      ensureSpace(step + 2);
      doc.text(line, marginX + indent, y);
      y += step;
    }
  };

  const drawSplitRow = (
    leftText: string,
    rightText: string,
    leftSize = 10,
    rightSize = 8.8
  ) => {
    const cleanLeft = sanitizePdfText(leftText);
    const cleanRight = sanitizePdfText(rightText);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(rightSize);
    const rightWidth = cleanRight ? doc.getTextWidth(cleanRight) + 14 : 0;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(leftSize);
    const maxLeftWidth = Math.max(160, contentWidth - rightWidth);
    const leftLines = doc.splitTextToSize(cleanLeft, maxLeftWidth) as string[];
    const step = leftSize * 1.32;

    ensureSpace(leftLines.length * step + 14);

    if (cleanRight) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(rightSize);
      doc.setTextColor(113, 113, 122);
      doc.text(cleanRight, pageWidth - marginX, y, { align: 'right' });
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(leftSize);
    doc.setTextColor(17, 18, 20);
    for (const line of leftLines) {
      doc.text(line, marginX, y);
      y += step;
    }
  };

  // ================= HEADER =================
  const ownerName = sanitizePdfText(portfolio.name) || 'Resume Summary';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(17, 18, 20);
  doc.text(ownerName, marginX, y);
  y += 18;

  const roleLine = [portfolio.role, portfolio.location]
    .map(sanitizePdfText)
    .filter(Boolean)
    .join('  |  ');
  if (roleLine) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(37, 99, 235);
    doc.text(roleLine, marginX, y);
    y += 16;
  }

  const contactItems = [
    portfolio.email,
    portfolio.phone,
    portfolio.socials.linkedin,
    portfolio.socials.github,
    ...portfolio.customLinks.slice(0, 2).map((l) => `${l.label}: ${l.url}`),
  ]
    .map(sanitizePdfText)
    .filter(Boolean);

  if (contactItems.length > 0) {
    drawWrappedText(contactItems.join('  |  '), 8.6, [82, 82, 91], 'normal', 1.45);
  }

  if (portfolio.availability?.trim()) {
    drawWrappedText(
      `Availability: ${portfolio.availability}`,
      8.6,
      [113, 113, 122],
      'italic',
      1.35
    );
  }

  drawHairline(4, 14);

  // ================= PROFILE SUMMARY =================
  const summaryText = portfolio.lead || portfolio.aboutParagraphs[0] || '';
  if (summaryText) {
    drawSectionHeading('Profile Summary');
    drawWrappedText(summaryText, 9.5, [63, 63, 70], 'normal', 1.45);
    if (
      portfolio.aboutParagraphs[0] &&
      portfolio.aboutParagraphs[0] !== summaryText
    ) {
      y += 4;
      drawWrappedText(
        portfolio.aboutParagraphs[0],
        9.2,
        [82, 82, 91],
        'normal',
        1.42
      );
    }
    y += 4;
  }

  // ================= EDUCATION (SCHOOL & COLLEGE) =================
  if (portfolio.education.length > 0) {
    drawSectionHeading('Education');
    for (const edu of portfolio.education) {
      drawSplitRow(edu.degree, edu.period, 10, 8.8);
      const subParts = [
        edu.institution,
        edu.level,
        edu.location,
        edu.grade ? `Grade: ${edu.grade}` : '',
      ]
        .map(sanitizePdfText)
        .filter(Boolean)
        .join('  |  ');
      if (subParts) {
        drawWrappedText(subParts, 8.9, [82, 82, 91], 'normal', 1.38);
      }
      if (edu.highlights) {
        y += 2;
        drawWrappedText(edu.highlights, 9, [63, 63, 70], 'normal', 1.4);
      }
      y += 8;
    }
  }

  // ================= CERTIFICATES & LICENSES =================
  if (portfolio.certificates.length > 0) {
    drawSectionHeading('Certificates & Licenses');
    for (const cert of portfolio.certificates) {
      drawSplitRow(cert.title, cert.year, 9.8, 8.8);
      const certMeta = [
        cert.issuer,
        cert.credentialId ? `ID: ${cert.credentialId}` : '',
        cert.credentialUrl || '',
      ]
        .map(sanitizePdfText)
        .filter(Boolean)
        .join('  |  ');
      if (certMeta) {
        drawWrappedText(certMeta, 8.8, [82, 82, 91], 'normal', 1.38);
      }
      y += 6;
    }
  }

  // ================= EXPERIENCE =================
  if (portfolio.experience.length > 0) {
    drawSectionHeading('Experience');
    for (const exp of portfolio.experience) {
      drawSplitRow(
        `${exp.role} - ${exp.company}`,
        [exp.period, exp.location].filter(Boolean).join('  |  '),
        10,
        8.6
      );
      if (exp.impact) {
        drawWrappedText(exp.impact, 9.1, [63, 63, 70], 'normal', 1.42);
      }
      y += 8;
    }
  }

  // ================= SKILLS & CAPABILITIES =================
  if (portfolio.capabilities.length > 0) {
    drawSectionHeading('Skills & Capabilities');
    for (const cap of portfolio.capabilities) {
      const line = `${cap.group}: ${cap.items.join(', ')}`;
      drawWrappedText(line, 9.1, [63, 63, 70], 'normal', 1.42);
      y += 3;
    }
    y += 4;
  }

  // ================= SELECTED PROJECTS =================
  if (portfolio.projects.length > 0) {
    drawSectionHeading('Selected Projects');
    for (const project of portfolio.projects.slice(0, 6)) {
      drawSplitRow(
        `${project.title} (${project.category})`,
        [project.year, project.client].filter(Boolean).join('  |  '),
        9.8,
        8.6
      );
      const projectDesc = project.summary || project.subtitle;
      if (projectDesc) {
        drawWrappedText(projectDesc, 9, [63, 63, 70], 'normal', 1.4);
      }
      const linksLine = [
        project.liveUrl ? `Live: ${project.liveUrl}` : '',
        project.repoUrl ? `Repo: ${project.repoUrl}` : '',
      ]
        .filter(Boolean)
        .join('  |  ');
      if (linksLine) {
        drawWrappedText(linksLine, 8.4, [37, 99, 235], 'normal', 1.35);
      }
      y += 7;
    }
  }

  // ================= PAGE FOOTERS =================
  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);
    doc.setDrawColor(235, 235, 238);
    doc.setLineWidth(0.5);
    doc.line(marginX, pageHeight - 32, pageWidth - marginX, pageHeight - 32);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(161, 161, 170);
    doc.text(`${ownerName} - Resume Summary`, marginX, pageHeight - 20);
    doc.text(`Page ${page} of ${totalPages}`, pageWidth - marginX, pageHeight - 20, {
      align: 'right',
    });
  }

  const fileSlug = ownerName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  doc.save(`${fileSlug || 'portfolio'}-resume-summary.pdf`);
}
