import {
  Chart, CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Tooltip, Legend, Filler, Title,
} from 'chart.js';

Chart.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Tooltip, Legend, Filler, Title);
Chart.defaults.font.family = '"Instrument Sans Variable", "Segoe UI", system-ui, sans-serif';
Chart.defaults.font.size = 12;
Chart.defaults.color = '#6a675f';
Chart.defaults.borderColor = 'rgba(11, 11, 12, 0.07)';
Chart.defaults.maintainAspectRatio = false;
Chart.defaults.plugins.legend.labels.boxWidth = 8;
Chart.defaults.plugins.legend.labels.boxHeight = 8;
Chart.defaults.plugins.tooltip.backgroundColor = '#0b0b0c';
Chart.defaults.plugins.tooltip.titleColor = '#faf6ec';
Chart.defaults.plugins.tooltip.bodyColor = '#faf6ec';
Chart.defaults.plugins.tooltip.padding = 10;
Chart.defaults.plugins.tooltip.cornerRadius = 8;
Chart.defaults.elements.bar.borderRadius = 3;
Chart.defaults.elements.line.borderWidth = 2;

/** Series colours: ink leads, mustard marks the series that matters, then neutral steps. */
export const PALETTE = ['#0b0b0c', '#f2b92b', '#6a675f', '#b0ada3', '#3d3c38', '#d9d6cd', '#c38e10', '#85827a'];
