/**
 * Client-side document import utilities for .docx, .pdf, and .txt files.
 * Uses dynamic imports so Next.js SSR stays clean and fast.
 */

type PdfJsLike = {
  GlobalWorkerOptions: { workerSrc: string };
  version?: string;
  getDocument: (params: { data: ArrayBuffer }) => {
    promise: Promise<{
      numPages: number;
      getPage: (n: number) => Promise<{
        getTextContent: () => Promise<{ items: Array<{ str?: string; hasEOL?: boolean }> }>;
        getViewport: (opts: { scale: number }) => { width: number; height: number };
        render: (opts: {
          canvasContext: CanvasRenderingContext2D;
          viewport: { width: number; height: number };
        }) => { promise: Promise<void> };
      }>;
    }>;
  };
};

async function loadPdfJs(): Promise<PdfJsLike> {
  const pdfjs = (await import('pdfjs-dist')) as unknown as PdfJsLike;
  const ver = pdfjs.version || '4.8.69';
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${ver}/build/pdf.worker.min.mjs`;
  }
  return pdfjs;
}

/** Extracts plain text from a Word (.docx), PDF (.pdf), or Text (.txt) file. */
export async function extractTextFromDocument(file: File): Promise<string> {
  const name = file.name.toLowerCase();

  if (name.endsWith('.txt') || name.endsWith('.md') || file.type === 'text/plain') {
    return await file.text();
  }

  if (name.endsWith('.docx')) {
    const arrayBuffer = await file.arrayBuffer();
    const mammothMod = await import('mammoth');
    const mammoth = mammothMod.default || mammothMod;
    const result = await mammoth.extractRawText({ arrayBuffer });
    return (result.value || '').trim();
  }

  if (name.endsWith('.pdf') || file.type === 'application/pdf') {
    const arrayBuffer = await file.arrayBuffer();
    const pdfjs = await loadPdfJs();
    const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
    const pages: string[] = [];

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      let pageText = '';
      for (const item of content.items) {
        if (typeof item.str === 'string') {
          pageText += item.str + (item.hasEOL ? '\n' : ' ');
        }
      }
      pages.push(pageText.trim());
    }
    return pages.filter(Boolean).join('\n\n');
  }

  throw new Error('Unsupported file format. Please upload a .docx, .pdf, or .txt file.');
}

/**
 * Renders every page of a multi-page scanned OMR PDF into JPEG Data URLs
 * so they can be batch-graded through the optical scanner.
 */
export async function renderPdfPagesToImages(
  file: File,
  scale: number = 1.8
): Promise<Array<{ pageNumber: number; dataUrl: string }>> {
  const arrayBuffer = await file.arrayBuffer();
  const pdfjs = await loadPdfJs();
  const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
  const outputs: Array<{ pageNumber: number; dataUrl: string }> = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;
    outputs.push({
      pageNumber: i,
      dataUrl: canvas.toDataURL('image/jpeg', 0.92),
    });
  }

  return outputs;
}
