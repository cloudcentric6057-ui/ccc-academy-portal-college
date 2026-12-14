const STATUS_META = {
  IN_PROGRESS: {
    label: 'In progress',
    bannerLead: 'You are on track for your certificate.',
    bannerBody: 'It will be issued automatically once all programme requirements below are met.',
    tone: 'blue',
  },
  ELIGIBLE: {
    label: 'Eligible',
    bannerLead: 'All mandatory requirements are met!',
    bannerBody: 'Request official certificate issuance or download once approved by the academy.',
    tone: 'green',
  },
  PENDING_VERIFICATION: {
    label: 'Pending verification',
    bannerLead: 'Your certificate request is under review.',
    bannerBody: 'An academy administrator is verifying your completion record for official issuance.',
    tone: 'amber',
  },
  APPROVED: {
    label: 'Approved',
    bannerLead: 'Your certificate has been approved!',
    bannerBody: 'Download your official PDF or share your verified credential link below.',
    tone: 'green',
  },
  ISSUED: {
    label: 'Issued',
    bannerLead: 'Congratulations — your Completion Certificate is issued!',
    bannerBody: 'Download your official PDF, print a copy, or share your verified credential link.',
    tone: 'green',
  },
  REJECTED: {
    label: 'Rejected',
    bannerLead: 'Your previous certificate request needs attention.',
    bannerBody: 'Review the feedback below and resolve any pending items.',
    tone: 'red',
  },
  REVOKED: {
    label: 'Revoked',
    bannerLead: 'This certificate has been revoked.',
    bannerBody: 'Contact your academy coordinator or administrator for details.',
    tone: 'red',
  },
};

export function getCertificateStatusMeta(status) {
  return STATUS_META[status] || STATUS_META.IN_PROGRESS;
}
