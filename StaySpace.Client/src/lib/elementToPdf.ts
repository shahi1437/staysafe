/**
 * Saves part of the page as an A4 PDF. The page is drawn as a picture first,
 * because PDF fonts cannot join Bangla letters correctly.
 */
export async function saveElementAsPdf(element: HTMLElement, fileName: string) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas-pro'), import('jspdf')]);
  const canvas = await html2canvas(element, {
    scale: 2,
    backgroundColor: '#ffffff',
    windowWidth: 1024,
    onclone: (copy) => {
      // Always print in the light theme, whatever the visitor uses on screen.
      copy.documentElement.className = 'theme-light';
      copy.documentElement.setAttribute('data-theme', 'light');
    },
  });

  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const margin = 10;
  const width = pdf.internal.pageSize.getWidth() - margin * 2;
  const height = pdf.internal.pageSize.getHeight() - margin * 2;
  const pageHeightPx = Math.floor((canvas.width * height) / width);

  for (let top = 0; top < canvas.height; top += pageHeightPx) {
    const slice = document.createElement('canvas');
    slice.width = canvas.width;
    slice.height = Math.min(pageHeightPx, canvas.height - top);
    slice.getContext('2d')!.drawImage(canvas, 0, -top);
    if (top > 0) pdf.addPage();
    pdf.addImage(slice.toDataURL('image/jpeg', 0.92), 'JPEG', margin, margin, width, (slice.height * width) / canvas.width);
  }
  pdf.save(fileName);
}
