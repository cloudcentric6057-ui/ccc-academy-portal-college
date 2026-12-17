export function resolveTemplateDisplay(template, student, certificate) {
  const cfg = template?.config || {};
  const issueDateFormatted = certificate?.issueDate
    ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(
        new Date(certificate.issueDate),
      )
    : null;

  return {
    institutionName: cfg.institutionName || 'CloudCentric Infotech Pvt. Ltd.',
    academyName: cfg.academyName || 'CloudCentric Academy',
    heading: cfg.title || 'CERTIFICATE OF COMPLETION',
    subtitle: cfg.subtitle || 'THIS IS TO CERTIFY THAT',
    courseTitle:
      cfg.courseTitle ||
      student?.programmeName ||
      'Salesforce Industry Elective Training Programme',
    signatoryName: cfg.signatoryName || 'Pradip Kr. Shukla',
    signatoryTitle: cfg.signatoryTitle || 'Director, CloudCentric Infotech Pvt. Ltd.',
    footerText: cfg.footerText || 'CloudCentric Academy Certificate Verification',
    issueDateFormatted,
    logoPath: template?.logoPath || '/brand-logo.png',
    signaturePath: template?.signaturePath || null,
  };
}
