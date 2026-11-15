import type { Chart, Plugin } from 'chart.js';

const cleanups = new WeakMap<Chart, () => void>();
export const chartArrival: Plugin = {
    id: 'viola-chart-arrival',
    afterInit(chart) {
        const preference = matchMedia('(prefers-reduced-motion: reduce)');
        if (preference.matches || !('IntersectionObserver' in window)) return;
        let visible = false;
        const observer = new IntersectionObserver(entries => {
            for (const entry of entries) {
                if (!entry.isIntersecting) { visible = false; chart.stop(); continue; }
                if (visible) continue;
                visible = true;
                const type = 'type' in chart.config ? chart.config.type : '';
                chart.options.animation = { duration: 2200, easing: 'easeInOutCubic',
                    ...(type === 'doughnut' || type === 'pie' || type === 'polarArea' ? { animateRotate: true, animateScale: true } : {}),
                    delay: context => context.type === 'data' ? Math.min(context.dataIndex * 35 + context.datasetIndex * 65, 300) : 0,
                };
                // Resolve enabled animation options before resetting geometry (initial options disable animation).
                chart.update('reset');
                chart.update();
            }
        }, { threshold: 0 });
        observer.observe(chart.canvas);
        const finish = () => { observer.disconnect(); chart.stop(); chart.options.animation = false; chart.update('none'); };
        preference.addEventListener('change', finish);
        cleanups.set(chart, () => { observer.disconnect(); preference.removeEventListener('change', finish); });
    },
    afterDestroy(chart) { cleanups.get(chart)?.(); cleanups.delete(chart); },
};
