// What a test sees of a chart: happy-dom lays nothing out, so recharts would draw nothing there. The stand-in writes the
// data and the series it was given, which is what the component decides.
export function BarChart({
  data,
  series,
  barProps,
}: {
  data: Record<string, unknown>[];
  series: { name: string; label: string }[];
  barProps: { minPointSize: (value: unknown) => number };
}) {
  // The least height each bar of the first series is given, in the order of the data.
  const least = data.map((row) => barProps.minPointSize(row[series[0].name]));
  return (
    <div data-testid="bar-chart" data-series={series.map((one) => one.label).join()} data-least={least.join()}>
      {JSON.stringify(data)}
    </div>
  );
}
