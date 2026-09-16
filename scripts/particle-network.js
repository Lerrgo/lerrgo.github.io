const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function initParticleNetwork() {
    if (prefersReducedMotion) return;

    const canvas = document.createElement('canvas');
    canvas.className = 'particle-network';
    document.body.prepend(canvas);
    const ctx = canvas.getContext('2d');

    const CONNECT_DISTANCE = 140;
    const SPEED = 0.28;

    let width, height, particles, dotColor, lineColor, animationId, visible = true;

    function readColors() {
        const style = getComputedStyle(document.documentElement);
        const rgb = style.getPropertyValue('--particle-rgb').trim() || '130, 150, 175';
        dotColor = `rgba(${rgb}, 0.55)`;
        lineColor = rgb;
    }

    function countForArea(area) {
        return Math.max(24, Math.min(90, Math.floor(area / 18000)));
    }

    function createParticles() {
        const count = countForArea(width * height);
        particles = Array.from({ length: count }, () => ({
            x: Math.random() * width,
            y: Math.random() * height,
            vx: (Math.random() - 0.5) * SPEED,
            vy: (Math.random() - 0.5) * SPEED
        }));
    }

    function resize() {
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = width;
        canvas.height = height;
        createParticles();
    }

    function step() {
        ctx.clearRect(0, 0, width, height);

        particles.forEach(p => {
            p.x += p.vx;
            p.y += p.vy;
            if (p.x <= 0 || p.x >= width) p.vx *= -1;
            if (p.y <= 0 || p.y >= height) p.vy *= -1;
            p.x = Math.min(Math.max(p.x, 0), width);
            p.y = Math.min(Math.max(p.y, 0), height);
        });

        for (let i = 0; i < particles.length; i++) {
            for (let j = i + 1; j < particles.length; j++) {
                const dx = particles[i].x - particles[j].x;
                const dy = particles[i].y - particles[j].y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist >= CONNECT_DISTANCE) continue;
                ctx.strokeStyle = `rgba(${lineColor}, ${0.35 * (1 - dist / CONNECT_DISTANCE)})`;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(particles[i].x, particles[i].y);
                ctx.lineTo(particles[j].x, particles[j].y);
                ctx.stroke();
            }
        }

        ctx.fillStyle = dotColor;
        particles.forEach(p => {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 1.6, 0, Math.PI * 2);
            ctx.fill();
        });

        if (visible) animationId = requestAnimationFrame(step);
    }

    readColors();
    resize();
    step();

    window.addEventListener('resize', resize);

    document.addEventListener('visibilitychange', () => {
        visible = document.visibilityState === 'visible';
        if (visible) {
            cancelAnimationFrame(animationId);
            step();
        } else {
            cancelAnimationFrame(animationId);
        }
    });

    document.querySelectorAll('.theme_switch input, .theme_switch_movil input').forEach(input => {
        input.addEventListener('change', () => setTimeout(readColors, 50));
    });
}

document.addEventListener('DOMContentLoaded', initParticleNetwork);
