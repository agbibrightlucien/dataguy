import { useState, useMemo } from "react";
import { useCustomers } from "../../hooks/useCustomers";
import { customersApi, adminApi } from "../../api";
import toast from "react-hot-toast";
import {
  Card,
  Input,
  EmptyState,
  SkeletonTable,
  Modal,
  Button,
  Reveal,
} from "../../components/ui";
import { formatDate } from "../../utils/formatters";
import {
  Search,
  Download,
  User,
  Phone,
  UserPlus,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function AdminCustomersPage() {
  const { data, isLoading, isError, refetch } = useCustomers();
  const [searchTerm, setSearchTerm] = useState("");
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [isImporting, setIsImporting] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  const customers = useMemo(() => data?.customers || [], [data?.customers]);

  const handleExport = async () => {
    try {
      const response = await customersApi.exportCustomers();
      const filename = `customers-admin-${new Date().toISOString().slice(0, 10)}.csv`;
      downloadBlob(response, filename);
      toast.success("Customers export downloaded");
    } catch (error) {
      console.error("Export failed", error);
      toast.error("Customer export failed. Please try again.");
    }
  };

  const handleImportSubmit = async (e) => {
    e?.preventDefault();
    if (!importText.trim()) return;

    const rawPhones = importText.split(/[\s,]+/);
    setIsImporting(true);

    try {
      const result = await adminApi.addCustomers(rawPhones);
      toast.success(result.message || "Successfully imported customers");
      setIsImportModalOpen(false);
      setImportText("");
      refetch();
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Failed to add customers. Ensure valid input."
      );
    } finally {
      setIsImporting(false);
    }
  };

  const filteredCustomers = useMemo(() => {
    if (!searchTerm) return customers;
    const lowerSearch = searchTerm.toLowerCase();
    return customers.filter(
      (c) =>
        (c.name && c.name.toLowerCase().includes(lowerSearch)) ||
        (c.phone && c.phone.includes(lowerSearch))
    );
  }, [customers, searchTerm]);

  const totalPages = Math.ceil(filteredCustomers.length / itemsPerPage);
  const paginatedCustomers = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredCustomers.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredCustomers, currentPage, itemsPerPage]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#686E7E]">
            Admin Directory
          </p>
          <h1 className="text-3xl font-normal tracking-[-0.03em] text-black mt-1">
            Customers
          </h1>
          <p className="text-sm text-[#686E7E] mt-1">
            View customers and order history across the platform.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <div className="flex-1 sm:w-64">
            <Input
              icon={Search}
              placeholder="Search name or phone..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-white lusion-shadow"
            />
          </div>
          <Button
            variant="outline"
            onClick={() => setIsImportModalOpen(true)}
            className="whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4 mr-1.5" />
            Add Customers
          </Button>
          <Button onClick={handleExport} className="whitespace-nowrap">
            <Download className="w-4 h-4 mr-1.5" />
            Export
          </Button>
        </div>
      </div>

      <Reveal>
        <Card className="overflow-hidden">
          {isLoading ? (
            <div className="p-6">
              <SkeletonTable rows={5} columns={5} />
            </div>
          ) : isError ? (
            <EmptyState
              icon="error"
              title="Could not load customers"
              description="There was a problem loading the customer list. Please refresh."
            />
          ) : customers.length === 0 ? (
            <EmptyState
              icon="empty"
              title="No customers yet"
              description="No customers have placed orders on the platform yet."
            />
          ) : filteredCustomers.length === 0 ? (
            <EmptyState
              icon="search"
              title="No matches found"
              description={`No customer matches "${searchTerm}". Try another name or phone number.`}
            />
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="lusion-table w-full text-left text-sm whitespace-nowrap">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Phone Number</th>
                      <th className="text-right">Total Orders</th>
                      <th className="text-right">Successful</th>
                      <th>Last Order</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedCustomers.map((customer) => (
                      <tr key={customer.phone}>
                        <td>
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-black text-white flex items-center justify-center font-medium text-xs uppercase shrink-0">
                              {customer.name ? (
                                customer.name.charAt(0)
                              ) : (
                                <User className="w-3.5 h-3.5" />
                              )}
                            </div>
                            <span className="font-medium text-black">
                              {customer.name || (
                                <span className="text-[#686E7E] font-normal">
                                  Unknown
                                </span>
                              )}
                            </span>
                          </div>
                        </td>
                        <td>
                          <div className="flex items-center gap-2 font-mono text-black text-xs">
                            <Phone className="w-3.5 h-3.5 text-[#686E7E]" />
                            {customer.phone}
                          </div>
                        </td>
                        <td className="text-right font-mono text-black">
                          {customer.totalOrdersCount ?? 0}
                        </td>
                        <td className="text-right font-mono text-[#15803D] font-medium">
                          {customer.successfulOrdersCount ?? 0}
                        </td>
                        <td className="text-xs font-mono text-[#686E7E]">
                          {customer.lastOrderAt
                            ? formatDate(customer.lastOrderAt)
                            : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile card list */}
              <div className="md:hidden divide-y divide-[#E4E6EF]">
                {paginatedCustomers.map((customer) => (
                  <div key={customer.phone} className="p-4">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-9 h-9 rounded-full bg-black text-white flex items-center justify-center font-medium text-xs uppercase shrink-0">
                        {customer.name ? (
                          customer.name.charAt(0)
                        ) : (
                          <User className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-black truncate">
                          {customer.name || (
                            <span className="text-[#686E7E] font-normal">
                              Unknown
                            </span>
                          )}
                        </p>
                        <p className="text-xs font-mono text-[#686E7E]">
                          {customer.phone}
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div className="bg-[#F0F1FA] rounded-xl p-2.5">
                        <p className="text-[11px] font-mono uppercase text-[#686E7E]">
                          Total Orders
                        </p>
                        <p className="font-mono font-medium text-black mt-0.5">
                          {customer.totalOrdersCount ?? 0}
                        </p>
                      </div>
                      <div className="bg-[#F0F1FA] rounded-xl p-2.5">
                        <p className="text-[11px] font-mono uppercase text-[#686E7E]">
                          Successful
                        </p>
                        <p className="font-mono font-medium text-[#15803D] mt-0.5">
                          {customer.successfulOrdersCount ?? 0}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs font-mono text-[#686E7E] mt-2.5">
                      Last order:{" "}
                      {customer.lastOrderAt
                        ? formatDate(customer.lastOrderAt)
                        : "-"}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}

          {totalPages > 1 && (
            <div className="p-4 border-t border-[#E4E6EF] flex items-center justify-between">
              <p className="text-xs font-mono text-[#686E7E]">
                Page {currentPage} of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  disabled={currentPage === totalPages}
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      </Reveal>

      <Modal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        title="Add USSD-Eligible Customers"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsImportModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isImporting}
              disabled={!importText.trim()}
              onClick={handleImportSubmit}
            >
              Import Customers
            </Button>
          </>
        }
      >
        <form onSubmit={handleImportSubmit} className="space-y-4">
          <p className="text-sm text-[#686E7E]">
            Paste phone numbers separated by spaces, commas, or new lines. They will bypass the USSD web-order block automatically.
          </p>
          <textarea
            className="w-full h-32 rounded-[12px] bg-[#F0F1FA] p-3.5 text-sm font-mono text-black placeholder:text-[#686E7E] focus:outline-none focus:ring-2 focus:ring-black/15"
            placeholder="0241234567, 0557654321..."
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
          />
        </form>
      </Modal>
    </div>
  );
}
