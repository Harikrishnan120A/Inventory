import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

function DashboardChart({ data }) {
  return (
    <div
      className="chart-container"
      role="img"
      aria-label="Bar chart of the top five products by current stock"
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 16, right: 12, left: -12, bottom: 12 }}>
          <CartesianGrid stroke="#e9eef5" strokeDasharray="4 4" vertical={false} />
          <XAxis
            angle={-20}
            axisLine={false}
            dataKey="name"
            height={66}
            interval={0}
            textAnchor="end"
            tick={{ fill: "#64748b", fontSize: 11 }}
            tickLine={false}
            tickMargin={12}
          />
          <YAxis
            allowDecimals={false}
            axisLine={false}
            tick={{ fill: "#64748b", fontSize: 12 }}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "#eff6ff" }}
            formatter={(value) => [`${value} units`, "Current stock"]}
          />
          <Bar dataKey="stock" fill="#3978e8" maxBarSize={52} radius={[7, 7, 0, 0]}>
            <LabelList dataKey="stock" fill="#334155" position="top" />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default DashboardChart;
