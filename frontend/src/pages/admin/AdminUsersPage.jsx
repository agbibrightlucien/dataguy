import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  Users,
  ChevronLeft,
  ChevronRight,
  Eye,
  Phone,
  Mail,
  Calendar,
  ShoppingCart,
  Wallet,
  Loader2,
  Plus,
  Minus,
  Settings2,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  Card,
  Badge,
  Button,
  Modal,
  EmptyState,
  SkeletonTable,
  Input,
  Reveal,
} from "../../components/ui";
import { adminApi } from "../../api";
import { formatCurrency, formatDate } from "../../utils/formatters";

export default function AdminUsersPage() {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [page, setPage] = useState(1);
  const [selectedUser, setSelectedUser] = useState(null);
  const [showUserModal, setShowUserModal] = useState(false);
  const queryClient = useQueryClient();

  const [showAdjustForm, setShowAdjustForm] = useState(false);
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustReason, setAdjustReason] = useState("");
  const [adjustAction, setAdjustAction] = useState("add");

  const adjustMutation = useMutation({
    mutationFn: (data) => adminApi.adjustWalletBalance(selectedUser.id, data),
    onSuccess: (res) => {
      toast.success(res.data?.message || "Wallet adjusted successfully");
      setShowAdjustForm(false);
      setAdjustAmount("");
      setAdjustReason("");

      if (res.data?.wallet) {
        setSelectedUser((prev) => ({ ...prev, walletBalance: res.data.wallet.balance }));
      }

      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || "Failed to adjust wallet");
    },
  });

  const handleAdjustSubmit = (e) => {
    e.preventDefault();
    if (!adjustAmount || isNaN(adjustAmount) || parseFloat(adjustAmount) <= 0) {
      toast.error("Please enter a valid positive amount");
      return;
    }
    if (!adjustReason.trim()) {
      toast.error("Please provide a reason");
      return;
    }
    adjustMutation.mutate({
      amount: parseFloat(adjustAmount),
      action: adjustAction,
      reason: adjustReason,
    });
  };

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin", "users", { search, role: roleFilter, page }],
    queryFn: () =>
      adminApi.getUsers({
        search: search || undefined,
        role: roleFilter || undefined,
        page,
        limit: 20,
      }),
  });

  const users = data?.users || [];
  const pagination = data?.pagination || {
    page: 1,
    totalPages: 1,
    total: 0,
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    refetch();
  };

  const viewUserDetails = async (user) => {
    setSelectedUser(user);
    setShowAdjustForm(false);
    setShowUserModal(true);
  };

  const getRoleBadge = (role) => {
    switch (role) {
      case "agent":
        return <Badge variant="primary">Agent</Badge>;
      case "sub_agent":
        return <Badge variant="secondary">Sub-Agent</Badge>;
      default:
        return <Badge>{role}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#686E7E]">
            Admin Directory
          </p>
          <h1 className="text-3xl font-normal tracking-[-0.03em] text-black mt-1">
            Users
          </h1>
          <p className="text-sm text-[#686E7E] mt-1">
            Manage agents and sub-agents across the platform.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white text-xs font-mono uppercase tracking-[0.08em] text-[#686E7E] lusion-shadow">
          <Users className="w-3.5 h-3.5 text-black" />
          <span>{pagination.total} total users</span>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#686E7E]" />
            <input
              type="text"
              placeholder="Search by name, email, or phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-11 pl-11 pr-4 rounded-[12px] bg-[#F0F1FA] text-sm text-black placeholder:text-[#686E7E] focus:outline-none focus:ring-2 focus:ring-black/15"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="h-11 px-4 rounded-[12px] bg-[#F0F1FA] text-sm text-black focus:outline-none focus:ring-2 focus:ring-black/15"
          >
            <option value="">All Roles</option>
            <option value="agent">Agents</option>
            <option value="sub_agent">Sub-Agents</option>
          </select>
          <Button type="submit">Search</Button>
        </form>
      </Card>

      {/* Users Table */}
      <Reveal>
        <Card className="overflow-hidden">
          {isLoading ? (
            <div className="p-6">
              <SkeletonTable rows={5} columns={7} />
            </div>
          ) : users.length === 0 ? (
            <EmptyState
              icon="users"
              title="No users found"
              description="There are currently no users matching your criteria."
            />
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="lusion-table w-full text-left text-sm whitespace-nowrap">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Contact</th>
                      <th>Role</th>
                      <th className="text-right">Orders</th>
                      <th className="text-right">Wallet</th>
                      <th>Joined</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((user) => (
                      <tr key={user.id}>
                        <td>
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 bg-black text-white rounded-full flex items-center justify-center text-xs font-medium shrink-0">
                              {user.name?.charAt(0)?.toUpperCase()}
                            </div>
                            <div>
                              <p className="font-medium text-black">{user.name}</p>
                              <p className="text-xs text-[#686E7E] font-mono">
                                {user.paymentLinkCode?.slice(0, 10)}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td>
                          <p className="text-sm text-black">{user.phone}</p>
                          <p className="text-xs text-[#686E7E]">{user.email}</p>
                        </td>
                        <td>{getRoleBadge(user.role)}</td>
                        <td className="text-right font-mono text-black">
                          {user.totalOrders || 0}
                        </td>
                        <td className="text-right font-mono font-medium text-black">
                          {formatCurrency(user.walletBalance || 0)}
                        </td>
                        <td className="text-[#686E7E] text-xs font-mono">
                          {formatDate(user.createdAt)}
                        </td>
                        <td className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => viewUserDetails(user)}
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile card list */}
              <div className="md:hidden divide-y divide-[#E4E6EF]">
                {users.map((user) => (
                  <button
                    key={user.id}
                    onClick={() => viewUserDetails(user)}
                    className="w-full text-left p-4 hover:bg-[#F7F8FC] transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 shrink-0 bg-black text-white rounded-full flex items-center justify-center text-xs font-medium">
                          {user.name?.charAt(0)?.toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-black truncate">{user.name}</p>
                          <p className="text-xs text-[#686E7E] truncate">{user.phone}</p>
                        </div>
                      </div>
                      <div className="shrink-0">{getRoleBadge(user.role)}</div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div className="bg-[#F0F1FA] rounded-xl p-2.5">
                        <p className="text-[11px] font-mono uppercase text-[#686E7E]">Orders</p>
                        <p className="font-mono font-medium text-black mt-0.5">
                          {user.totalOrders || 0}
                        </p>
                      </div>
                      <div className="bg-[#F0F1FA] rounded-xl p-2.5">
                        <p className="text-[11px] font-mono uppercase text-[#686E7E]">Wallet</p>
                        <p className="font-mono font-medium text-black mt-0.5">
                          {formatCurrency(user.walletBalance || 0)}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-[#686E7E] font-mono mt-2.5">
                      Joined {formatDate(user.createdAt)}
                    </p>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="p-4 border-t border-[#E4E6EF] flex items-center justify-between">
              <p className="text-xs font-mono text-[#686E7E]">
                Page {pagination.page} of {pagination.totalPages}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setPage((p) => Math.min(pagination.totalPages, p + 1))
                  }
                  disabled={page === pagination.totalPages}
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      </Reveal>

      {/* User Details Modal */}
      <Modal
        isOpen={showUserModal}
        onClose={() => setShowUserModal(false)}
        title="User Details"
      >
        {selectedUser && (
          <div className="space-y-6">
            <div className="flex items-center gap-4 pb-5 border-b border-[#E4E6EF]">
              <div className="w-14 h-14 bg-black text-white rounded-full flex items-center justify-center text-xl font-medium shrink-0">
                {selectedUser.name?.charAt(0)?.toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-xl font-medium text-black">
                    {selectedUser.name}
                  </h3>
                  {getRoleBadge(selectedUser.role)}
                </div>
                <div className="flex items-center gap-2 text-xs font-mono text-[#686E7E]">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Joined {formatDate(selectedUser.createdAt)}</span>
                </div>
              </div>
            </div>

            <div className="space-y-5">
              <div>
                <h4 className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#686E7E] mb-3">
                  Contact Information
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex items-center gap-3 p-3.5 bg-[#F0F1FA] rounded-xl text-black text-sm">
                    <Phone className="w-4 h-4 text-[#686E7E]" />
                    <span className="font-mono">{selectedUser.phone}</span>
                  </div>
                  <div className="flex items-center gap-3 p-3.5 bg-[#F0F1FA] rounded-xl text-black text-sm min-w-0">
                    <Mail className="w-4 h-4 text-[#686E7E] shrink-0" />
                    <span className="truncate">{selectedUser.email}</span>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#686E7E] mb-3">
                  Activity and Wallet
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-4 bg-[#F0F1FA] rounded-2xl">
                    <div className="flex items-center gap-2 text-[#686E7E] text-xs font-mono uppercase tracking-[0.06em] mb-1">
                      <ShoppingCart className="w-3.5 h-3.5" />
                      Total Orders
                    </div>
                    <p className="text-2xl font-mono font-medium text-black">
                      {selectedUser.totalOrders || 0}
                    </p>
                  </div>
                  <div className="p-4 bg-black text-white rounded-2xl">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2 text-[#A0A5B5] text-xs font-mono uppercase tracking-[0.06em]">
                        <Wallet className="w-3.5 h-3.5" />
                        Wallet
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowAdjustForm(!showAdjustForm)}
                        className="h-7 w-7 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
                        title="Adjust Wallet"
                      >
                        <Settings2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-2xl font-mono font-medium text-white">
                      {formatCurrency(selectedUser.walletBalance || 0)}
                    </p>
                  </div>
                </div>

                {showAdjustForm && (
                  <div className="mt-4 p-4 rounded-2xl bg-[#F0F1FA]">
                    <h5 className="text-sm font-medium text-black mb-3">
                      Adjust Wallet Balance
                    </h5>
                    <form onSubmit={handleAdjustSubmit} className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-1.5">
                            Action
                          </label>
                          <select
                            value={adjustAction}
                            onChange={(e) => setAdjustAction(e.target.value)}
                            className="w-full h-11 rounded-[12px] bg-white px-3 text-sm text-black focus:outline-none focus:ring-2 focus:ring-black/15"
                          >
                            <option value="add">Add Funds</option>
                            <option value="deduct">Deduct Funds</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-1.5">
                            Amount
                          </label>
                          <Input
                            type="number"
                            step="0.01"
                            min="0.01"
                            placeholder="0.00"
                            value={adjustAmount}
                            onChange={(e) => setAdjustAmount(e.target.value)}
                            className="bg-white"
                            required
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-1.5">
                          Reason
                        </label>
                        <Input
                          type="text"
                          placeholder="Example: Refund for failed order #123"
                          value={adjustReason}
                          onChange={(e) => setAdjustReason(e.target.value)}
                          className="bg-white"
                          required
                        />
                      </div>
                      <div className="flex justify-end gap-2 pt-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowAdjustForm(false)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          size="sm"
                          variant={adjustAction === "add" ? "primary" : "danger"}
                          disabled={adjustMutation.isPending}
                        >
                          {adjustMutation.isPending ? (
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          ) : adjustAction === "add" ? (
                            <Plus className="w-4 h-4 mr-2" />
                          ) : (
                            <Minus className="w-4 h-4 mr-2" />
                          )}
                          {adjustAction === "add" ? "Add Funds" : "Deduct Funds"}
                        </Button>
                      </div>
                    </form>
                  </div>
                )}
              </div>

              <div>
                <h4 className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#686E7E] mb-3">
                  Store Link Code
                </h4>
                <div className="p-4 bg-[#F0F1FA] rounded-xl flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-mono uppercase text-[#686E7E] mb-1">
                      Payment Link Code
                    </p>
                    <p className="font-mono text-base font-medium text-black">
                      {selectedUser.paymentLinkCode}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
