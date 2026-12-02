import React from 'react';
import { useAuth, ROLE_LABELS } from '../../contexts/AuthContext.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import Badge from '../../components/common/Badge.jsx';
import { Avatar } from '../../components/common/Avatar.jsx';
import Icon from '../../components/common/Icon.jsx';
import { btnClass, GRID_2, KV_CLS } from '../../utils/uiClasses.js';

export default function ProfilePage() {
  const { user, roleCode, permissions, logout } = useAuth();

  if (!user) return null;

  return (
    <div className="w-full space-y-5">
      <PageHeader
        title="My Account & Security Profile"
        sub="Authenticated identity, assigned role permissions, and Salesforce session scope."
        actions={
          <button type="button" className={btnClass('danger')} onClick={logout}>
            <Icon name="logout" size={16} /> Sign Out
          </button>
        }
      />

      <div className={GRID_2}>
        <Card title="Portal Identity">
          <div className="flex items-center gap-4 pb-5 mb-5 border-b border-[#edf2f5]">
            <Avatar name={user.fullName || user.email} size="lg" />
            <div>
              <div className="text-[18px] font-extrabold">{user.fullName || 'Portal User'}</div>
              <div className="text-[13px] text-[#4d595e]">{user.email}</div>
              <div className="mt-1.5">
                <Badge tone="blue">{ROLE_LABELS[roleCode] || roleCode}</Badge>
              </div>
            </div>
          </div>

          <dl className={KV_CLS}>
            <dt>Role Code</dt>
            <dd className="font-mono">{roleCode || '—'}</dd>
            <dt>College Scope</dt>
            <dd>{user.college?.name || user.collegeId || 'Global / None'}</dd>
            {user.salesforceOrg && (
              <>
                <dt>Salesforce Org</dt>
                <dd>{user.salesforceOrg.name || user.salesforceOrg.orgId}</dd>
              </>
            )}
            <dt>Last Login</dt>
            <dd>{user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : 'Active Session'}</dd>
          </dl>
        </Card>

        <Card title="Effective Permissions" sub={`${permissions?.length || 0} RBAC capabilities active on this session`}>
          <div className="flex flex-wrap gap-2">
            {(permissions || []).length === 0 ? (
              <span className="text-[13px] text-[#4d595e]">No granular permissions returned.</span>
            ) : (
              permissions.map((perm) => (
                <Badge key={perm} tone="neutral">
                  {perm}
                </Badge>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
