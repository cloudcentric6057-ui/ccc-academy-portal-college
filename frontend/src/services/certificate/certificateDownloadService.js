import { studentCertificateService } from '../portal.service.js';

export const certificateDownloadService = {
  async downloadPdf(certificateId) {
    const blob = await studentCertificateService.downloadBlob();
    const fileBlob = blob instanceof Blob ? blob : new Blob([blob], { type: 'application/pdf' });
    const url = URL.createObjectURL(fileBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `certificate-${certificateId || 'completion'}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },
};
