/**
 * User Management — Unified Slate Dark
 */
import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Users, Search, Filter, Download, RefreshCw, Eye, X, ChevronLeft, ChevronRight, UserCircle, Mail, Calendar, Plus, Pencil, Trash2 } from 'lucide-react';
import { getUsers, getUserDetails, updateUserStatus, createUser, updateUser, deleteUser, exportUsers } from '../../services/adminApi';
import { showToast } from '../../utils/toast';
import FancySelect from '../../components/Common/FancySelect';

const statusColors = { active: 'bg-[#DFF7E8] text-[#1F8F5E] border-[#2CB97D]/25', inactive: 'bg-[#DFF7E8] text-[#7AA98A] border-[#DFF7E8]', suspended: 'bg-red-500/10 text-red-400 border-red-500/20', deactivated: 'bg-orange-500/10 text-orange-400 border-orange-500/20' };
const formatDate = d => d ? new Date(d).toLocaleDateString() : 'N/A';
const emptyCreateForm = { name: '', email: '', password: '', age: '', gender: '', role: 'user', status: 'active' };

const UserManagement = () => {
  const [users, setUsers] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(null);
  const [page, setPage] = useState(1); const [totalPages, setTotalPages] = useState(1); const [totalUsers, setTotalUsers] = useState(0);
  const [search, setSearch] = useState(''); const [statusFilter, setStatusFilter] = useState(''); const [showFilters, setShowFilters] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null); const [showModal, setShowModal] = useState(false); const [detailLoading, setDetailLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false); const [showEditModal, setShowEditModal] = useState(false);
  const [createForm, setCreateForm] = useState(emptyCreateForm); const [editForm, setEditForm] = useState({ id: '', name: '', email: '', age: '', gender: '', role: 'user', status: 'active' });
  const [saving, setSaving] = useState(false);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true); setError(null);
      const params = { page, limit: 20, ...(search && { search }), ...(statusFilter && { status: statusFilter }) };
      const res = await getUsers(params); setUsers(res.data.users || []); setTotalPages(res.data.pagination?.pages || res.data.pages || 1); setTotalUsers(res.data.pagination?.total || res.data.total || 0);
    } catch (err) { setError(err.response?.data?.error || 'Failed to load users'); }
    finally { setLoading(false); }
  }, [page, search, statusFilter]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  // Clear selection when filters/search/page changes
  useEffect(() => {
    setSelectedIds([]);
  }, [page, search, statusFilter]);

  const handleViewUser = async (userId) => {
    try {
      setDetailLoading(true); const res = await getUserDetails(userId); setSelectedUser(res.data.user); setShowModal(true);
    } catch (err) { console.error('Failed to load user details:', err); }
    finally { setDetailLoading(false); }
  };

  const handleStatusChange = async (userId, newStatus) => {
    try {
      await updateUserStatus(userId, newStatus); fetchUsers();
      if (newStatus === 'suspended') showToast.success('User suspended', 'Account access has been revoked.');
      else if (newStatus === 'active') showToast.success('User activated', 'Account is now active.');
      else showToast.success('Status updated', `Account set to ${newStatus}.`);
    } catch (err) { showToast.error('Action failed', 'Could not update user status.'); }
  };

  const openCreateModal = () => {
    setCreateForm(emptyCreateForm);
    setShowCreateModal(true);
  };

  const openEditModal = (u) => {
    const id = getUserId(u);
    setEditForm({
      id,
      name: u.name || '',
      email: u.email || '',
      age: u.age ?? '',
      gender: u.gender || '',
      role: u.role || 'user',
      status: u.status || 'active'
    });
    setShowEditModal(true);
  };

  const handleCreateUser = async () => {
    const payload = {
      name: (createForm.name || '').trim(),
      email: (createForm.email || '').trim(),
      password: createForm.password || '',
      age: createForm.age === '' ? null : Number(createForm.age),
      gender: createForm.gender || null,
      role: createForm.role || 'user',
      status: createForm.status || 'active'
    };

    if (!payload.name || !payload.email || !payload.password) {
      showToast.error('Missing fields', 'Name, email, and password are required.');
      return;
    }

    try {
      setSaving(true);
      await createUser(payload);
      showToast.success('User created', 'New user account has been created.');
      setShowCreateModal(false);
      await fetchUsers();
    } catch (err) {
      showToast.error('Create failed', err.response?.data?.error || 'Could not create user.');
    } finally {
      setSaving(false);
    }
  };

  const handleEditUser = async () => {
    const payload = {
      name: (editForm.name || '').trim(),
      email: (editForm.email || '').trim(),
      age: editForm.age === '' ? null : Number(editForm.age),
      gender: editForm.gender || null,
      role: editForm.role || 'user',
      status: editForm.status || 'active'
    };

    if (!payload.name || !payload.email) {
      showToast.error('Missing fields', 'Name and email are required.');
      return;
    }

    try {
      setSaving(true);
      await updateUser(editForm.id, payload);
      showToast.success('User updated', 'User details updated successfully.');
      setShowEditModal(false);
      await fetchUsers();
    } catch (err) {
      showToast.error('Update failed', err.response?.data?.error || 'Could not update user.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async (u) => {
    const id = getUserId(u);
    if (!window.confirm(`Delete user ${u.name || 'this user'} permanently? This will remove all their reports.`)) return;

    try {
      await deleteUser(id, true);
      showToast.success('User deleted', 'User account has been removed.');
      await fetchUsers();
    } catch (err) {
      showToast.error('Delete failed', err.response?.data?.error || 'Could not delete user.');
    }
  };

  const handleExport = async () => {
    try { await exportUsers({ format: 'csv' }); } catch (err) { console.error('Export failed:', err); }
  };

  const getUserId = (u) => u.id || u._id;
  const toggleSelect = (id) => setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  const toggleSelectAll = () => setSelectedIds(selectedIds.length === users.length && users.length > 0 ? [] : users.map(getUserId));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div><h1 className="text-2xl font-display font-bold text-white">User Management</h1><p className="text-sm text-slate-400 mt-1">View and manage registered user accounts</p></div>
        <div className="flex items-center gap-3">
          <button onClick={openCreateModal} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-white bg-[#1F8F5E] hover:bg-[#16724A] transition-all"><Plus className="w-4 h-4" /> New User</button>
          <button onClick={handleExport} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-slate-400 border border-slate-700 hover:bg-slate-800 hover:text-white transition-all"><Download className="w-4 h-4" /> Export</button>
          <button onClick={fetchUsers} disabled={loading} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-slate-400 border border-slate-700 hover:bg-slate-800 hover:text-white transition-all"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-4 flex flex-col sm:flex-row gap-3 items-center">
        <div className="relative flex-1 w-full"><Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" /><input type="text" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Search by name or email..." className="w-full pl-10 pr-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-sm text-slate-300 placeholder:text-slate-500 focus:ring-2 focus:ring-[#2CB97D]/40 focus:border-[#2CB97D]" /></div>
        <button onClick={() => setShowFilters(!showFilters)} className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border transition-all ${showFilters ? 'bg-[#DFF7E8] text-[#1F8F5E] border-[#2CB97D]/30' : 'text-slate-400 border-slate-700 hover:bg-slate-800'}`}><Filter className="w-4 h-4" /> Filters</button>
      </div>
      {showFilters && (
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-4">
          <FancySelect value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}>
            <option value="">All Status</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="suspended">Suspended</option>
          </FancySelect>
        </div>
      )}

      {error && <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4"><p className="text-sm text-red-400">{error}</p></div>}

      <p className="text-sm text-slate-500">{totalUsers} users total · Page {page} of {totalPages}</p>

      {loading ? (
        <div className="flex items-center justify-center min-h-[40vh]"><RefreshCw className="w-10 h-10 text-[#2CB97D] animate-spin" /></div>
      ) : (
        <>
          <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead className="bg-slate-900/60"><tr>
                  <th className="px-4 py-3 text-left"><input type="checkbox" checked={users.length > 0 && selectedIds.length === users.length} onChange={toggleSelectAll} className="rounded border-slate-600 bg-slate-800 text-[#2CB97D] focus:ring-[#2CB97D]/40" /></th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">User</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Role</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Reports</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Joined</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wider">Actions</th>
                </tr></thead>
                <tbody className="divide-y divide-slate-700/30">
                  {users.map(u => (
                    <tr key={getUserId(u)} className="hover:bg-slate-800/30 transition-colors">
                      <td className="px-4 py-3"><input type="checkbox" checked={selectedIds.includes(getUserId(u))} onChange={() => toggleSelect(getUserId(u))} className="rounded border-slate-600 bg-slate-800 text-[#2CB97D] focus:ring-[#2CB97D]/40" /></td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-[#DFF7E8] flex items-center justify-center text-[#1F8F5E] text-xs font-semibold">{u.name?.charAt(0).toUpperCase() || '?'}</div>
                          <div><p className="text-sm font-medium text-white">{u.name}</p><p className="text-xs text-slate-500">{u.email}</p></div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-300 capitalize">{u.role || 'User'}</td>
                      <td className="px-4 py-3"><span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusColors[u.status] || statusColors.active}`}>{u.status || 'active'}</span></td>
                      <td className="px-4 py-3 text-sm text-slate-300">{u.reports_count ?? u.reportCount ?? 0}</td>
                      <td className="px-4 py-3 text-sm text-slate-400">{formatDate(u.created_at || u.createdAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button onClick={() => handleViewUser(getUserId(u))} className="p-1.5 text-slate-500 hover:text-[#1F8F5E] hover:bg-[#DFF7E8] rounded-lg transition-colors"><Eye className="w-4 h-4" /></button>
                          <button onClick={() => openEditModal(u)} className="p-1.5 text-slate-500 hover:text-blue-400 hover:bg-blue-500/10 rounded-lg transition-colors"><Pencil className="w-4 h-4" /></button>
                          <button onClick={() => handleDeleteUser(u)} className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"><Trash2 className="w-4 h-4" /></button>
                          <FancySelect value={u.status || 'active'} onChange={e => handleStatusChange(getUserId(u), e.target.value)}>
                            <option value="active">Active</option><option value="inactive">Inactive</option><option value="suspended">Suspended</option><option value="deactivated">Deactivated</option>
                          </FancySelect>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {users.length === 0 && <tr><td colSpan="7" className="px-4 py-12 text-center"><Users className="w-12 h-12 text-slate-600 mx-auto mb-3" /><p className="text-slate-400">No users found</p></td></tr>}
                </tbody>
              </table>
            </div>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">Page {page} of {totalPages}</p>
              <div className="flex gap-2">
                <button onClick={() => setPage(page - 1)} disabled={page <= 1} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm text-slate-400 border border-slate-700 hover:bg-slate-800 disabled:opacity-40 transition-all"><ChevronLeft className="w-4 h-4" /> Prev</button>
                <button onClick={() => setPage(page + 1)} disabled={page >= totalPages} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm text-slate-400 border border-slate-700 hover:bg-slate-800 disabled:opacity-40 transition-all">Next <ChevronRight className="w-4 h-4" /></button>
              </div>
            </div>
          )}
        </>
      )}

      <AnimatePresence>
        {showCreateModal && (
          <div className="fixed inset-0 z-50 overflow-y-auto"><div className="flex items-center justify-center min-h-screen px-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/70" onClick={() => !saving && setShowCreateModal(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative bg-slate-800 border border-slate-700 rounded-2xl max-w-lg w-full p-6 shadow-xl">
              <div className="flex items-center justify-between mb-4"><h3 className="text-lg font-semibold text-white">Create User</h3><button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-white" disabled={saving}><X className="w-5 h-5" /></button></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input value={createForm.name} onChange={e => setCreateForm(prev => ({ ...prev, name: e.target.value }))} placeholder="Full name" className="sm:col-span-2 px-3 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-sm text-slate-200" />
                <input value={createForm.email} onChange={e => setCreateForm(prev => ({ ...prev, email: e.target.value }))} placeholder="Email" className="sm:col-span-2 px-3 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-sm text-slate-200" />
                <input type="password" value={createForm.password} onChange={e => setCreateForm(prev => ({ ...prev, password: e.target.value }))} placeholder="Password" className="sm:col-span-2 px-3 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-sm text-slate-200" />
                <input type="number" value={createForm.age} onChange={e => setCreateForm(prev => ({ ...prev, age: e.target.value }))} placeholder="Age" className="px-3 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-sm text-slate-200" />
                <input value={createForm.gender} onChange={e => setCreateForm(prev => ({ ...prev, gender: e.target.value }))} placeholder="Gender" className="px-3 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-sm text-slate-200" />
                <FancySelect value={createForm.role} onChange={e => setCreateForm(prev => ({ ...prev, role: e.target.value }))}>
                  <option value="user">User</option><option value="admin">Admin</option>
                </FancySelect>
                <FancySelect value={createForm.status} onChange={e => setCreateForm(prev => ({ ...prev, status: e.target.value }))}>
                  <option value="active">Active</option><option value="inactive">Inactive</option><option value="suspended">Suspended</option><option value="deactivated">Deactivated</option>
                </FancySelect>
              </div>
              <div className="mt-6 flex justify-end gap-2"><button onClick={() => setShowCreateModal(false)} className="px-4 py-2 rounded-xl text-sm font-medium text-slate-400 border border-slate-700 hover:bg-slate-700 hover:text-white transition-all" disabled={saving}>Cancel</button><button onClick={handleCreateUser} className="px-4 py-2 rounded-xl text-sm font-medium text-white bg-[#1F8F5E] hover:bg-[#16724A] transition-all disabled:opacity-50" disabled={saving}>{saving ? 'Creating...' : 'Create User'}</button></div>
            </motion.div>
          </div></div>
        )}

        {showEditModal && (
          <div className="fixed inset-0 z-50 overflow-y-auto"><div className="flex items-center justify-center min-h-screen px-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/70" onClick={() => !saving && setShowEditModal(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative bg-slate-800 border border-slate-700 rounded-2xl max-w-lg w-full p-6 shadow-xl">
              <div className="flex items-center justify-between mb-4"><h3 className="text-lg font-semibold text-white">Edit User</h3><button onClick={() => setShowEditModal(false)} className="text-slate-400 hover:text-white" disabled={saving}><X className="w-5 h-5" /></button></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input value={editForm.name} onChange={e => setEditForm(prev => ({ ...prev, name: e.target.value }))} placeholder="Full name" className="sm:col-span-2 px-3 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-sm text-slate-200" />
                <input value={editForm.email} onChange={e => setEditForm(prev => ({ ...prev, email: e.target.value }))} placeholder="Email" className="sm:col-span-2 px-3 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-sm text-slate-200" />
                <input type="number" value={editForm.age} onChange={e => setEditForm(prev => ({ ...prev, age: e.target.value }))} placeholder="Age" className="px-3 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-sm text-slate-200" />
                <input value={editForm.gender} onChange={e => setEditForm(prev => ({ ...prev, gender: e.target.value }))} placeholder="Gender" className="px-3 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-sm text-slate-200" />
                <FancySelect value={editForm.role} onChange={e => setEditForm(prev => ({ ...prev, role: e.target.value }))}>
                  <option value="user">User</option><option value="admin">Admin</option>
                </FancySelect>
                <FancySelect value={editForm.status} onChange={e => setEditForm(prev => ({ ...prev, status: e.target.value }))}>
                  <option value="active">Active</option><option value="inactive">Inactive</option><option value="suspended">Suspended</option><option value="deactivated">Deactivated</option>
                </FancySelect>
              </div>
              <div className="mt-6 flex justify-end gap-2"><button onClick={() => setShowEditModal(false)} className="px-4 py-2 rounded-xl text-sm font-medium text-slate-400 border border-slate-700 hover:bg-slate-700 hover:text-white transition-all" disabled={saving}>Cancel</button><button onClick={handleEditUser} className="px-4 py-2 rounded-xl text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 transition-all disabled:opacity-50" disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</button></div>
            </motion.div>
          </div></div>
        )}

        {showModal && selectedUser && (
          <div className="fixed inset-0 z-50 overflow-y-auto"><div className="flex items-center justify-center min-h-screen px-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/70" onClick={() => setShowModal(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative bg-slate-800 border border-slate-700 rounded-2xl max-w-lg w-full p-6 shadow-xl">
              <div className="flex items-center justify-between mb-4"><h3 className="text-lg font-semibold text-white">User Details</h3><button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button></div>
              <div className="space-y-4">
                <div className="flex items-center gap-4"><div className="w-14 h-14 rounded-xl bg-[#DFF7E8] flex items-center justify-center text-[#1F8F5E] text-xl font-bold">{selectedUser.name?.charAt(0).toUpperCase() || '?'}</div><div><p className="text-lg font-semibold text-white">{selectedUser.name}</p><p className="text-sm text-slate-400 flex items-center gap-1"><Mail className="w-3.5 h-3.5" />{selectedUser.email}</p></div></div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div><p className="text-slate-500 text-xs">Role</p><p className="text-slate-200 capitalize">{selectedUser.role || 'User'}</p></div>
                  <div><p className="text-slate-500 text-xs">Status</p><span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusColors[selectedUser.status] || statusColors.active}`}>{selectedUser.status || 'active'}</span></div>
                  <div><p className="text-slate-500 text-xs">Joined</p><p className="text-slate-300 flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />{formatDate(selectedUser.created_at || selectedUser.createdAt)}</p></div>
                  <div><p className="text-slate-500 text-xs">Reports</p><p className="text-slate-300">{selectedUser.reports_count ?? selectedUser.reportCount ?? 0}</p></div>
                </div>
              </div>
              <div className="mt-6 flex justify-end"><button onClick={() => setShowModal(false)} className="px-4 py-2 rounded-xl text-sm font-medium text-slate-400 border border-slate-700 hover:bg-slate-700 hover:text-white transition-all">Close</button></div>
            </motion.div>
          </div></div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default UserManagement;
