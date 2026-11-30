import { Fragment, useEffect, useMemo, useState } from 'react';
import { Alert, Loading, PageHeader } from '../../components/ui';
import { useApiData } from '../../hooks/useApi';
import { api, errorMessage, type Role } from '../../lib/api';

type PermissionDefinition = {
  key: string;
  label: string;
  description: string;
  group: string;
  roles: Role[];
};

type AccessData = {
  permissions: PermissionDefinition[];
  roles: Role[];
  matrix: Record<Role, Record<string, boolean>>;
  protected: Array<{ role: Role; key: string }>;
};

type Matrix = Record<Role, Record<string, boolean>>;

const roleLabels: Record<Role, string> = { ADMIN: 'Admin', PETUGAS: 'Petugas', ANGGOTA: 'Anggota' };
const blankMatrix: Matrix = { ADMIN: {}, PETUGAS: {}, ANGGOTA: {} };

function cloneMatrix(matrix: Matrix): Matrix {
  return {
    ADMIN: { ...matrix.ADMIN },
    PETUGAS: { ...matrix.PETUGAS },
    ANGGOTA: { ...matrix.ANGGOTA },
  };
}

export function ManageAccessPage() {
  const { data, loading, error, reload } = useApiData<AccessData>('/access');
  const [matrix, setMatrix] = useState<Matrix | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');

  useEffect(() => { if (data) setMatrix(cloneMatrix(data.matrix)); }, [data]);

  const changes = useMemo(() => {
    if (!data || !matrix) return [];
    const updates: Array<{ role: Role; permission: string; allowed: boolean }> = [];
    for (const role of data.roles) {
      for (const permission of data.permissions) {
        const original = Boolean(data.matrix[role]?.[permission.key]);
        const current = Boolean(matrix[role]?.[permission.key]);
        if (original !== current) updates.push({ role, permission: permission.key, allowed: current });
      }
    }
    return updates;
  }, [data, matrix]);

  function toggle(role: Role, key: string) {
    setMatrix((current) => {
      if (!current) return current;
      const next = cloneMatrix(current);
      next[role][key] = !next[role][key];
      return next;
    });
  }

  async function save() {
    if (!changes.length) return;
    setSaving(true); setNotice(''); setFailure('');
    try {
      const response = await api('/access', { method: 'PUT', body: { updates: changes } });
      setNotice(response.message);
      await reload();
    } catch (err) {
      setFailure(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (loading || (!data && !error)) return <Loading text="Memuat hak akses..." />;
  if (error || !data || !matrix) return <Alert kind="danger">{error ?? 'Hak akses tidak dapat dimuat.'}</Alert>;

  const groups = [...new Set(data.permissions.map((permission) => permission.group))];

  return (
    <>
      <PageHeader
        title="Kelola Akses"
        description="Atur fitur mana saja yang dapat diakses oleh setiap peran. Perubahan langsung diterapkan pada backend."
        actions={<button type="button" onClick={save} disabled={saving || changes.length === 0}>{saving ? 'Menyimpan...' : `Simpan perubahan (${changes.length})`}</button>}
      />
      {notice && <Alert kind="success">{notice}</Alert>}
      {failure && <Alert kind="danger">{failure}</Alert>}

      <div className="table-wrap">
        <table className="table access-table">
          <thead>
            <tr>
              <th>Fitur</th>
              {data.roles.map((role) => <th key={role}>{roleLabels[role]}</th>)}
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <Fragment key={group}>
                <tr className="access-group-row">
                  <td colSpan={data.roles.length + 1}>{group}</td>
                </tr>
                {data.permissions.filter((permission) => permission.group === group).map((permission) => (
                  <tr key={permission.key}>
                    <td>
                      <strong>{permission.label}</strong>
                      <div className="muted small">{permission.description}</div>
                      <code className="muted small">{permission.key}</code>
                    </td>
                    {data.roles.map((role) => {
                      const locked = data.protected.some((item) => item.role === role && item.key === permission.key)
                        || (permission.key === 'access.manage' && role !== 'ADMIN');
                      return (
                        <td key={role}>
                          <input
                            type="checkbox"
                            aria-label={`${roleLabels[role]} - ${permission.label}`}
                            checked={Boolean(matrix[role]?.[permission.key])}
                            disabled={locked || saving}
                            onChange={() => toggle(role, permission.key)}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">Izin yang dikunci diperlukan agar pengguna masih dapat masuk dan administrator tetap dapat mengubah hak akses.</p>
    </>
  );
}
