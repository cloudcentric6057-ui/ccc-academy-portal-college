import React, { useCallback, useEffect, useState } from 'react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import Icon from '../../components/common/Icon.jsx';
import Tabs from '../../components/common/Tabs.jsx';
import PaginationBar from '../../components/common/PaginationBar.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import Modal from '../../components/common/Modal.jsx';
import SearchableSelect from '../../components/common/SearchableSelect.jsx';
import { Badge } from '../../components/common/Badge.jsx';
import { inquiriesService } from '../../services/portal.service.js';
import { INQUIRY_FORM_OPTIONS } from '../../data/homepageData.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { btnClass, INPUT_CLS, SELECT_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'RECEIVED', label: 'RECEIVED' },
  { value: 'IN_REVIEW', label: 'IN_REVIEW' },
  { value: 'CONTACTED', label: 'CONTACTED' },
  { value: 'RESOLVED', label: 'RESOLVED' },
  { value: 'SPAM', label: 'SPAM' },
];

function statusTone(status) {
  if (status === 'RESOLVED') return 'green';
  if (status === 'CONTACTED') return 'teal';
  if (status === 'IN_REVIEW') return 'orange';
  if (status === 'SPAM') return 'red';
  return 'blue';
}

export default function InquiriesPage() {
  const showToast = useToast();
  const confirm = useConfirm();

  const [activeTab, setActiveTab] = useState('list');
  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 1, limit: 10 });
  const [search, setSearch] = useState('');
  const [ipFilter, setIpFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [inquiryTypeFilter, setInquiryTypeFilter] = useState('');
  const [trackFilter, setTrackFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [selectedInquiry, setSelectedInquiry] = useState(null);

  const [securityForm, setSecurityForm] = useState({
    ipPreventionEnabled: true,
    restrictionMinutes: 30,
    maxSubmissionsPerIp: 1,
    emailPreventionEnabled: true,
    captchaEnabled: false,
    trustedIpsText: '',
    trustedProxiesText: '',
  });
  const [loadingSecurity, setLoadingSecurity] = useState(false);
  const [savingSecurity, setSavingSecurity] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await inquiriesService.list({
        search: search || undefined,
        ipAddress: ipFilter || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        inquiryType: inquiryTypeFilter || undefined,
        preferredTrack: trackFilter || undefined,
        submissionStatus: statusFilter || undefined,
        page,
        limit: 10,
      });
      setData(res);
    } catch (e) {
      showToast(e.message || 'Could not load website inquiries.', 'error');
    } finally {
      setLoading(false);
    }
  }, [
    search,
    ipFilter,
    dateFrom,
    dateTo,
    inquiryTypeFilter,
    trackFilter,
    statusFilter,
    page,
    showToast,
  ]);

  const loadSecuritySettings = useCallback(async () => {
    if (typeof inquiriesService?.getSecuritySettings !== 'function') return;
    setLoadingSecurity(true);
    try {
      const s = await inquiriesService.getSecuritySettings();
      if (s) {
        setSecurityForm({
          ipPreventionEnabled: Boolean(s.ipPreventionEnabled),
          restrictionMinutes: Number(s.restrictionMinutes) || 30,
          maxSubmissionsPerIp: Number(s.maxSubmissionsPerIp) || 1,
          emailPreventionEnabled: Boolean(s.emailPreventionEnabled),
          captchaEnabled: Boolean(s.captchaEnabled),
          trustedIpsText: Array.isArray(s.trustedIps) ? s.trustedIps.join('\n') : '',
          trustedProxiesText: Array.isArray(s.trustedProxies) ? s.trustedProxies.join('\n') : '',
        });
      }
    } catch (e) {
      showToast(e.message || 'Could not load inquiry security settings.', 'error');
    } finally {
      setLoadingSecurity(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (activeTab === 'security') {
      loadSecuritySettings();
    }
  }, [activeTab, loadSecuritySettings]);

  const handleStatusChange = async (inq, nextStatus) => {
    try {
      await inquiriesService.updateStatus(inq.id, nextStatus);
      showToast(`Status updated to ${nextStatus}.`);
      setData((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === inq.id ? { ...item, submissionStatus: nextStatus } : item,
        ),
      }));
      if (selectedInquiry?.id === inq.id) {
        setSelectedInquiry((prev) => (prev ? { ...prev, submissionStatus: nextStatus } : prev));
      }
    } catch (e) {
      showToast(e.message || 'Could not update inquiry status.', 'error');
    }
  };

  const handleDelete = (item) => {
    confirm({
      title: 'Delete inquiry?',
      message: `Remove inquiry from "${item.fullName}" (${item.organization})?`,
      confirmLabel: 'Delete inquiry',
      onConfirm: async () => {
        await inquiriesService.remove(item.id);
        showToast('Inquiry deleted.');
        load();
      },
    });
  };

  const handleSaveSecurity = async (e) => {
    e.preventDefault();
    setSavingSecurity(true);
    try {
      const trustedIps = securityForm.trustedIpsText
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const trustedProxies = securityForm.trustedProxiesText
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const saved = await inquiriesService.updateSecuritySettings({
        ipPreventionEnabled: Boolean(securityForm.ipPreventionEnabled),
        restrictionMinutes: Math.min(10080, Math.max(1, Number(securityForm.restrictionMinutes) || 30)),
        maxSubmissionsPerIp: Math.min(100, Math.max(1, Number(securityForm.maxSubmissionsPerIp) || 1)),
        emailPreventionEnabled: Boolean(securityForm.emailPreventionEnabled),
        captchaEnabled: Boolean(securityForm.captchaEnabled),
        trustedIps,
        trustedProxies,
      });

      setSecurityForm({
        ipPreventionEnabled: Boolean(saved.ipPreventionEnabled),
        restrictionMinutes: Number(saved.restrictionMinutes) || 30,
        maxSubmissionsPerIp: Number(saved.maxSubmissionsPerIp) || 1,
        emailPreventionEnabled: Boolean(saved.emailPreventionEnabled),
        captchaEnabled: Boolean(saved.captchaEnabled),
        trustedIpsText: Array.isArray(saved.trustedIps) ? saved.trustedIps.join('\n') : '',
        trustedProxiesText: Array.isArray(saved.trustedProxies) ? saved.trustedProxies.join('\n') : '',
      });
      showToast('Inquiry security settings saved.');
    } catch (err) {
      showToast(err.message || 'Unable to save security settings.', 'error');
    } finally {
      setSavingSecurity(false);
    }
  };

  const inquiryTypeOptions = [
    { value: '', label: 'All Inquiry Types' },
    ...INQUIRY_FORM_OPTIONS.inquiryTypes,
  ];
  const trackOptions = [
    { value: '', label: 'All Tracks' },
    ...INQUIRY_FORM_OPTIONS.tracks,
  ];

  return (
    <>
      <PageHeader
        title="Website Inquiries"
        sub="Homepage partnership proposals, IP tracking, and duplicate submission protection"
        actions={
          <button
            type="button"
            className={btnClass('secondary')}
            onClick={() => (activeTab === 'list' ? load() : loadSecuritySettings())}
          >
            <Icon name="refresh" size={16} /> Refresh
          </button>
        }
      />

      <Card flush>
        <div className="px-4 sm:px-[22px] pt-4 pb-3 border-b border-[#edf2f5] flex items-center justify-between gap-3 flex-wrap">
          <Tabs
            tabs={[
              { id: 'list', label: `Inquiries (${data.total || 0})` },
              { id: 'security', label: 'Inquiry Security Settings' },
            ]}
            active={activeTab}
            onChange={setActiveTab}
          />
        </div>

        {activeTab === 'list' ? (
          <>
            <div className="px-4 sm:px-[22px] pt-4 pb-3 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex gap-2.5 flex-wrap items-center w-full lg:w-auto">
                <div className="relative w-full sm:w-[240px]">
                  <Icon
                    name="search"
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4d595e]"
                  />
                  <input
                    type="search"
                    className={`${INPUT_CLS} !pl-9`}
                    placeholder="Search name, email, college, IP…"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                  />
                </div>

                <input
                  type="text"
                  aria-label="Filter by IP address"
                  className={`${INPUT_CLS} w-full sm:!w-[165px] font-mono text-[12.5px]`}
                  placeholder="Filter IP address…"
                  value={ipFilter}
                  onChange={(e) => {
                    setIpFilter(e.target.value);
                    setPage(1);
                  }}
                />

                <input
                  type="date"
                  aria-label="Submitted from date"
                  className={`${INPUT_CLS} w-full sm:!w-auto text-[12.5px]`}
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    setPage(1);
                  }}
                />

                <input
                  type="date"
                  aria-label="Submitted to date"
                  className={`${INPUT_CLS} w-full sm:!w-auto text-[12.5px]`}
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setPage(1);
                  }}
                />

                <div className="w-full sm:w-auto sm:min-w-[195px]">
                  <SearchableSelect
                    aria-label="Filter by Inquiry Type"
                    className={SELECT_CLS}
                    value={inquiryTypeFilter}
                    options={inquiryTypeOptions}
                    searchPlaceholder="Search inquiry type..."
                    onChange={(e) => {
                      setInquiryTypeFilter(e.target.value);
                      setPage(1);
                    }}
                  />
                </div>

                <div className="w-full sm:w-auto sm:min-w-[195px]">
                  <SearchableSelect
                    aria-label="Filter by Track of Interest"
                    className={SELECT_CLS}
                    value={trackFilter}
                    options={trackOptions}
                    searchPlaceholder="Search track..."
                    onChange={(e) => {
                      setTrackFilter(e.target.value);
                      setPage(1);
                    }}
                  />
                </div>

                <div className="w-full sm:w-auto sm:min-w-[155px]">
                  <SearchableSelect
                    aria-label="Filter by Submission Status"
                    className={SELECT_CLS}
                    value={statusFilter}
                    options={STATUS_OPTIONS}
                    searchPlaceholder="Search status..."
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setPage(1);
                    }}
                  />
                </div>
              </div>

              <span className="text-[12.5px] font-semibold text-[#4d595e]">
                {data.total || 0} total {data.total === 1 ? 'inquiry' : 'inquiries'}
              </span>
            </div>

            {loading ? (
              <p className="p-6 text-[#4d595e]">Loading website inquiries…</p>
            ) : data.items?.length ? (
              <>
                <div className="overflow-x-auto">
                  <table className={TABLE_CLS}>
                    <thead>
                      <tr>
                        <th className={TH_CLS}>Lead / Contact</th>
                        <th className={TH_CLS}>University / Organization</th>
                        <th className={TH_CLS}>Enquiring As</th>
                        <th className={TH_CLS}>Track of Interest</th>
                        <th className={TH_CLS}>Cohort Size / Goals</th>
                        <th className={TH_CLS}>IP Address</th>
                        <th className={TH_CLS}>Submitted</th>
                        <th className={TH_CLS}>Status</th>
                        <th className={TH_CLS}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.items.map((inq) => (
                        <tr key={inq.id} className={TBODY_TR_CLS}>
                          <td className={TD_CLS}>
                            <div className="font-bold text-[#141c24]">{inq.fullName}</div>
                            <div className="text-[12px] text-[#1a6fe0] break-all">{inq.email}</div>
                            {inq.phone && inq.phone !== 'Not provided' ? (
                              <div className="text-[12px] text-[#4d595e]">{inq.phone}</div>
                            ) : null}
                          </td>
                          <td className={TD_CLS}>
                            <div className="font-semibold text-[#141c24]">{inq.organization}</div>
                            {inq.city && inq.city !== 'Pan-India' ? (
                              <div className="text-[12px] text-[#4d595e]">{inq.city}</div>
                            ) : null}
                          </td>
                          <td className={TD_CLS}>
                            <Badge tone="blue">{inq.inquiryType}</Badge>
                          </td>
                          <td className={TD_CLS}>
                            <Badge tone="purple">{inq.preferredTrack}</Badge>
                          </td>
                          <td className={`${TD_CLS} max-w-[220px]`}>
                            <p className="text-[12.5px] text-[#4d595e] line-clamp-2">
                              {inq.message || '—'}
                            </p>
                          </td>
                          <td className={TD_CLS}>
                            <span className="font-mono text-[12px] px-2 py-0.5 rounded bg-[#f4f8fa] text-[#1b2124]">
                              {inq.ipAddress || '—'}
                            </span>
                          </td>
                          <td className={`${TD_CLS} text-[12px] text-[#4d595e] whitespace-nowrap`}>
                            {new Date(inq.submittedAt || inq.createdAt).toLocaleString()}
                          </td>
                          <td className={TD_CLS}>
                            <Badge tone={statusTone(inq.submissionStatus)}>
                              {inq.submissionStatus || 'RECEIVED'}
                            </Badge>
                          </td>
                          <td className={TD_CLS}>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                className={btnClass('ghost', { sm: true })}
                                onClick={() => setSelectedInquiry(inq)}
                                aria-label={`View inquiry from ${inq.fullName}`}
                              >
                                <Icon name="eye" size={14} /> View
                              </button>
                              <button
                                type="button"
                                className={btnClass('danger', { sm: true })}
                                onClick={() => handleDelete(inq)}
                                aria-label={`Delete inquiry from ${inq.fullName}`}
                              >
                                <Icon name="trash" size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <PaginationBar
                  page={data.page}
                  pages={data.pages}
                  total={data.total}
                  limit={data.limit || 10}
                  onPageChange={setPage}
                />
              </>
            ) : (
              <div className="p-6">
                <EmptyState
                  title="No inquiries found"
                  msg="Homepage inquiries submitted from Talk to Our Academy Team will appear here."
                  icon="mail"
                />
              </div>
            )}
          </>
        ) : (
          <form onSubmit={handleSaveSecurity} className="p-6 space-y-5 max-w-3xl">
            {loadingSecurity ? (
              <p className="text-[13px] text-[#4d595e]">Loading inquiry security settings…</p>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="rounded-[12px] border border-[#dfe8ed] p-4 flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={securityForm.ipPreventionEnabled}
                      onChange={(e) =>
                        setSecurityForm((f) => ({ ...f, ipPreventionEnabled: e.target.checked }))
                      }
                      className="mt-1 h-4 w-4 accent-[#1a6fe0]"
                    />
                    <div>
                      <div className="text-[13.5px] font-bold text-[#141c24]">
                        Enable IP-based duplicate prevention
                      </div>
                      <p className="text-[12px] text-[#4d595e] mt-0.5">
                        Restrict repeated submissions from the same IP address within the configured interval.
                      </p>
                    </div>
                  </label>

                  <label className="rounded-[12px] border border-[#dfe8ed] p-4 flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={securityForm.emailPreventionEnabled}
                      onChange={(e) =>
                        setSecurityForm((f) => ({ ...f, emailPreventionEnabled: e.target.checked }))
                      }
                      className="mt-1 h-4 w-4 accent-[#1a6fe0]"
                    />
                    <div>
                      <div className="text-[13.5px] font-bold text-[#141c24]">
                        Enable email-based duplicate prevention
                      </div>
                      <p className="text-[12px] text-[#4d595e] mt-0.5">
                        Block duplicate submissions from the same email address inside the window.
                      </p>
                    </div>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="sec-restrictionMinutes" className="block text-[12.5px] font-bold text-[#141c24] mb-1">
                      Restriction time interval (minutes)
                    </label>
                    <input
                      id="sec-restrictionMinutes"
                      type="number"
                      min={1}
                      max={10080}
                      value={securityForm.restrictionMinutes}
                      onChange={(e) =>
                        setSecurityForm((f) => ({ ...f, restrictionMinutes: e.target.value }))
                      }
                      className={INPUT_CLS}
                    />
                  </div>

                  <div>
                    <label htmlFor="sec-maxSubmissionsPerIp" className="block text-[12.5px] font-bold text-[#141c24] mb-1">
                      Maximum submissions per IP (per interval)
                    </label>
                    <input
                      id="sec-maxSubmissionsPerIp"
                      type="number"
                      min={1}
                      max={100}
                      value={securityForm.maxSubmissionsPerIp}
                      onChange={(e) =>
                        setSecurityForm((f) => ({ ...f, maxSubmissionsPerIp: e.target.value }))
                      }
                      className={INPUT_CLS}
                    />
                    <p className="text-[11.5px] text-[#4d595e] mt-1">
                      Increase above 1 if shared college campus Wi-Fi / NAT networks submit concurrently.
                    </p>
                  </div>
                </div>

                <label className="rounded-[12px] border border-[#dfe8ed] p-4 flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={securityForm.captchaEnabled}
                    onChange={(e) =>
                      setSecurityForm((f) => ({ ...f, captchaEnabled: e.target.checked }))
                    }
                    className="mt-1 h-4 w-4 accent-[#1a6fe0]"
                  />
                  <div>
                    <div className="text-[13.5px] font-bold text-[#141c24]">
                      Enable CAPTCHA verification
                    </div>
                    <p className="text-[12px] text-[#4d595e] mt-0.5">
                      Require visitors on the public homepage inquiry form to complete a server-verified challenge.
                    </p>
                  </div>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="sec-trustedIps" className="block text-[12.5px] font-bold text-[#141c24] mb-1">
                      Trusted IP addresses (excluded from restrictions)
                    </label>
                    <textarea
                      id="sec-trustedIps"
                      rows={3}
                      placeholder={'203.0.113.10\n2001:db8::/32'}
                      value={securityForm.trustedIpsText}
                      onChange={(e) =>
                        setSecurityForm((f) => ({ ...f, trustedIpsText: e.target.value }))
                      }
                      className={`${INPUT_CLS} font-mono text-[12.5px]`}
                    />
                  </div>

                  <div>
                    <label htmlFor="sec-trustedProxies" className="block text-[12.5px] font-bold text-[#141c24] mb-1">
                      Trusted Reverse Proxy IPs (X-Forwarded-For)
                    </label>
                    <textarea
                      id="sec-trustedProxies"
                      rows={3}
                      placeholder={'127.0.0.1\n10.0.0.0/8'}
                      value={securityForm.trustedProxiesText}
                      onChange={(e) =>
                        setSecurityForm((f) => ({ ...f, trustedProxiesText: e.target.value }))
                      }
                      className={`${INPUT_CLS} font-mono text-[12.5px]`}
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingSecurity}
                    className={btnClass('primary', { loading: savingSecurity })}
                  >
                    <Icon name="shield" size={16} /> Save Security Settings
                  </button>
                </div>
              </>
            )}
          </form>
        )}
      </Card>

      {selectedInquiry ? (
        <Modal
          title={`Inquiry from ${selectedInquiry.fullName}`}
          closeLabel="Close"
          onClose={() => setSelectedInquiry(null)}
        >
          <div className="space-y-3 text-[13.5px]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="text-[11.5px] font-bold uppercase text-[#6b7a86]">Full Name</div>
                <div className="font-bold text-[#141c24] mt-0.5">{selectedInquiry.fullName}</div>
              </div>
              <div>
                <div className="text-[11.5px] font-bold uppercase text-[#6b7a86]">Email</div>
                <a
                  href={`mailto:${selectedInquiry.email}`}
                  className="font-semibold text-[#1a6fe0] mt-0.5 inline-block break-all"
                >
                  {selectedInquiry.email}
                </a>
              </div>
              <div>
                <div className="text-[11.5px] font-bold uppercase text-[#6b7a86]">University / Organization</div>
                <div className="font-semibold text-[#141c24] mt-0.5">{selectedInquiry.organization}</div>
              </div>
              <div>
                <div className="text-[11.5px] font-bold uppercase text-[#6b7a86]">Phone Number</div>
                <div className="text-[#141c24] mt-0.5">{selectedInquiry.phone || 'Not provided'}</div>
              </div>
              <div>
                <div className="text-[11.5px] font-bold uppercase text-[#6b7a86]">Enquiring As</div>
                <div className="mt-1">
                  <Badge tone="blue">{selectedInquiry.inquiryType}</Badge>
                </div>
              </div>
              <div>
                <div className="text-[11.5px] font-bold uppercase text-[#6b7a86]">Track of Interest</div>
                <div className="mt-1">
                  <Badge tone="purple">{selectedInquiry.preferredTrack}</Badge>
                </div>
              </div>
              <div>
                <div className="text-[11.5px] font-bold uppercase text-[#6b7a86]">Captured IP Address</div>
                <div className="mt-1 font-mono text-[12.5px] text-[#141c24]">
                  {selectedInquiry.ipAddress || 'Unavailable'}
                </div>
              </div>
              <div>
                <div className="text-[11.5px] font-bold uppercase text-[#6b7a86]">Submission Status</div>
                <div className="mt-1">
                  <select
                    aria-label="Update submission status"
                    className={`${SELECT_CLS} !py-1.5 !min-h-[34px] text-[12.5px]`}
                    value={selectedInquiry.submissionStatus || 'RECEIVED'}
                    onChange={(e) => handleStatusChange(selectedInquiry, e.target.value)}
                  >
                    {STATUS_OPTIONS.filter((o) => o.value).map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {selectedInquiry.userAgent ? (
              <div className="pt-2 border-t border-[#e1e5e9]">
                <div className="text-[11.5px] font-bold uppercase text-[#6b7a86]">Browser / Device</div>
                <div className="mt-0.5 text-[12px] text-[#4d595e] break-all">
                  {selectedInquiry.userAgent}
                </div>
              </div>
            ) : null}

            <div className="pt-2 border-t border-[#e1e5e9]">
              <div className="text-[11.5px] font-bold uppercase text-[#6b7a86]">Cohort Size / Goals</div>
              <p className="mt-1 text-[#141c24] whitespace-pre-wrap leading-relaxed">
                {selectedInquiry.message || 'No additional notes provided.'}
              </p>
            </div>

            <div className="pt-2 border-t border-[#e1e5e9] text-[12px] text-[#4d595e]">
              Submitted on {new Date(selectedInquiry.submittedAt || selectedInquiry.createdAt).toLocaleString()}
            </div>
          </div>
        </Modal>
      ) : null}
    </>
  );
}
