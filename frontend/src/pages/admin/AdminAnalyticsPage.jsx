import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  MousePointerClick,
  Smartphone,
  Activity,
  ArrowLeft,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { adminApi } from "../../api/admin";
import { Card, Button, Spinner, Reveal } from "../../components/ui";

const DEVICE_COLORS = ["#000000", "#1A2FFB", "#686E7E", "#C5C9D6"];

export const AdminAnalyticsPage = () => {
  const [data, setData] = useState({ stats: null, chartData: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const loadAnalytics = async () => {
      try {
        const response = await adminApi.getAnalyticsDashboard();
        setData(response.data);
      } catch (err) {
        setError(err.message || "Failed to load analytics");
      } finally {
        setLoading(false);
      }
    };
    loadAnalytics();
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <Card className="p-8 flex flex-col items-center text-center">
        <Activity className="w-8 h-8 text-[#C62828] mb-3" />
        <p className="font-medium text-black">{error}</p>
        <Button
          onClick={() => window.location.reload()}
          variant="primary"
          className="mt-4"
        >
          Try Again
        </Button>
      </Card>
    );
  }

  const { stats, chartData } = data;

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <Link
          to="/admin"
          className="mt-1 p-2.5 bg-white rounded-full lusion-shadow text-black hover:bg-black hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#686E7E]">
            Telemetry
          </p>
          <h1 className="text-3xl font-normal tracking-[-0.03em] text-black mt-0.5">
            Platform Analytics
          </h1>
          <p className="text-sm text-[#686E7E] mt-1">
            Web visits, USSD dials, and conversion activity over the last 30 days.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <Reveal delay={0}>
          <MetricCard
            title="Page Views (30d)"
            value={(stats?.totalPageViews || 0).toLocaleString()}
            icon={<MousePointerClick className="w-4 h-4 text-[#686E7E]" />}
          />
        </Reveal>
        <Reveal delay={50}>
          <MetricCard
            title="Unique Visitors (30d)"
            value={(stats?.uniqueVisitors || 0).toLocaleString()}
            icon={<Users className="w-4 h-4 text-[#686E7E]" />}
          />
        </Reveal>
        <Reveal delay={100}>
          <MetricCard
            title="USSD Dials (30d)"
            value={(stats?.ussdDials || 0).toLocaleString()}
            icon={<Smartphone className="w-4 h-4 text-[#686E7E]" />}
          />
        </Reveal>
        <Reveal delay={150}>
          <Card className="p-6 bg-black text-white">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#A0A5B5]">
                Conversion Rate
              </p>
              <Activity className="w-4 h-4 text-[#4ADE80]" />
            </div>
            <h3 className="text-2xl font-mono font-medium text-white">
              {stats?.conversionRate || "0.00"}%
            </h3>
          </Card>
        </Reveal>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Reveal className="col-span-1 lg:col-span-2">
          <Card className="p-6">
            <div className="mb-5">
              <h3 className="text-xs font-mono uppercase tracking-[0.12em] text-[#686E7E]">
                Traffic Trends (Last 7 Days)
              </h3>
              <p className="text-xs text-[#686E7E] mt-1">
                Compare web visits against offline USSD dial activity.
              </p>
            </div>
            <div className="h-[360px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={chartData}
                  margin={{ top: 5, right: 20, left: 0, bottom: 5 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#E4E6EF"
                  />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#686E7E", fontSize: 11 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#686E7E", fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E4E6EF",
                      boxShadow: "0 10px 30px rgba(0,0,0,0.06)",
                    }}
                  />
                  <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: "11px" }} />
                  <Line
                    type="monotone"
                    name="Web Views"
                    dataKey="views"
                    stroke="#000000"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                    activeDot={{ r: 6 }}
                  />
                  <Line
                    type="monotone"
                    name="Unique Web Users"
                    dataKey="unique"
                    stroke="#1A2FFB"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    name="USSD Dials"
                    dataKey="ussd"
                    stroke="#686E7E"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Reveal>

        <Reveal delay={80}>
          <Card className="p-6 flex flex-col">
            <div className="mb-4">
              <h3 className="text-xs font-mono uppercase tracking-[0.12em] text-[#686E7E]">
                Device Breakdown
              </h3>
              <p className="text-xs text-[#686E7E] mt-1">
                Traffic split by device type.
              </p>
            </div>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats?.deviceBreakdown || []}
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={95}
                    paddingAngle={4}
                    dataKey="value"
                    stroke="none"
                  >
                    {(stats?.deviceBreakdown || []).map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={DEVICE_COLORS[index % DEVICE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [`${value} Uses`, "Impressions"]}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E4E6EF",
                      boxShadow: "0 10px 30px rgba(0,0,0,0.06)",
                    }}
                  />
                  <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: "11px" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Reveal>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Reveal>
          <Card className="overflow-hidden">
            <div className="px-6 py-5 border-b border-[#E4E6EF]">
              <h3 className="text-xs font-mono uppercase tracking-[0.12em] text-[#686E7E]">
                Top Performing Agents
              </h3>
              <p className="text-xs text-[#686E7E] mt-1">
                Highest storefront visits across 30 days.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="lusion-table w-full text-left text-sm">
                <thead>
                  <tr>
                    <th>Agent</th>
                    <th>Code</th>
                    <th className="text-right">Visits</th>
                  </tr>
                </thead>
                <tbody>
                  {(stats?.topAgents || []).map((agent, i) => (
                    <tr key={i}>
                      <td className="font-medium text-black break-words">
                        {agent.name}
                      </td>
                      <td className="font-mono text-xs text-[#686E7E] break-all">
                        {agent.code}
                      </td>
                      <td className="text-right font-mono font-medium text-black">
                        {agent.views.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                  {(!stats?.topAgents || stats.topAgents.length === 0) && (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-[#686E7E]">
                        No agent traffic recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </Reveal>

        <Reveal delay={80}>
          <Card className="overflow-hidden">
            <div className="px-6 py-5 border-b border-[#E4E6EF]">
              <h3 className="text-xs font-mono uppercase tracking-[0.12em] text-[#686E7E]">
                Popular Paths
              </h3>
              <p className="text-xs text-[#686E7E] mt-1">
                Most visited URLs and entry points.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="lusion-table w-full text-left text-sm">
                <thead>
                  <tr>
                    <th>URL Path</th>
                    <th className="text-right">Visits</th>
                  </tr>
                </thead>
                <tbody>
                  {(stats?.topPaths || []).map((path, i) => (
                    <tr key={i}>
                      <td className="font-mono text-xs text-black break-all">
                        {path.path}
                      </td>
                      <td className="text-right font-mono font-medium text-black">
                        {path.views.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                  {(!stats?.topPaths || stats.topPaths.length === 0) && (
                    <tr>
                      <td colSpan={2} className="py-8 text-center text-[#686E7E]">
                        No path data recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </Reveal>
      </div>
    </div>
  );
};

const MetricCard = ({ title, value, icon }) => (
  <Card className="p-6">
    <div className="flex items-center justify-between mb-3">
      <p className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#686E7E]">
        {title}
      </p>
      {icon}
    </div>
    <h3 className="text-2xl font-mono font-medium text-black">{value}</h3>
  </Card>
);
