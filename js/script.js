/**
 * Night Sky Portfolio - Logic
 * High Performance Edition
 */

document.addEventListener('DOMContentLoaded', () => {
    // -------------------------
    // CANVAS SPACE ENVIRONMENT
    // -------------------------
    const canvas = document.getElementById('cosmic-canvas');
    if (!canvas) return;
    
    // Use alpha: false to let the canvas have an opaque background, improving performance.
    const ctx = canvas.getContext('2d', { alpha: false });
    
    let width, height;
    let stars = [];
    let shootingStars = [];
    let nebulas = [];
    
    // Parallax & Interaction variables
    let mouseX = 0;
    let mouseY = 0;
    let targetMouseX = 0;
    let targetMouseY = 0;
    let scrollY = 0;
    
    function resize() {
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = width;
        canvas.height = height;
        initSpace();
        createGlowTextures();
    }
    
    let resizeTimer;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(resize, 200);
    });

    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width;
    canvas.height = height;

    // Fast mouse tracking without forced reflows
    window.addEventListener('mousemove', (e) => {
        targetMouseX = (e.clientX - width / 2) * 0.1;
        targetMouseY = (e.clientY - height / 2) * 0.1;
    }, {passive: true});

    window.addEventListener('scroll', () => {
        scrollY = window.scrollY;
    }, {passive: true});

    window.addEventListener('click', (e) => {
        createShootingStar(e.clientX, e.clientY);
    });

    // CACHED TEXTURES FOR PERFORMANCE
    // Drawing gradients/shadows in the main loop destroys performance. We pre-render them.
    const textures = {
        starGlow: null,
        nebulas: []
    };

    function createGlowTextures() {
        // Pre-render a glowing star to an off-screen canvas
        const starCanvas = document.createElement('canvas');
        starCanvas.width = 20;
        starCanvas.height = 20;
        const sCtx = starCanvas.getContext('2d');
        const sGrad = sCtx.createRadialGradient(10, 10, 0, 10, 10, 10);
        sGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
        sGrad.addColorStop(0.3, 'rgba(230, 240, 255, 0.8)');
        sGrad.addColorStop(1, 'rgba(230, 240, 255, 0)');
        sCtx.fillStyle = sGrad;
        sCtx.beginPath();
        sCtx.arc(10, 10, 10, 0, Math.PI * 2);
        sCtx.fill();
        textures.starGlow = starCanvas;

        // Pre-render a few nebula textures
        textures.nebulas = [];
        const hues = [260, 280, 220]; // Purples, blues
        hues.forEach((hue) => {
            const nebCanvas = document.createElement('canvas');
            const nSize = window.innerWidth < 768 ? 400 : 800; // max nebula size
            const halfSize = nSize / 2;
            nebCanvas.width = nSize;
            nebCanvas.height = nSize;
            const nCtx = nebCanvas.getContext('2d');
            const nGrad = nCtx.createRadialGradient(halfSize, halfSize, 0, halfSize, halfSize, halfSize);
            nGrad.addColorStop(0, `hsla(${hue}, 60%, 50%, 0.05)`);
            nGrad.addColorStop(1, `hsla(${hue}, 60%, 10%, 0)`);
            nCtx.fillStyle = nGrad;
            nCtx.beginPath();
            nCtx.arc(halfSize, halfSize, halfSize, 0, Math.PI * 2);
            nCtx.fill();
            textures.nebulas.push(nebCanvas);
        });
    }

    class Star {
        constructor() {
            this.x = Math.random() * width;
            this.y = Math.random() * height * 3; 
            this.z = Math.random() * 2 + 0.5;    
            this.baseRadius = Math.random() * 1.5;
            this.alpha = Math.random();
            this.twinkleSpeed = Math.random() * 0.03 + 0.005;
            // Only large stars get the pre-rendered glow
            this.isGlowing = this.baseRadius > 1.2;
        }

        draw() {
            let drawX = this.x + (mouseX / this.z);
            let drawY = this.y + (mouseY / this.z) - (scrollY / this.z * 0.5);

            const wrapHeight = height * 3;
            drawY = ((drawY % wrapHeight) + wrapHeight) % wrapHeight;

            // Frustum cull
            if (drawY > height + 10 || drawY < -10 || drawX > width + 10 || drawX < -10) return;

            this.alpha += this.twinkleSpeed;
            if (this.alpha > 1 || this.alpha < 0) {
                this.twinkleSpeed *= -1;
            }

            const currentAlpha = Math.abs(Math.sin(this.alpha * Math.PI));
            ctx.globalAlpha = currentAlpha;
            
            if (this.isGlowing && textures.starGlow) {
                // Use pre-rendered texture
                const size = this.baseRadius * 4;
                ctx.drawImage(textures.starGlow, drawX - size/2, drawY - size/2, size, size);
            } else {
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(drawX, drawY, this.baseRadius, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }

    // Removing shadowBlur/gradients in shooting stars for performance
    class ShootingStar {
        constructor(startX, startY) {
            this.x = startX || Math.random() * width;
            this.y = startY || (Math.random() * height * 0.5); 
            this.length = Math.random() * 80 + 40;
            this.speed = Math.random() * 10 + 20; // faster
            this.angle = Math.PI / 4 + (Math.random() * 0.2 - 0.1); 
            this.life = 1.0;
            this.decay = Math.random() * 0.02 + 0.01;
            this.cosA = Math.cos(this.angle);
            this.sinA = Math.sin(this.angle);
        }

        update() {
            this.x += this.cosA * this.speed;
            this.y += this.sinA * this.speed;
            this.life -= this.decay;
        }

        draw() {
            if (this.life <= 0) return;

            const endX = this.x - this.cosA * this.length;
            const endY = this.y - this.sinA * this.length;

            ctx.globalAlpha = this.life;
            ctx.beginPath();
            
            // Simple line is much faster than creating gradients every frame
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.moveTo(this.x, this.y);
            ctx.lineTo(endX, endY);
            ctx.stroke();
        }
    }

    class Nebula {
        constructor() {
            this.x = Math.random() * width;
            this.y = Math.random() * height * 2;
            this.radius = (Math.random() * 150 + 150) * (window.innerWidth < 768 ? 0.7 : 1);
            this.texIndex = Math.floor(Math.random() * 3); // 3 hues prepared
            this.vx = (Math.random() - 0.5) * 0.1;
            this.vy = (Math.random() - 0.5) * 0.05;
        }

        draw() {
            let drawX = this.x + (mouseX * 0.05);
            let drawY = this.y + (mouseY * 0.05) - (scrollY * 0.1);

            const wrapHeight = height * 2;
            drawY = ((drawY % wrapHeight) + wrapHeight) % wrapHeight;

            this.x += this.vx;
            this.y += this.vy;

            // Draw pre-rendered fast nebula
            const tex = textures.nebulas[this.texIndex];
            if (tex) {
                const size = this.radius * 2;
                ctx.globalAlpha = 1; 
                ctx.drawImage(tex, drawX - this.radius, drawY - this.radius, size, size);
            }
        }
    }

    function initSpace() {
        stars = [];
        // Reduce star count slightly for guaranteed 60fps on slower devices
        const numStars = window.innerWidth < 768 ? 400 : 800;
        for (let i = 0; i < numStars; i++) {
            stars.push(new Star());
        }

        nebulas = [];
        const numNebulas = window.innerWidth < 768 ? 3 : 5;
        for (let i = 0; i < numNebulas; i++) {
            nebulas.push(new Nebula());
        }
    }

    function createShootingStar(x, y) {
        shootingStars.push(new ShootingStar(x, y));
    }

    setInterval(() => {
        if (Math.random() > 0.5) createShootingStar();
    }, 2500);

    function animate() {
        mouseX += (targetMouseX - mouseX) * 0.1; 
        mouseY += (targetMouseY - mouseY) * 0.1;

        ctx.globalAlpha = 1;
        ctx.fillStyle = '#03040a';
        ctx.fillRect(0, 0, width, height);

        // Optimisation: use standard source-over instead of screen/lighter.
        // Screen/Lighter causes GPU pipelines to run significantly slower with many overlapping elements.
        ctx.globalCompositeOperation = 'source-over';
        
        nebulas.forEach(n => n.draw());
        stars.forEach(star => star.draw());

        for (let i = shootingStars.length - 1; i >= 0; i--) {
            let ss = shootingStars[i];
            ss.update();
            ss.draw();
            if (ss.life <= 0) {
                shootingStars.splice(i, 1);
            }
        }

        requestAnimationFrame(animate);
    }

    createGlowTextures();
    initSpace();
    animate();

    // -------------------------
    // DOM INTERACTIONS
    // -------------------------
    
    const observerOptions = {
        root: null,
        rootMargin: '0px',
        threshold: 0.1
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
            }
        });
    }, observerOptions);

    const fadeElements = document.querySelectorAll('.fade-in, .fade-in-up');
    fadeElements.forEach(el => observer.observe(el));

    // Fast image Lazy Load
    const lazyImages = document.querySelectorAll('img.lazy');
    const imgObserver = new IntersectionObserver((entries, obs) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const img = entry.target;
                img.src = img.getAttribute('data-src');
                img.onload = () => img.classList.remove('lazy');
                obs.unobserve(img);
            }
        });
    }, { threshold: 0.01, rootMargin: '200px' });
    lazyImages.forEach(img => imgObserver.observe(img));

    // Navbar scroll effect
    const nav = document.querySelector('.top-nav');
    const updateNav = () => {
        if (window.scrollY > 50) {
            nav.classList.add('scrolled');
        } else {
            nav.classList.remove('scrolled');
        }
    };
    if (nav) {
        window.addEventListener('scroll', updateNav, {passive: true});
        updateNav(); // initialize current scroll state on load
    }

    // Mobile Hamburger Menu Toggle
    const hamburger = document.querySelector('.hamburger-menu');
    const navLinks = document.querySelector('.nav-links');
    const navItems = document.querySelectorAll('.nav-links a');

    if (hamburger && navLinks) {
        hamburger.addEventListener('click', () => {
            hamburger.classList.toggle('active');
            navLinks.classList.toggle('active');
            
            // Prevent body scroll when menu is active
            if (navLinks.classList.contains('active')) {
                document.body.style.overflow = 'hidden';
            } else {
                document.body.style.overflow = '';
            }
        });

        navItems.forEach(item => {
            item.addEventListener('click', () => {
                hamburger.classList.remove('active');
                navLinks.classList.remove('active');
                document.body.style.overflow = '';
            });
        });
    }
});
