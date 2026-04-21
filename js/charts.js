// Chart.js initialized sparklines for physiological/vision signals
const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { enabled: false } },
    scales: {
        x: { display: false },
        y: { display: false }
    },
    animation: { duration: 0 },
    elements: {
        point: { radius: 0 },
        line: { tension: 0.4, borderWidth: 2 }
    }
};

const createSparkline = (ctxId, color, maxDataPoints = 50) => {
    const ctx = document.getElementById(ctxId).getContext('2d');
    
    // Gradient fill
    const gradient = ctx.createLinearGradient(0, 0, 0, 40);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');

    const initialData = Array(maxDataPoints).fill(0);
    
    return new Chart(ctx, {
        type: 'line',
        data: {
            labels: initialData.map((_, i) => i.toString()),
            datasets: [{
                data: [...initialData],
                borderColor: color,
                backgroundColor: gradient,
                fill: true
            }]
        },
        options: chartOptions
    });
};

const charts = {
    ear: null,
    hrv: null,
    eda: null
};

document.addEventListener('DOMContentLoaded', () => {
    charts.ear = createSparkline('ear-sparkline', '#00F0FF'); // Cyan
    charts.hrv = createSparkline('hrv-sparkline', '#B026FF'); // Purple
    charts.eda = createSparkline('eda-sparkline', '#FFCC00'); // Yellow
});

// Expose a function to add data point to a specific chart
window.updateChartData = (chartName, newValue) => {
    const chart = charts[chartName];
    if (!chart) return;
    
    const dataArr = chart.data.datasets[0].data;
    dataArr.push(newValue);
    dataArr.shift(); // Remove oldest
    
    chart.update();
};
