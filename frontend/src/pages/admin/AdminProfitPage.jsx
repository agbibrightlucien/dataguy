import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  Wallet,
  TrendingUp,
  CreditCard,
  MinusCircle,
  Plus,
  Trash2,
  Calendar,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  TrendingDown,
  Info,
  ChevronLeft,
  ChevronRight,
  Search,
} from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as ChartTooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { Card, Button, Spinner, Reveal } from "../../components/ui";
import { useCountUp } from "../../hooks";
import { adminApi } from "../../api";
import { formatCurrency } from "../../utils/formatters";
import toast from "react-hot-toast";

function StatValue({ value, isLoading, className }) {
  const numeric = Number(value) || 0;
  const animated = useCountUp(numeric, { start: !isLoading, duration: 900 });
  return (
    <span className={className}>
      {isLoading ? "..." : formatCurrency(animated)}
    </span>
  );
}

const MONTHS = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
];

const PIE_COLORS = ["#000000", "#2B2E3A", "#686E7E", "#9AA0B2", "#C5C9D6", "#1A2FFB"];

export default function AdminProfitPage() {
  const currentDate = new Date();

  const [selectedMonth, setSelectedMonth] = useState(currentDate.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(currentDate.getFullYear());

  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [expenseForm, setExpenseForm] = useState({
    category: "SMS Credits",
    amount: "",
    description: "",
    date: currentDate.toISOString().split("T")[0],
  });

  const { data: analysisData, isLoading, refetch } = useQuery({
    queryKey: ["admin", "profit-analysis", selectedMonth, selectedYear],
    queryFn: async () => {
      const response = await adminApi.getProfitAnalysis({
        month: selectedMonth,
        year: selectedYear,
      });
      return response.data;
    },
  });

  const logExpenseMutation = useMutation({
    mutationFn: (data) => adminApi.createExpense(data),
    onSuccess: () => {
      toast.success("Expense logged successfully");
      setExpenseForm({
        category: "SMS Credits",
        amount: "",
        description: "",
        date: currentDate.toISOString().split("T")[0],
      });
      refetch();
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to log expense");
    },
  });

  const deleteExpenseMutation = useMutation({
    mutationFn: (id) => adminApi.deleteExpense(id),
    onSuccess: () => {
      toast.success("Expense deleted successfully");
      refetch();
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to delete expense");
    },
  });

  const handleLogExpense = (e) => {
    e.preventDefault();
    if (!expenseForm.amount || parseFloat(expenseForm.amount) <= 0) {
      toast.error("Please enter a valid amount");
      return;
    }
    logExpenseMutation.mutate({
      ...expenseForm,
      amount: parseFloat(expenseForm.amount),
    });
  };

  const handleDeleteExpense = (id) => {
    if (window.confirm("Are you sure you want to delete this expense?")) {
      deleteExpenseMutation.mutate(id);
    }
  };

  const overview = analysisData?.overview || {
    totalGrossCollected: "0.00",
    totalGatewayFees: "0.00",
    totalNetSettlement: "0.00",
    totalWholesaleCosts: "0.00",
    totalCommissions: "0.00",
    totalExpenses: "0.00",
    totalWithdrawalFees: "0.00",
    totalNetProfit: "0.00",
  };

  const overall = analysisData?.overall || {
    totalGrossCollected: "0.00",
    totalGatewayFees: "0.00",
    totalNetSettlement: "0.00",
    totalWholesaleCosts: "0.00",
    totalCommissions: "0.00",
    totalExpenses: "0.00",
    totalWithdrawalFees: "0.00",
    totalNetProfit: "0.00",
  };

  const ledger = analysisData?.ledger || [];
  const expensesList = analysisData?.expenses || [];
  const networkBreakdown = analysisData?.networkBreakdown || [];

  const filteredLedger = ledger.filter(
    (item) =>
      item.customerPhone?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.network?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalPages = Math.ceil(filteredLedger.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedLedger = filteredLedger.slice(
    startIndex,
    startIndex + itemsPerPage
  );

  const pieData = [
    {
      name: "Supplier Wholesale Cost",
      value: parseFloat(overview.totalWholesaleCosts || 0),
    },
    { name: "Gateway Fees", value: parseFloat(overview.totalGatewayFees || 0) },
    {
      name: "Agent Commissions",
      value: parseFloat(overview.totalCommissions || 0),
    },
    {
      name: "Platform Expenses",
      value: parseFloat(overview.totalExpenses || 0),
    },
    {
      name: "Withdrawal Fees",
      value: parseFloat(overview.totalWithdrawalFees || 0),
    },
  ];

  const netProfitVal = parseFloat(overview.totalNetProfit);
  if (netProfitVal > 0) {
    pieData.push({ name: "Net Platform Profit", value: netProfitVal });
  }

  const barData = networkBreakdown.map((item) => ({
    network: item.network,
    Revenue: parseFloat(item.grossCollected),
    Profit: parseFloat(item.netProfit),
  }));

  const isProfitPositive = parseFloat(overview.totalNetProfit) >= 0;
  const isOverallPositive = parseFloat(overall.totalNetProfit) >= 0;

  const fieldCls =
    "w-full h-11 rounded-[12px] bg-[#F0F1FA] px-3.5 text-sm text-black focus:outline-none focus:ring-2 focus:ring-black/15";

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#686E7E]">
            Finance
          </p>
          <h1 className="text-3xl font-normal tracking-[-0.03em] text-black mt-1">
            Profit Analysis
          </h1>
          <p className="text-sm text-[#686E7E] mt-1">
            Track gross collections, gateway cuts, supplier costs, expenses, and net margins.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-white px-3.5 py-2 rounded-full lusion-shadow">
          <Calendar className="w-4 h-4 text-[#686E7E]" />
          <select
            className="bg-transparent border-0 text-xs font-mono uppercase text-black focus:outline-none cursor-pointer"
            value={selectedMonth}
            onChange={(e) => {
              setSelectedMonth(parseInt(e.target.value));
              setCurrentPage(1);
            }}
          >
            {MONTHS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
          <select
            className="bg-transparent border-0 text-xs font-mono text-black focus:outline-none cursor-pointer"
            value={selectedYear}
            onChange={(e) => {
              setSelectedYear(parseInt(e.target.value));
              setCurrentPage(1);
            }}
          >
            {[2025, 2026, 2027].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col justify-center items-center py-24 gap-3">
          <Spinner className="w-8 h-8" />
          <span className="text-xs font-mono uppercase tracking-[0.1em] text-[#686E7E]">
            Calculating profit metrics...
          </span>
        </div>
      ) : (
        <>
          {/* Metrics Dashboard */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <Reveal delay={0}>
              <Card className="p-6">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#686E7E]">
                    Gross Collections
                  </span>
                  <Layers className="w-4 h-4 text-[#686E7E]" />
                </div>
                <div className="text-2xl font-mono font-medium text-black">
                  <StatValue value={overview.totalGrossCollected} />
                </div>
                <p className="text-xs text-[#686E7E] mt-2 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5" />
                  Bundle prices paid plus service fees
                </p>
              </Card>
            </Reveal>

            <Reveal delay={40}>
              <Card className="p-6">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#686E7E]">
                    Gateway Deductions
                  </span>
                  <CreditCard className="w-4 h-4 text-[#686E7E]" />
                </div>
                <div className="text-2xl font-mono font-medium text-black">
                  <StatValue value={overview.totalGatewayFees} />
                </div>
                <p className="text-xs text-[#C62828] mt-2 flex items-center gap-1.5">
                  <TrendingDown className="w-3.5 h-3.5" />
                  Paystack and Moolre transaction fees
                </p>
              </Card>
            </Reveal>

            <Reveal delay={80}>
              <Card className="p-6">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#686E7E]">
                    Net Settlement
                  </span>
                  <Wallet className="w-4 h-4 text-[#686E7E]" />
                </div>
                <div className="text-2xl font-mono font-medium text-black">
                  <StatValue value={overview.totalNetSettlement} />
                </div>
                <p className="text-xs text-[#15803D] mt-2 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5" />
                  Settled funds into merchant account
                </p>
              </Card>
            </Reveal>

            <Reveal delay={120}>
              <Card className="p-6">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#686E7E]">
                    Wholesale Costs
                  </span>
                  <Layers className="w-4 h-4 text-[#686E7E]" />
                </div>
                <div className="text-2xl font-mono font-medium text-black">
                  <StatValue value={overview.totalWholesaleCosts} />
                </div>
                <p className="text-xs text-[#686E7E] mt-2 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5" />
                  Supplier wholesale plus deposit markups
                </p>
              </Card>
            </Reveal>

            <Reveal delay={160}>
              <Card className="p-6">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#686E7E]">
                    Platform Expenses
                  </span>
                  <MinusCircle className="w-4 h-4 text-[#686E7E]" />
                </div>
                <div className="text-2xl font-mono font-medium text-black">
                  <StatValue value={overview.totalExpenses} />
                </div>
                <p className="text-xs text-[#686E7E] mt-2 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5" />
                  Operating costs logged this month
                </p>
              </Card>
            </Reveal>

            <Reveal delay={200}>
              <Card className="p-6">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#686E7E]">
                    Withdrawal Fees
                  </span>
                  <TrendingDown className="w-4 h-4 text-[#686E7E]" />
                </div>
                <div className="text-2xl font-mono font-medium text-black">
                  <StatValue value={overview.totalWithdrawalFees} />
                </div>
                <p className="text-xs text-[#686E7E] mt-2 flex items-center gap-1.5">
                  <TrendingDown className="w-3.5 h-3.5" />
                  Moolre payout transfer charges
                </p>
              </Card>
            </Reveal>

            {/* Net Platform Profit (This Month) */}
            <Reveal delay={240}>
              <Card className="p-6 bg-black text-white">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#A0A5B5]">
                    Net Profit (This Month)
                  </span>
                  {isProfitPositive ? (
                    <ArrowUpRight className="w-4 h-4 text-[#4ADE80]" />
                  ) : (
                    <ArrowDownRight className="w-4 h-4 text-[#F87171]" />
                  )}
                </div>
                <div className="text-3xl font-mono font-medium text-white">
                  <StatValue value={overview.totalNetProfit} />
                </div>
                <p className="text-[11px] font-mono text-[#A0A5B5] mt-2 leading-relaxed">
                  Settlement minus wholesale, commissions, expenses, and payout fees.
                </p>
                <p
                  className={`text-xs font-mono mt-3 ${
                    isProfitPositive ? "text-[#4ADE80]" : "text-[#F87171]"
                  }`}
                >
                  {isProfitPositive ? "Positive monthly margin" : "Monthly loss detected"}
                </p>
              </Card>
            </Reveal>

            {/* Overall Net Profit (All Months) */}
            <Reveal delay={280} className="sm:col-span-1 lg:col-span-2">
              <Card className="p-6 bg-[#14161F] text-white h-full flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#A0A5B5]">
                      Overall Net Profit (All Months)
                    </span>
                    <TrendingUp className="w-4 h-4 text-white" />
                  </div>
                  <div className="text-3xl font-mono font-medium text-white">
                    <StatValue value={overall.totalNetProfit} />
                  </div>
                  <p className="text-xs font-mono text-[#A0A5B5] mt-2">
                    Cumulative platform profit across all recorded months.
                  </p>
                </div>
                <p
                  className={`text-xs font-mono mt-4 ${
                    isOverallPositive ? "text-[#4ADE80]" : "text-[#F87171]"
                  }`}
                >
                  {isOverallPositive ? "Positive lifetime balance" : "Negative lifetime balance"}
                </p>
              </Card>
            </Reveal>
          </div>

          {/* Visual Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Reveal>
              <Card className="p-6">
                <h3 className="text-xs font-mono uppercase tracking-[0.12em] text-[#686E7E] mb-4">
                  Cost and Profit Allocation
                </h3>
                <div className="h-64">
                  {parseFloat(overview.totalGrossCollected) === 0 ? (
                    <div className="w-full h-full flex items-center justify-center text-sm text-[#686E7E]">
                      No transactions recorded for this month.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={58}
                          outerRadius={80}
                          paddingAngle={3}
                          dataKey="value"
                          stroke="none"
                        >
                          {pieData.map((entry, index) => (
                            <Cell
                              key={`cell-${index}`}
                              fill={PIE_COLORS[index % PIE_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <ChartTooltip
                          formatter={(value) => formatCurrency(value)}
                          contentStyle={{
                            borderRadius: "12px",
                            border: "1px solid #E4E6EF",
                            boxShadow: "0 10px 30px rgba(0,0,0,0.06)",
                          }}
                        />
                        <Legend
                          layout="horizontal"
                          verticalAlign="bottom"
                          align="center"
                          iconType="circle"
                          wrapperStyle={{ fontSize: "11px", paddingTop: "12px" }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </Card>
            </Reveal>

            <Reveal delay={80}>
              <Card className="p-6">
                <h3 className="text-xs font-mono uppercase tracking-[0.12em] text-[#686E7E] mb-4">
                  Operator Revenue vs Profit
                </h3>
                <div className="h-64">
                  {networkBreakdown.length === 0 ? (
                    <div className="w-full h-full flex items-center justify-center text-sm text-[#686E7E]">
                      No operator metrics available.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={barData}
                        margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="#E4E6EF"
                        />
                        <XAxis
                          dataKey="network"
                          stroke="#686E7E"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          stroke="#686E7E"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                        />
                        <ChartTooltip
                          formatter={(value) => formatCurrency(value)}
                          contentStyle={{
                            borderRadius: "12px",
                            border: "1px solid #E4E6EF",
                            boxShadow: "0 10px 30px rgba(0,0,0,0.06)",
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: "11px" }} />
                        <Bar dataKey="Revenue" fill="#2B2E3A" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="Profit" fill="#1A2FFB" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </Card>
            </Reveal>
          </div>

          {/* Operator Margin Ledger */}
          <Reveal>
            <Card className="overflow-hidden">
              <div className="px-6 py-5 border-b border-[#E4E6EF]">
                <h3 className="text-xs font-mono uppercase tracking-[0.12em] text-[#686E7E]">
                  Operator Margin Ledger
                </h3>
              </div>

              {networkBreakdown.length === 0 ? (
                <div className="text-center py-10 text-[#686E7E] text-sm">
                  No operator records found.
                </div>
              ) : (
                <>
                  <div className="hidden md:block overflow-x-auto">
                    <table className="lusion-table w-full text-left text-sm whitespace-nowrap">
                      <thead>
                        <tr>
                          <th>Operator</th>
                          <th className="text-right">Orders</th>
                          <th className="text-right">Gross Collected</th>
                          <th className="text-right">Gateway Cuts</th>
                          <th className="text-right">Commissions</th>
                          <th className="text-right">Wholesale Cost</th>
                          <th className="text-right">Net Margin</th>
                        </tr>
                      </thead>
                      <tbody>
                        {networkBreakdown.map((item, idx) => (
                          <tr key={idx}>
                            <td className="font-medium text-black">
                              {item.network}
                            </td>
                            <td className="text-right font-mono text-black">
                              {item.orders}
                            </td>
                            <td className="text-right font-mono text-black">
                              {formatCurrency(item.grossCollected)}
                            </td>
                            <td className="text-right font-mono text-[#C62828]">
                              -{formatCurrency(item.gatewayFee)}
                            </td>
                            <td className="text-right font-mono text-[#686E7E]">
                              -{formatCurrency(item.commission)}
                            </td>
                            <td className="text-right font-mono text-black">
                              -{formatCurrency(item.actualHubnetCost)}
                            </td>
                            <td
                              className={`text-right font-mono font-medium ${
                                parseFloat(item.netProfit) >= 0
                                  ? "text-[#15803D]"
                                  : "text-[#C62828]"
                              }`}
                            >
                              {formatCurrency(item.netProfit)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="md:hidden divide-y divide-[#E4E6EF]">
                    {networkBreakdown.map((item, idx) => (
                      <div key={idx} className="p-4">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium text-black">
                            {item.network}
                          </span>
                          <span className="text-xs font-mono text-[#686E7E]">
                            {item.orders} orders
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="flex justify-between">
                            <span className="text-[#686E7E]">Gross</span>
                            <span className="font-mono text-black">
                              {formatCurrency(item.grossCollected)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#686E7E]">Gateway</span>
                            <span className="font-mono text-[#C62828]">
                              -{formatCurrency(item.gatewayFee)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#686E7E]">Commission</span>
                            <span className="font-mono text-[#686E7E]">
                              -{formatCurrency(item.commission)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#686E7E]">Wholesale</span>
                            <span className="font-mono text-black">
                              -{formatCurrency(item.actualHubnetCost)}
                            </span>
                          </div>
                        </div>
                        <div className="flex justify-between items-center mt-2.5 pt-2.5 border-t border-[#E4E6EF]">
                          <span className="text-xs font-mono uppercase text-[#686E7E]">
                            Net Margin
                          </span>
                          <span
                            className={`font-mono font-medium ${
                              parseFloat(item.netProfit) >= 0
                                ? "text-[#15803D]"
                                : "text-[#C62828]"
                            }`}
                          >
                            {formatCurrency(item.netProfit)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </Card>
          </Reveal>

          {/* Operating Cost Expenses */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Reveal>
              <Card className="p-6 h-fit">
                <h3 className="text-xs font-mono uppercase tracking-[0.12em] text-[#686E7E] mb-4">
                  Log Platform Expense
                </h3>

                <form onSubmit={handleLogExpense} className="space-y-4">
                  <div>
                    <label className="block text-[11px] font-mono uppercase text-[#686E7E] mb-1.5">
                      Category
                    </label>
                    <select
                      className={fieldCls}
                      value={expenseForm.category}
                      onChange={(e) =>
                        setExpenseForm({
                          ...expenseForm,
                          category: e.target.value,
                        })
                      }
                    >
                      <option value="SMS Credits">SMS Credits Top-up</option>
                      <option value="Hosting">Monthly Hosting</option>
                      <option value="Supplier Deposit Fee">
                        Supplier Deposit Fee
                      </option>
                      <option value="Support Operational">
                        Support / Staff
                      </option>
                      <option value="Domain">Domain Registration</option>
                      <option value="Other">Other Expenses</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono uppercase text-[#686E7E] mb-1.5">
                      Amount (GHS)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      className={fieldCls}
                      placeholder="0.00"
                      value={expenseForm.amount}
                      onChange={(e) =>
                        setExpenseForm({ ...expenseForm, amount: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono uppercase text-[#686E7E] mb-1.5">
                      Description
                    </label>
                    <textarea
                      className="w-full rounded-[12px] bg-[#F0F1FA] px-3.5 py-2.5 text-sm text-black placeholder:text-[#686E7E] focus:outline-none focus:ring-2 focus:ring-black/15"
                      rows="2"
                      placeholder="Example: 5000 SMS credit top-up"
                      value={expenseForm.description}
                      onChange={(e) =>
                        setExpenseForm({
                          ...expenseForm,
                          description: e.target.value,
                        })
                      }
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono uppercase text-[#686E7E] mb-1.5">
                      Expense Date
                    </label>
                    <input
                      type="date"
                      className={fieldCls}
                      value={expenseForm.date}
                      onChange={(e) =>
                        setExpenseForm({ ...expenseForm, date: e.target.value })
                      }
                      required
                    />
                  </div>

                  <Button
                    type="submit"
                    className="w-full"
                    disabled={logExpenseMutation.isPending}
                  >
                    {logExpenseMutation.isPending ? (
                      <Spinner className="w-4 h-4 mr-2" />
                    ) : (
                      <>
                        <Plus className="w-4 h-4 mr-1.5" />
                        Add Expense
                      </>
                    )}
                  </Button>
                </form>
              </Card>
            </Reveal>

            <Reveal delay={80} className="lg:col-span-2">
              <Card className="overflow-hidden flex flex-col justify-between h-full">
                <div>
                  <div className="px-6 py-5 border-b border-[#E4E6EF]">
                    <h3 className="text-xs font-mono uppercase tracking-[0.12em] text-[#686E7E]">
                      Operational Expenses Log
                    </h3>
                  </div>

                  {expensesList.length === 0 ? (
                    <div className="text-center py-12 text-[#686E7E] text-sm">
                      No operating expenses logged for this month.
                    </div>
                  ) : (
                    <>
                      <div className="hidden md:block overflow-x-auto">
                        <table className="lusion-table w-full text-left text-sm whitespace-nowrap">
                          <thead>
                            <tr>
                              <th>Date</th>
                              <th>Category</th>
                              <th>Description</th>
                              <th className="text-right">Amount</th>
                              <th className="text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {expensesList.map((exp) => (
                              <tr key={exp.id}>
                                <td className="text-xs font-mono text-[#686E7E]">
                                  {new Date(exp.date).toLocaleDateString()}
                                </td>
                                <td className="font-medium text-black">
                                  {exp.category}
                                </td>
                                <td
                                  className="text-xs text-[#686E7E] max-w-xs truncate"
                                  title={exp.description}
                                >
                                  {exp.description || "-"}
                                </td>
                                <td className="text-right font-mono text-[#C62828]">
                                  {formatCurrency(exp.amount)}
                                </td>
                                <td className="text-right">
                                  <button
                                    onClick={() => handleDeleteExpense(exp.id)}
                                    className="p-1.5 text-[#686E7E] hover:text-[#C62828] transition-colors"
                                    disabled={deleteExpenseMutation.isPending}
                                    title="Remove expense"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="md:hidden divide-y divide-[#E4E6EF]">
                        {expensesList.map((exp) => (
                          <div
                            key={exp.id}
                            className="p-4 flex items-start justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-black text-sm">
                                  {exp.category}
                                </span>
                                <span className="text-xs font-mono text-[#686E7E]">
                                  {new Date(exp.date).toLocaleDateString()}
                                </span>
                              </div>
                              {exp.description && (
                                <p className="text-xs text-[#686E7E] mt-0.5 truncate">
                                  {exp.description}
                                </p>
                              )}
                              <p className="text-sm font-mono font-medium text-[#C62828] mt-1">
                                {formatCurrency(exp.amount)}
                              </p>
                            </div>
                            <button
                              onClick={() => handleDeleteExpense(exp.id)}
                              className="p-1.5 shrink-0 text-[#686E7E] hover:text-[#C62828] transition-colors"
                              disabled={deleteExpenseMutation.isPending}
                              title="Remove expense"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {expensesList.length > 0 && (
                  <div className="border-t border-[#E4E6EF] px-6 py-4 flex items-center justify-between text-sm">
                    <span className="text-xs font-mono uppercase text-[#686E7E]">
                      Total Monthly Expenses
                    </span>
                    <span className="font-mono font-medium text-[#C62828]">
                      {formatCurrency(overview.totalExpenses)}
                    </span>
                  </div>
                )}
              </Card>
            </Reveal>
          </div>

          {/* Transaction Ledger */}
          <Reveal>
            <Card className="overflow-hidden">
              <div className="p-6 border-b border-[#E4E6EF] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-xs font-mono uppercase tracking-[0.12em] text-[#686E7E]">
                    Transaction Profit Ledger
                  </h3>
                  <p className="text-xs text-[#686E7E] mt-1">
                    Order-level breakdown of gross payment, gateway fees, wholesale cost, and net margin.
                  </p>
                </div>

                <div className="relative max-w-xs w-full">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#686E7E]" />
                  <input
                    type="text"
                    placeholder="Search phone or operator..."
                    className="w-full h-10 pl-10 pr-4 text-sm rounded-[12px] bg-[#F0F1FA] text-black placeholder:text-[#686E7E] focus:outline-none focus:ring-2 focus:ring-black/15"
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setCurrentPage(1);
                    }}
                  />
                </div>
              </div>

              {paginatedLedger.length === 0 ? (
                <div className="text-center py-12 text-[#686E7E] text-sm">
                  No matching transactions found.
                </div>
              ) : (
                <>
                  <div className="hidden lg:block overflow-x-auto">
                    <table className="lusion-table w-full text-left text-xs whitespace-nowrap">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Recipient</th>
                          <th>Operator</th>
                          <th>Volume</th>
                          <th className="text-center">Gateway</th>
                          <th className="text-right">Gross</th>
                          <th className="text-right">Gateway Cut</th>
                          <th className="text-right">Commission</th>
                          <th className="text-right">Supplier</th>
                          <th className="text-right">Net Margin</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedLedger.map((item) => (
                          <tr key={item.id}>
                            <td className="font-mono text-[#686E7E]">
                              {new Date(item.createdAt).toLocaleString()}
                            </td>
                            <td className="font-mono font-medium text-black">
                              {item.customerPhone}
                            </td>
                            <td className="font-medium text-black">
                              {item.network}
                            </td>
                            <td className="font-mono text-[#686E7E]">
                              {item.volume}
                            </td>
                            <td className="text-center">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#F0F1FA] text-black uppercase">
                                {item.paymentProvider}
                              </span>
                            </td>
                            <td className="text-right font-mono text-black">
                              {formatCurrency(item.grossCollected)}
                            </td>
                            <td className="text-right font-mono text-[#C62828]">
                              -{formatCurrency(item.gatewayFee)}
                            </td>
                            <td className="text-right font-mono text-[#686E7E]">
                              -{formatCurrency(item.commission)}
                            </td>
                            <td className="text-right font-mono text-black">
                              -{formatCurrency(item.actualHubnetCost)}
                            </td>
                            <td
                              className={`text-right font-mono font-medium ${
                                parseFloat(item.netProfit) >= 0
                                  ? "text-[#15803D]"
                                  : "text-[#C62828]"
                              }`}
                            >
                              {formatCurrency(item.netProfit)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="lg:hidden divide-y divide-[#E4E6EF]">
                    {paginatedLedger.map((item) => (
                      <div key={item.id} className="p-4">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-mono font-medium text-black text-sm">
                            {item.customerPhone}
                          </span>
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#F0F1FA] text-black uppercase">
                            {item.paymentProvider}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-[#686E7E] mb-3">
                          <span className="font-medium text-black">
                            {item.network}
                          </span>
                          <span>/</span>
                          <span>{item.volume}</span>
                          <span>/</span>
                          <span className="font-mono">
                            {new Date(item.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="flex justify-between">
                            <span className="text-[#686E7E]">Gross</span>
                            <span className="font-mono text-black">
                              {formatCurrency(item.grossCollected)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#686E7E]">Gateway</span>
                            <span className="font-mono text-[#C62828]">
                              -{formatCurrency(item.gatewayFee)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#686E7E]">Commission</span>
                            <span className="font-mono text-[#686E7E]">
                              -{formatCurrency(item.commission)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#686E7E]">Supplier</span>
                            <span className="font-mono text-black">
                              -{formatCurrency(item.actualHubnetCost)}
                            </span>
                          </div>
                        </div>
                        <div className="flex justify-between items-center mt-2.5 pt-2.5 border-t border-[#E4E6EF]">
                          <span className="text-xs font-mono uppercase text-[#686E7E]">
                            Net Margin
                          </span>
                          <span
                            className={`font-mono font-medium ${
                              parseFloat(item.netProfit) >= 0
                                ? "text-[#15803D]"
                                : "text-[#C62828]"
                            }`}
                          >
                            {formatCurrency(item.netProfit)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {totalPages > 1 && (
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-[#E4E6EF] px-6 py-4">
                  <span className="text-xs font-mono text-[#686E7E]">
                    Showing {startIndex + 1} to{" "}
                    {Math.min(startIndex + itemsPerPage, filteredLedger.length)}{" "}
                    of {filteredLedger.length}
                  </span>

                  <div className="flex sm:hidden items-center justify-between gap-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setCurrentPage((prev) => Math.max(prev - 1, 1))
                      }
                      disabled={currentPage === 1}
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </Button>
                    <span className="text-xs font-mono text-[#686E7E]">
                      Page {currentPage} of {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                      }
                      disabled={currentPage === totalPages}
                    >
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>

                  <div className="hidden sm:flex items-center gap-1 flex-wrap justify-end">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setCurrentPage((prev) => Math.max(prev - 1, 1))
                      }
                      disabled={currentPage === 1}
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </Button>

                    {Array.from({ length: totalPages }).map((_, i) => (
                      <Button
                        key={i}
                        variant={currentPage === i + 1 ? "primary" : "outline"}
                        size="sm"
                        onClick={() => setCurrentPage(i + 1)}
                      >
                        {i + 1}
                      </Button>
                    ))}

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setCurrentPage((prev) => Math.min(prev + 1, totalPages))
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
        </>
      )}
    </div>
  );
}
