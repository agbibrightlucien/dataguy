import { useState, useMemo } from "react";
import { useCustomers } from "../../hooks/useCustomers";
import { customersApi } from "../../api";
import toast from "react-hot-toast";
import {
  Card,
  Button,
  Badge,
  EmptyState,
  SkeletonTable,
  Reveal,
} from "../../components/ui";
import { formatDate } from "../../utils/formatters";
import { Search, Download } from "lucide-react";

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

export default function AgentCustomersPage() {
  const { data, isLoading, isError } = useCustomers();
  const [searchTerm, setSearchTerm] = useState("");
  const customers = useMemo(() => data?.customers || [], [data?.customers]);

  const handleExport = async () => {
    try {
      const response = await customersApi.exportCustomers();
      const filename = `customers-agent-${new Date()
        .toISOString()
        .slice(0, 10)}.csv`;
      downloadBlob(response, filename);
      toast.success("Customers CSV downloaded.");
    } catch (error) {
      console.error("Export failed", error);
      toast.error("Customer export failed. Try again.");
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

  return (
    <div className="space-y-6">
      <div className="animate-fade-in-up flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-[36px] font-normal text-black leading-tight">
            My customers
          </h1>
          <p className="text-sm text-[#686E7E] mt-1">
            Repeat buyers who purchased bundles from your store link.
          </p>
        </div>
        <Button onClick={handleExport}>
          <Download className="w-4 h-4" />
          Export CSV
        </Button>
      </div>

      <Reveal as={Card} delay={80} className="p-6 space-y-5">
        <div className="relative max-w-md">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#686E7E]" />
          <input
            type="text"
            placeholder="Search by customer name or phone"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-11 pl-11 pr-4 rounded-[12px] bg-[#F0F1FA] text-sm text-black placeholder:text-[#9BA0AE] focus:outline-none focus:bg-white focus:ring-1 focus:ring-black"
          />
        </div>

        {isLoading ? (
          <SkeletonTable rows={5} columns={5} />
        ) : isError ? (
          <EmptyState
            icon="error"
            title="Could not load customers"
            description="Refresh the page to try again."
          />
        ) : customers.length === 0 ? (
          <EmptyState
            icon="empty"
            title="No customers yet"
            description="Buyers who order through your store link will appear here."
          />
        ) : filteredCustomers.length === 0 ? (
          <EmptyState
            icon="search"
            title="No matches found"
            description={`No customer matches "${searchTerm}".`}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="lusion-table">
              <thead>
                <tr>
                  <th className="text-left">Customer</th>
                  <th className="text-left">Phone Number</th>
                  <th className="text-right">Total Orders</th>
                  <th className="text-right">Successful</th>
                  <th className="text-right">Last Order</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map((customer) => (
                  <tr key={customer.phone}>
                    <td className="font-medium text-black">
                      {customer.name || (
                        <span className="text-[#9BA0AE] font-normal">
                          Unnamed buyer
                        </span>
                      )}
                    </td>
                    <td className="font-mono text-xs text-[#181A20]">
                      {customer.phone}
                    </td>
                    <td className="text-right font-mono text-xs text-black tabular-nums">
                      {customer.totalOrdersCount ?? 0}
                    </td>
                    <td className="text-right">
                      <Badge variant="success" size="sm" showDot={false}>
                        {customer.successfulOrdersCount ?? 0}
                      </Badge>
                    </td>
                    <td className="text-right font-mono text-xs text-[#686E7E] whitespace-nowrap">
                      {customer.lastOrderAt
                        ? formatDate(customer.lastOrderAt)
                        : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Reveal>
    </div>
  );
}
