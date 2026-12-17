import React, { useState, useEffect, useCallback } from 'react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import Icon from '../../components/common/Icon.jsx';
import Tabs from '../../components/common/Tabs.jsx';
import FormModal from '../../components/common/FormModal.jsx';
import { Badge, StatusBadge } from '../../components/common/Badge.jsx';
import { settingsService } from '../../services/portal.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import { validators } from '../../utils/formValidators.js';
import { btnClass, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

export default function SettingsPage() {
  const showToast = useToast();
  const [tab, setTab] = useState('settings');
  const [settings, setSettings] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [roles, setRoles] = useState([]);
  const [editSetting, setEditSetting] = useState(null);
  const [newAdminOpen, setNewAdminOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, a, r] = await Promise.all([
        settingsService.list(),
        settingsService.admins(),
        settingsService.roles(),
      ]);
      setSettings(s);
      setAdmins(a);
      setRoles(r);
    } catch (e) {
      showToast(e.message, 'error');
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <PageHeader
        title="System Settings & RBAC"
        sub="Configure security policies, administrator accounts, and role-based permissions"
        actions={
          <button type="button" className={btnClass('primary')} onClick={() => setNewAdminOpen(true)}>
            <Icon name="plus" size={16} /> Add Admin User
          </button>
        }
      />

      <Card>
        <Tabs
          tabs={[
            { id: 'settings', label: 'System Policies' },
            { id: 'admins', label: `Admin Accounts (${admins.length})` },
            { id: 'rbac', label: `Roles & Permissions (${roles.length})` },
          ]}
          active={tab}
          onChange={setTab}
        />

        <div className="mt-4">
          {tab === 'settings' ? (
            <div className="space-y-3">
              {settings.map((s) => (
                <div
                  key={s.id}
                  className="p-4 border border-[#dfe8ed] rounded-[12px] flex items-start justify-between gap-4 flex-wrap"
                >
                  <div>
                    <b className="font-mono text-[13px]">{s.key}</b>
                    <p className="text-[12px] text-[#4d595e] mt-0.5">{s.description}</p>
                    <pre className="mt-2 p-2.5 bg-[#f4f8fa] rounded-[8px] font-mono text-[12px]">
                      {JSON.stringify(s.value, null, 2)}
                    </pre>
                  </div>
                  <button
                    type="button"
                    className={btnClass('secondary', { sm: true })}
                    onClick={() => setEditSetting(s)}
                  >
                    Edit JSON
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {tab === 'admins' ? (
            <div className="overflow-x-auto">
              <table className={TABLE_CLS}>
                <thead>
                  <tr>
                    <th className={TH_CLS}>Name</th>
                    <th className={TH_CLS}>Email</th>
                    <th className={TH_CLS}>Role</th>
                    <th className={TH_CLS}>Status</th>
                    <th className={TH_CLS} />
                  </tr>
                </thead>
                <tbody>
                  {admins.map((a) => (
                    <tr key={a.id} className={TBODY_TR_CLS}>
                      <td className={TD_CLS}>
                        <b>{a.fullName}</b>
                      </td>
                      <td className={TD_CLS}>{a.email}</td>
                      <td className={TD_CLS}>
                        <Badge tone="purple" plain>
                          {a.role?.code}
                        </Badge>
                      </td>
                      <td className={TD_CLS}>
                        <StatusBadge status={a.isActive} />
                      </td>
                      <td className={`${TD_CLS} text-right`}>
                        <button
                          type="button"
                          className={btnClass('secondary', { sm: true })}
                          onClick={async () => {
                            await settingsService.toggleUserStatus(a.id, !a.isActive);
                            showToast(`Admin ${a.isActive ? 'deactivated' : 'activated'}.`);
                            load();
                          }}
                        >
                          {a.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {tab === 'rbac' ? (
            <div className="space-y-4">
              {roles.map((r) => (
                <div key={r.id} className="p-4 border border-[#dfe8ed] rounded-[12px]">
                  <div className="flex items-center justify-between mb-2">
                    <b>
                      {r.name} (<code className="font-mono">{r.code}</code>)
                    </b>
                    <Badge tone="info" plain>
                      {r.permissions?.length || 0} permissions
                    </Badge>
                  </div>
                  <p className="text-[12px] text-[#4d595e] mb-3">{r.description}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {r.permissions?.map((rp) => (
                      <Badge key={rp.permission.id} tone="neutral" plain>
                        {rp.permission.code}
                      </Badge>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </Card>

      {editSetting ? (
        <FormModal
          title={`Edit Policy · ${editSetting.key}`}
          submitLabel="Save Policy"
          fields={[
            {
              name: 'valueJson',
              label: 'JSON Value',
              type: 'textarea',
              required: true,
              requiredMessage: 'Policy JSON value is required.',
              hint: 'Enter a valid JSON object ({ ... })',
              validate: validators.jsonObject(),
              full: true,
              value: JSON.stringify(editSetting.value, null, 2),
            },
          ]}
          onSubmit={async (v) => {
            try {
              const parsed = JSON.parse(v.valueJson);
              await settingsService.update(editSetting.key, parsed, editSetting.description);
              showToast('Setting updated.');
              load();
            } catch (e) {
              return e?.message ? e : { message: 'Invalid JSON syntax.', fieldErrors: { valueJson: 'Please enter valid JSON.' } };
            }
          }}
          onClose={() => setEditSetting(null)}
        />
      ) : null}

      {newAdminOpen ? (
        <FormModal
          title="Create Administrator Account"
          submitLabel="Create Admin"
          fields={[
            {
              name: 'fullName',
              label: 'Full Name',
              required: true,
              requiredMessage: 'Full Name is required.',
              placeholder: 'Rahul Sharma',
              hint: 'Alphabetic characters and supported punctuation',
              validate: validators.personName('Full Name'),
            },
            {
              name: 'email',
              label: 'Email Address',
              type: 'email',
              required: true,
              requiredMessage: 'Email Address is required.',
              placeholder: 'admin@example.com',
              hint: 'Valid unique administrator email',
              validate: validators.email(),
            },
            {
              name: 'password',
              label: 'Initial Password',
              type: 'password',
              required: true,
              requiredMessage: 'Password is required.',
              placeholder: 'Minimum 8 chars (letters & numbers)',
              hint: 'Must be at least 8 characters and include letters and numbers',
              validate: validators.password(),
            },
            {
              name: 'roleCode',
              label: 'Role',
              type: 'select',
              required: true,
              value: 'ADMIN',
              options: [
                { value: 'ADMIN', label: 'Admin' },
                { value: 'SUPER_ADMIN', label: 'Super Admin' },
              ],
            },
          ]}
          onSubmit={async (v) => {
            try {
              await settingsService.createAdmin(v);
              showToast('Administrator created.');
              load();
            } catch (e) {
              return e;
            }
          }}
          onClose={() => setNewAdminOpen(false)}
        />
      ) : null}
    </>
  );
}
