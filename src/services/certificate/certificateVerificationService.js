import { studentCertificateService } from '../portal.service.js';

export const certificateVerificationService = {
  verifyById: (certificateId) => studentCertificateService.verifyPublic(certificateId),
};
