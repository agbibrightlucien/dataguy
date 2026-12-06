import { useQuery } from "@tanstack/react-query";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import {
  BarChart3,
  TrendingUp,
  Download,
  CheckCircle,
  Package,
} from "lucide-react";
import { Card, Button, Spinner, Reveal } from "../../components/ui";
import { useCountUp } from "../../hooks";
import { adminApi } from "../../api";
import { formatCurrency } from "../../utils/formatters";
import toast from "react-hot-toast";

function StatValue({ value, format, className }) {
  const numeric = Number(value) || 0;
  const animated = useCountUp(numeric, { start: true, duration: 900 });
  return (
    <span className={className}>
      {format ? format(animated) : Math.round(animated).toLocaleString()}
    </span>
  );
}

const COLORS = [
  "#000000",
  "#1A2FFB",
  "#2B2E3A",
  "#525868",
  "#7D8394",
  "#A3A8B8",
  "#C5C9D6",
  "#3A4A8C",
];

export default function AdminReportsPage() {
  const { data: response, isLoading, refetch } = useQuery({
    queryKey: ["admin", "reports"],
    queryFn: () => adminApi.getReportsData(),
  });

  const reports = response?.data || {};

  const handleExportCSV = (dataStr, filename) => {
    try {
      if (!dataStr) return;
      const blob = new Blob([dataStr], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute("download", filename);
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success(`${filename} exported successfully`);
    } catch {
      toast.error("Failed to export data");
    }
  };

  const exportSalesCSV = () => {
    if (!reports.salesTrend?.length) return toast.error("No data available");
    let csv = "Date,Revenue,Orders\n";
    reports.salesTrend.forEach((row) => {
      csv += `${row.date},${row.revenue},${row.orders}\n`;
    });
    handleExportCSV(csv, "sales_trend_30days.csv");
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#686E7E]">
            Performance
          </p>
          <h1 className="text-3xl font-normal tracking-[-0.03em] text-black mt-1">
            Sales Reports
          </h1>
          <p className="text-sm text-[#686E7E] mt-1">
            Platform revenue, order volume, and success rate over the last 30 days.
          </p>
        </div>
        <Button variant="outline" onClick={() => refetch()} disabled={isLoading}>
          <TrendingUp className="w-4 h-4 mr-1.5" />
          Refresh Data
        </Button>
      </div>

      {/* Top Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Reveal delay={0}>
          <Card className="p-6">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#686E7E]">
                30D Revenue
              </p>
              <BarChart3 className="w-4 h-4 text-[#686E7E]" />
            </div>
            <h3 className="text-2xl font-mono font-medium text-black">
              <StatValue
                value={reports.overview?.totalRevenue}
                format={formatCurrency}
              />
            </h3>
          </Card>
        </Reveal>

        <Reveal delay={60}>
          <Card className="p-6">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#686E7E]">
                30D Order Volume
              </p>
              <Package className="w-4 h-4 text-[#686E7E]" />
            </div>
            <h3 className="text-2xl font-mono font-medium text-black">
              <StatValue value={reports.overview?.totalVolume} />
            </h3>
          </Card>
        </Reveal>

        <Reveal delay={120}>
          <Card className="p-6 bg-black text-white">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#A0A5B5]">
                Order Success Rate
              </p>
              <CheckCircle className="w-4 h-4 text-[#4ADE80]" />
            </div>
            <h3 className="text-2xl font-mono font-medium text-white">
              <StatValue
                value={reports.overview?.successRate}
                format={(v) => `${v.toFixed(1)}%`}
              />
            </h3>
          </Card>
        </Reveal>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Reveal className="lg:col-span-2">
          <Card className="p-6">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xs font-mono uppercase tracking-[0.12em] text-[#686E7E]">
                Revenue Trend
              </h3>
              <Button variant="outline" size="sm" onClick={exportSalesCSV}>
                <Download className="w-3.5 h-3.5 mr-1.5" />
                Export CSV
              </Button>
            </div>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={reports.salesTrend}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#E4E6EF"
                  />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tickMargin={10}
                    stroke="#686E7E"
                    fontSize={11}
                    tickFormatter={(val) =>
                      new Date(val).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })
                    }
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    stroke="#686E7E"
                    fontSize={11}
                    tickFormatter={(val) => `GHS ${val}`}
                  />
                  <Tooltip
                    cursor={{ stroke: "#C5C9D6" }}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E4E6EF",
                      boxShadow: "0 10px 30px rgba(0,0,0,0.06)",
                    }}
                    formatter={(value, name) => [
                      name === "revenue" ? `GHS ${value.toFixed(2)}` : value,
                      name.charAt(0).toUpperCase() + name.slice(1),
                    ]}
                  />
                  <Line
                    type="monotone"
                    dataKey="revenue"
                    stroke="#1A2FFB"
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 5, fill: "#000000" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Reveal>

        <Reveal delay={80}>
          <Card className="p-6 flex flex-col">
            <div className="mb-3">
              <h3 className="text-xs font-mono uppercase tracking-[0.12em] text-[#686E7E]">
                MTN Volume Distribution
              </h3>
              <p className="text-xs text-[#686E7E] mt-1">
                Order share over the last 30 days.
              </p>
            </div>
            <div className="h-[300px]">
              {reports.volumeDistribution?.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={reports.volumeDistribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={70}
                      outerRadius={102}
                      paddingAngle={4}
                      dataKey="value"
                      stroke="none"
                    >
                      {reports.volumeDistribution.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={COLORS[index % COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => [value, "Orders"]}
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #E4E6EF",
                        boxShadow: "0 10px 30px rgba(0,0,0,0.06)",
                      }}
                    />
                    <Legend
                      verticalAlign="bottom"
                      height={36}
                      iconType="circle"
                      wrapperStyle={{ fontSize: "11px" }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-[#686E7E] text-sm">
                  No data available yet.
                </div>
              )}
            </div>
          </Card>
        </Reveal>
      </div>
    </div>
  );
}
