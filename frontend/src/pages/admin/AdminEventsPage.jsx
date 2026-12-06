import { useState, useEffect } from "react";
import { adminApi } from "../../api";
import {
  Card,
  Button,
  Input,
  Modal,
  Badge,
  SkeletonTable,
  EmptyState,
} from "../../components/ui";
import { formatDate } from "../../utils/formatters";
import {
  Search,
  Download,
  Users,
  DollarSign,
  Settings,
  ChevronLeft,
  ChevronRight,
  Tag,
} from "lucide-react";
import toast from "react-hot-toast";

function downloadCsv(rows, filename) {
  const processRow = (row) =>
    row
      .map((val) => {
        if (val === null || val === undefined) return '""';
        return `"${String(val).replace(/"/g, '""')}"`;
      })
      .join(",");

  const csvContent =
    "data:text/csv;charset=utf-8," + rows.map(processRow).join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default function AdminEventsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [eventSettings, setEventSettings] = useState({
    title: "",
    price: 20,
    whatsappGroupLink: "",
    isActive: true,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const fetchRegistrations = async () => {
    setLoading(true);
    try {
      const res = await adminApi.getEventRegistrations("ai-video-masterclass", {
        page,
        limit: 50,
        search: searchTerm,
        status: statusFilter || undefined,
      });
      setData(res.data);
      if (res.data?.event) {
        setEventSettings({
          title: res.data.event.title || "",
          price: res.data.event.price || 20,
          whatsappGroupLink: res.data.event.whatsappGroupLink || "",
          isActive: res.data.event.isActive !== false,
        });
      }
    } catch (err) {
      console.error("Failed to load event registrations", err);
      toast.error("Could not load event registrations.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRegistrations();
  }, [page, statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchRegistrations();
  };

  const handleExport = () => {
    if (!data?.registrations?.length) {
      toast.error("No registrations to export");
      return;
    }

    const headers = [
      "Name",
      "Phone",
      "Email",
      "Amount Paid (GHS)",
      "Payment Reference",
      "Status",
      "Date Registered",
    ];

    const rows = [
      headers,
      ...data.registrations.map((r) => [
        r.fullName,
        r.phone,
        r.email || "",
        r.amountPaid,
        r.paymentReference,
        r.status,
        new Date(r.createdAt).toLocaleString(),
      ]),
    ];

    downloadCsv(
      rows,
      `ai-masterclass-attendees-${new Date().toISOString().slice(0, 10)}.csv`
    );
    toast.success("Attendee list exported to CSV");
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await adminApi.updateEvent("ai-video-masterclass", eventSettings);
      toast.success("Event settings updated");
      setEditModalOpen(false);
      fetchRegistrations();
    } catch (err) {
      console.error("Failed to update event settings", err);
      toast.error(err.response?.data?.message || "Failed to update settings.");
    } finally {
      setSavingSettings(false);
    }
  };

  const stats = data?.stats || {
    totalRegistrations: 0,
    confirmedParticipants: 0,
    totalRevenue: 0,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#686E7E]">
            Events
          </p>
          <h1 className="text-3xl font-normal tracking-[-0.03em] text-black mt-1">
            AI Video Masterclass
          </h1>
          <p className="text-sm text-[#686E7E] mt-1">
            View registered participants, manage the WhatsApp invite link, and track ticket sales.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="outline" onClick={() => setEditModalOpen(true)}>
            <Settings className="w-4 h-4 mr-1.5" />
            Event Settings
          </Button>
          <Button
            onClick={handleExport}
            disabled={!data?.registrations?.length}
          >
            <Download className="w-4 h-4 mr-1.5" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <Card className="p-6">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#686E7E]">
              Confirmed Attendees
            </p>
            <Users className="w-4 h-4 text-[#686E7E]" />
          </div>
          <h3 className="text-3xl font-mono font-medium text-black">
            {stats.confirmedParticipants}
          </h3>
          <p className="text-xs text-[#686E7E] mt-1.5">
            {stats.totalRegistrations} total initiated
          </p>
        </Card>

        <Card className="p-6 bg-black text-white">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#A0A5B5]">
              Total Revenue
            </p>
            <DollarSign className="w-4 h-4 text-[#4ADE80]" />
          </div>
          <h3 className="text-3xl font-mono font-medium text-white">
            GHS {stats.totalRevenue.toFixed(2)}
          </h3>
          <p className="text-xs text-[#A0A5B5] mt-1.5">
            Verified Paystack earnings
          </p>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#686E7E]">
              Ticket Price
            </p>
            <Tag className="w-4 h-4 text-[#686E7E]" />
          </div>
          <h3 className="text-3xl font-mono font-medium text-black">
            GHS {(data?.event?.price || 20).toFixed(2)}
          </h3>
          <p className="text-xs text-[#686E7E] mt-1.5 flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full ${
                data?.event?.isActive ? "bg-[#15803D]" : "bg-[#686E7E]"
              }`}
            />
            <span>
              {data?.event?.isActive
                ? "Registration Active"
                : "Registration Closed"}
            </span>
          </p>
        </Card>
      </div>

      {/* Filter & Search */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-3 justify-between items-center">
          <form
            onSubmit={handleSearchSubmit}
            className="flex items-center gap-2.5 w-full sm:w-96"
          >
            <div className="relative w-full">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#686E7E]" />
              <input
                type="text"
                placeholder="Search by name, phone, or ref..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full h-11 pl-10 pr-4 bg-[#F0F1FA] rounded-[12px] text-sm text-black placeholder:text-[#686E7E] focus:outline-none focus:ring-2 focus:ring-black/15"
              />
            </div>
            <Button type="submit" size="sm">
              Search
            </Button>
          </form>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="h-11 bg-[#F0F1FA] text-black text-sm rounded-[12px] px-4 focus:outline-none focus:ring-2 focus:ring-black/15 w-full sm:w-auto"
            >
              <option value="">All Registrations</option>
              <option value="confirmed">Confirmed (Paid)</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Registrations Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-6">
            <SkeletonTable rows={5} columns={6} />
          </div>
        ) : !data?.registrations?.length ? (
          <div className="py-12">
            <EmptyState
              icon="users"
              title="No registrations found"
              description="No participants match your current filter or search."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="lusion-table w-full text-left text-sm whitespace-nowrap">
              <thead>
                <tr>
                  <th>Attendee</th>
                  <th>WhatsApp Phone</th>
                  <th className="text-right">Amount</th>
                  <th>Reference</th>
                  <th>Status</th>
                  <th>Registered</th>
                </tr>
              </thead>
              <tbody>
                {data.registrations.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <div className="font-medium text-black">{r.fullName}</div>
                      {r.email && (
                        <div className="text-xs text-[#686E7E]">{r.email}</div>
                      )}
                    </td>
                    <td className="font-mono text-xs text-black">{r.phone}</td>
                    <td className="text-right font-mono font-medium text-black">
                      GHS {r.amountPaid.toFixed(2)}
                    </td>
                    <td className="font-mono text-xs text-[#686E7E]">
                      {r.paymentReference}
                    </td>
                    <td>
                      {r.status === "confirmed" ? (
                        <Badge variant="success">Confirmed</Badge>
                      ) : r.status === "pending" ? (
                        <Badge variant="warning">Pending</Badge>
                      ) : (
                        <Badge variant="danger">Failed</Badge>
                      )}
                    </td>
                    <td className="text-xs font-mono text-[#686E7E]">
                      {formatDate(r.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data?.pagination && data.pagination.totalPages > 1 && (
          <div className="px-6 py-4 border-t border-[#E4E6EF] flex items-center justify-between text-xs font-mono text-[#686E7E]">
            <div>
              Page {data.pagination.page} of {data.pagination.totalPages} (
              {data.pagination.total} total)
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= data.pagination.totalPages}
                onClick={() => setPage(page + 1)}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {editModalOpen && (
        <Modal
          isOpen={editModalOpen}
          onClose={() => setEditModalOpen(false)}
          title="Update Masterclass Settings"
        >
          <form onSubmit={handleSaveSettings} className="space-y-4 pt-2">
            <div>
              <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-1.5">
                Event Title
              </label>
              <Input
                type="text"
                value={eventSettings.title}
                onChange={(e) =>
                  setEventSettings({ ...eventSettings, title: e.target.value })
                }
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-1.5">
                WhatsApp Group Invite Link
              </label>
              <Input
                type="url"
                placeholder="https://chat.whatsapp.com/..."
                value={eventSettings.whatsappGroupLink}
                onChange={(e) =>
                  setEventSettings({
                    ...eventSettings,
                    whatsappGroupLink: e.target.value,
                  })
                }
                required
              />
              <span className="text-xs text-[#686E7E] mt-1.5 block">
                Shown to attendees right after payment confirmation.
              </span>
            </div>

            <div>
              <label className="block text-[11px] font-mono uppercase tracking-[0.08em] text-[#686E7E] mb-1.5">
                Ticket Price (GHS)
              </label>
              <Input
                type="number"
                step="0.5"
                min="1"
                value={eventSettings.price}
                onChange={(e) =>
                  setEventSettings({ ...eventSettings, price: e.target.value })
                }
                required
              />
            </div>

            <label className="flex items-center gap-2.5 pt-2 text-sm text-black cursor-pointer">
              <input
                type="checkbox"
                id="isActiveToggle"
                checked={eventSettings.isActive}
                onChange={(e) =>
                  setEventSettings({
                    ...eventSettings,
                    isActive: e.target.checked,
                  })
                }
                className="accent-black w-4 h-4 rounded"
              />
              Registration Open (Active)
            </label>

            <div className="flex justify-end gap-2.5 pt-4 border-t border-[#E4E6EF]">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={savingSettings}>
                {savingSettings ? "Saving..." : "Save Settings"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
