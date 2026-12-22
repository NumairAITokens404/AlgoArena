import { useEffect, useRef } from 'react';

// Lightweight animated graphite shards for browsers without a WebGPU adapter.
export default function GraphiteFallback({ dark = false }) {
    const canvasRef = useRef(null);
    useEffect(() => {
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        if (!context) return;
        const media = window.matchMedia('(prefers-reduced-motion: reduce)');
        let width = 1, height = 1, frame = 0, last = 0, time = 0, visible = true;
        const shards = Array.from({ length: 180 }, (_, i) => ({
            x: ((i * 0.618034) % 1), y: ((i * 0.414214) % 1),
            size: 12 + (i * 17 % 40), angle: i * 2.4, speed: .025 + (i % 5) * .007,
        }));
        function render() {
            context.clearRect(0, 0, width, height);
            context.fillStyle = dark ? '#101216' : '#fbf9f4';
            context.fillRect(0, 0, width, height);
            for (const [i, shard] of shards.entries()) {
                const drift = Math.sin(time * shard.speed + i) * 30;
                const ribbon = i % 3;
                const x = shard.x * width + drift;
                const ribbonY = (.18 + ribbon * .3 + Math.sin(shard.x * 5 + ribbon * 2 + time * .08) * .16) * height;
                const y = ribbonY + (shard.y - .5) * height * .24 + Math.sin(time * .2 + i) * 25;
                const angle = shard.angle + time * shard.speed;
                const size = shard.size * (width < 600 ? .6 : 1);
                context.save(); context.translate(x,y); context.rotate(angle);
                context.scale(.3 + Math.abs(Math.cos(angle * .7)) * .7, 1);
                const gradient = context.createLinearGradient(-size, -size, size, size);
                gradient.addColorStop(0, '#c5c8c9c0'); gradient.addColorStop(.45, '#575c66b0');
                gradient.addColorStop(.5, '#f2f3f4ef'); gradient.addColorStop(1, '#343b45c0');
                context.fillStyle = gradient; context.strokeStyle = dark ? '#e4e4e7b0' : '#4b525b90'; context.lineWidth = .6;
                context.beginPath(); context.moveTo(-size * .65, -size * .7); context.lineTo(size * .8, -size * .15);
                context.lineTo(size * .25, size); context.lineTo(-size * .4,size * .35); context.closePath();
                context.fill(); context.stroke();
                context.beginPath(); context.moveTo(-size * .65,-size * .7); context.lineTo(size * .25,size);
                context.strokeStyle = '#fefdfbc0'; context.stroke(); context.restore();
                if (i % 8 === 0) {
                    context.strokeStyle = dark ? '#e4e4e7a0' : '#626974a0'; context.lineWidth = 1;
                    context.beginPath(); context.moveTo(x - 4, y + 35); context.lineTo(x + 4, y + 35);
                    context.moveTo(x, y + 31); context.lineTo(x, y + 39); context.stroke();
                }
            }
        }
        function tick(now) {
            frame = requestAnimationFrame(tick);
            if (media.matches || document.hidden || !visible) { last = now; return; }
            if (now - last < 33) return;
            time += Math.min((now - last) / 1000, .05); last = now; render();
        }
        const resize = () => {
            width = canvas.clientWidth; height = canvas.clientHeight;
            const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
            canvas.width = Math.max(1, Math.round(width * ratio)); canvas.height = Math.max(1, Math.round(height * ratio));
            context.setTransform(ratio,0,0,ratio,0,0); render();
        };
        const observer = new ResizeObserver(resize); observer.observe(canvas);
        const visibility = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; }); visibility.observe(canvas);
        resize(); frame = requestAnimationFrame(tick);
        return () => { cancelAnimationFrame(frame); observer.disconnect(); visibility.disconnect(); };
    }, [dark]);
    return <canvas ref={canvasRef} className="graphite-fallback-canvas" />;
}
