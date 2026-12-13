import {
  Chart, CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Tooltip, Legend, Filler, Title,
} from 'chart.js';

Chart.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Tooltip, Legend, Filler, Title);
Chart.defaults.font.family = '"Instrument Sans Variable", "Segoe UI", system-ui, sans-serif';
Chart.defaults.font.size = 12;
Chart.defaults.color = '#66666b';
Chart.defaults.borderColor = 'rgba(11, 11, 12, 0.07)';
Chart.defaults.maintainAspectRatio = false;
Chart.defaults.plugins.legend.labels.boxWidth = 8;
Chart.defaults.plugins.legend.labels.boxHeight = 8;
Chart.defaults.plugins.tooltip.backgroundColor = '#1c1c1e';
Chart.defaults.plugins.tooltip.titleColor = '#ffffff';
Chart.defaults.plugins.tooltip.bodyColor = '#ffffff';
Chart.defaults.plugins.tooltip.padding = 10;
Chart.defaults.plugins.tooltip.cornerRadius = 8;
Chart.defaults.elements.bar.borderRadius = 3;
Chart.defaults.elements.line.borderWidth = 2;

/** Series colours: ink leads, then clearly separated grey steps. */
export const PALETTE = ['#1c1c1e', '#96969c', '#5a5a5f', '#c4c4c9', '#3f3f43', '#dcdce0', '#77777d', '#ababb0'];
