import { studentCertificateService } from '../portal.service.js';

export const certificateService = {
  getOverview: () => studentCertificateService.overview(),
  getEligibility: () => studentCertificateService.eligibility(),
  getProgress: () => studentCertificateService.progress(),
  getRequirements: () => studentCertificateService.requirements(),
  getPreview: () => studentCertificateService.preview(),
  getStatus: () => studentCertificateService.status(),
  requestCertificate: () => studentCertificateService.request(),
};
