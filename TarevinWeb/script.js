const menuToggle = document.getElementById('menu-toggle');
const navbar = document.querySelector('.navbar');
const themeToggle = document.getElementById('theme-toggle');

const THEME_STORAGE_KEY = 'tarevin_theme';

function applyTheme(theme) {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    if (themeToggle) {
        themeToggle.setAttribute('aria-pressed', String(isDark));
    }
}

const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
if (savedTheme === 'dark' || savedTheme === 'light') {
    applyTheme(savedTheme);
}

if (themeToggle) {
    themeToggle.addEventListener('click', () => {
        const isDark = !document.documentElement.classList.contains('dark');
        const nextTheme = isDark ? 'dark' : 'light';
        localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
        applyTheme(nextTheme);
    });
}

if (menuToggle && navbar) {
    menuToggle.addEventListener('click', () => {
        const isOpen = navbar.classList.toggle('nav-open');
        menuToggle.setAttribute('aria-expanded', String(isOpen));
    });
}

const navLinks = document.querySelectorAll('.site-nav__link');
navLinks.forEach((link) => {
    link.addEventListener('click', () => {
        if (navbar && menuToggle) {
            navbar.classList.remove('nav-open');
            menuToggle.setAttribute('aria-expanded', 'false');
        }
    });
});

const pointer = { x: null, y: null };
const ripples = [];

window.addEventListener('pointermove', (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
});

window.addEventListener('pointerleave', () => {
    pointer.x = null;
    pointer.y = null;
});

window.addEventListener('pointerdown', (e) => {
    ripples.push({
        x: e.clientX,
        y: e.clientY,
        radius: 0,
        maxRadius: 240,
        strength: 2.8
    });
});

function createScopedHexNet(container, options = {}) {
    if (!container) return;

    const { fadeRight = false, fadeBottom = false, alphaScale = 1 } = options;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const computedPos = getComputedStyle(container).position;
    if (computedPos === 'static') {
        container.style.position = 'relative';
    }
    if (container !== navbar && getComputedStyle(container).overflow === 'visible') {
        container.style.overflow = 'hidden';
    }

    Array.from(container.children).forEach((child) => {
        if (!child.classList.contains('hex-net-canvas')) {
            if (getComputedStyle(child).position === 'static') {
                child.style.position = 'relative';
            }
            if (!child.style.zIndex) {
                child.style.zIndex = '2';
            }
        }
    });

    const canvas = document.createElement('canvas');
    canvas.className = 'hex-net-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.position = 'absolute';
    canvas.style.inset = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '1';
    container.prepend(canvas);

    const ctx = canvas.getContext('2d');
    const hexRadius = 15;
    const influenceRadius = 105;
    let vertices = [];
    let hexagons = [];

    function buildHexGrid() {
        const rect = container.getBoundingClientRect();
        canvas.width = Math.max(1, Math.floor(rect.width));
        canvas.height = Math.max(1, Math.floor(rect.height));

        vertices = [];
        hexagons = [];

        const horizSpacing = Math.sqrt(3) * hexRadius;
        const vertSpacing = 1.5 * hexRadius;
        const cols = Math.ceil(canvas.width / horizSpacing) + 2;
        const rows = Math.ceil(canvas.height / vertSpacing) + 2;

        const vertexMap = new Map();

        function getOrCreateVertex(vx, vy) {
            const key = `${Math.round(vx * 10)}_${Math.round(vy * 10)}`;
            if (vertexMap.has(key)) {
                return vertexMap.get(key);
            }
            const v = {
                baseX: vx,
                baseY: vy,
                x: vx,
                y: vy,
                vx: 0,
                vy: 0,
                glow: 0
            };
            vertexMap.set(key, v);
            vertices.push(v);
            return v;
        }

        for (let r = -1; r < rows; r++) {
            for (let c = -1; c < cols; c++) {
                const cx = c * horizSpacing + (Math.abs(r) % 2 === 1 ? horizSpacing * 0.5 : 0);
                const cy = r * vertSpacing;

                const corners = [];
                for (let k = 0; k < 6; k++) {
                    const angle = (Math.PI / 180) * (60 * k - 30);
                    const px = cx + hexRadius * Math.cos(angle);
                    const py = cy + hexRadius * Math.sin(angle);
                    corners.push(getOrCreateVertex(px, py));
                }
                hexagons.push(corners);
            }
        }
    }

    buildHexGrid();
    window.addEventListener('resize', buildHexGrid);

    function zoneMultiplier(x, y) {
        let m = alphaScale;
        if (fadeRight && canvas.width > 0) {
            const startFadeX = canvas.width * 0.72;
            const endFadeX = canvas.width * 0.94;
            if (x > startFadeX) {
                const t = Math.max(0, Math.min(1, 1 - (x - startFadeX) / Math.max(1, endFadeX - startFadeX)));
                m *= t;
            }
        }
        if (fadeBottom && canvas.height > 0) {
            const startFadeY = canvas.height * 0.42;
            const endFadeY = canvas.height * 0.72;
            if (y > startFadeY) {
                const t = Math.max(0, Math.min(1, 1 - (y - startFadeY) / Math.max(1, endFadeY - startFadeY)));
                m *= t;
            }
        }
        return m;
    }

    function render() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const rect = container.getBoundingClientRect();
        const isVisible = rect.bottom > 0 && rect.top < window.innerHeight;

        if (isVisible) {
            const localPointerX = pointer.x !== null ? pointer.x - rect.left : null;
            const localPointerY = pointer.y !== null ? pointer.y - rect.top : null;

            const localRipples = [];
            for (let r = 0; r < ripples.length; r++) {
                const rp = ripples[r];
                const lx = rp.x - rect.left;
                const ly = rp.y - rect.top;
                if (lx > -rp.maxRadius && lx < canvas.width + rp.maxRadius &&
                    ly > -rp.maxRadius && ly < canvas.height + rp.maxRadius) {
                    localRipples.push({ x: lx, y: ly, radius: rp.radius, strength: rp.strength, maxRadius: rp.maxRadius });
                }
            }

            for (let i = 0; i < vertices.length; i++) {
                const v = vertices[i];
                let targetGlow = 0;

                if (!prefersReducedMotion && localPointerX !== null && localPointerY !== null) {
                    const dx = v.x - localPointerX;
                    const dy = v.y - localPointerY;
                    const dist = Math.hypot(dx, dy);
                    if (dist > 0 && dist < influenceRadius) {
                        const factor = (influenceRadius - dist) / influenceRadius;
                        const push = factor * 0.65;
                        v.vx += (dx / dist) * push;
                        v.vy += (dy / dist) * push;
                        targetGlow = Math.max(targetGlow, factor);
                    }
                }

                if (!prefersReducedMotion && localRipples.length > 0) {
                    for (let r = 0; r < localRipples.length; r++) {
                        const rp = localRipples[r];
                        const dx = v.x - rp.x;
                        const dy = v.y - rp.y;
                        const dist = Math.hypot(dx, dy);
                        const band = Math.abs(dist - rp.radius);
                        if (dist > 0 && band < 28) {
                            const fade = 1 - rp.radius / rp.maxRadius;
                            const wave = ((28 - band) / 28) * rp.strength * fade;
                            v.vx += (dx / dist) * wave;
                            v.vy += (dy / dist) * wave;
                            targetGlow = Math.max(targetGlow, ((28 - band) / 28) * fade * 1.2);
                        }
                    }
                }

                v.glow += (targetGlow - v.glow) * 0.14;
                v.vx += (v.baseX - v.x) * 0.065;
                v.vy += (v.baseY - v.y) * 0.065;
                v.vx *= 0.84;
                v.vy *= 0.84;
                v.x += v.vx;
                v.y += v.vy;
            }

            const isDark = document.documentElement.classList.contains('dark');
            const baseLineAlpha = isDark ? 0.075 : 0.09;
            const baseNodeAlpha = isDark ? 0.14 : 0.17;

            ctx.lineWidth = 0.9;
            for (let h = 0; h < hexagons.length; h++) {
                const pts = hexagons[h];
                const midX = (pts[0].x + pts[3].x) * 0.5;
                const midY = (pts[0].y + pts[3].y) * 0.5;
                const mult = zoneMultiplier(midX, midY);
                if (mult <= 0.01) continue;

                const hexGlow = (pts[0].glow + pts[2].glow + pts[4].glow) / 3;
                const lineAlpha = Math.min(0.45, (baseLineAlpha + hexGlow * 0.24) * mult);

                if (hexGlow > 0.08) {
                    ctx.fillStyle = `rgba(127, 203, 196, ${(hexGlow * 0.11 * mult).toFixed(4)})`;
                    ctx.beginPath();
                    ctx.moveTo(pts[0].x, pts[0].y);
                    for (let k = 1; k < 6; k++) ctx.lineTo(pts[k].x, pts[k].y);
                    ctx.closePath();
                    ctx.fill();
                }

                ctx.strokeStyle = hexGlow > 0.1
                    ? `rgba(143, 224, 217, ${lineAlpha.toFixed(4)})`
                    : `rgba(255, 255, 255, ${lineAlpha.toFixed(4)})`;

                ctx.beginPath();
                ctx.moveTo(pts[0].x, pts[0].y);
                for (let k = 1; k < 6; k++) {
                    ctx.lineTo(pts[k].x, pts[k].y);
                }
                ctx.closePath();
                ctx.stroke();
            }

            for (let i = 0; i < vertices.length; i++) {
                const v = vertices[i];
                const mult = zoneMultiplier(v.x, v.y);
                if (mult <= 0.01) continue;

                const nodeAlpha = Math.min(0.75, (baseNodeAlpha + v.glow * 0.45) * mult);
                const nodeRadius = 1.1 + v.glow * 1.35;

                ctx.fillStyle = v.glow > 0.12
                    ? `rgba(143, 224, 217, ${nodeAlpha.toFixed(4)})`
                    : `rgba(255, 255, 255, ${nodeAlpha.toFixed(4)})`;
                ctx.beginPath();
                ctx.arc(v.x, v.y, nodeRadius, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        if (!prefersReducedMotion) {
            requestAnimationFrame(render);
        }
    }

    render();
}

function updateRipples() {
    for (let i = ripples.length - 1; i >= 0; i--) {
        ripples[i].radius += 7.5;
        if (ripples[i].radius >= ripples[i].maxRadius) {
            ripples.splice(i, 1);
        }
    }
    requestAnimationFrame(updateRipples);
}
requestAnimationFrame(updateRipples);

createScopedHexNet(navbar, { fadeRight: true, alphaScale: 1 });
document.querySelectorAll('.hero, .page-hero, .section--dark, .cta').forEach((el) => {
    createScopedHexNet(el, { alphaScale: 0.95 });
});
createScopedHexNet(document.querySelector('.footer'), { fadeBottom: true, alphaScale: 1 });

const form = document.querySelector('.contact-form');

if (form) {
    form.addEventListener('submit', async (event) => {
        event.preventDefault();

        const nameInput = document.getElementById('name');
        const emailInput = document.getElementById('email');
        const phoneInput = document.getElementById('phone');
        const messageInput = document.getElementById('message');

        const nameError = document.getElementById('name-error');
        const emailError = document.getElementById('email-error');
        const phoneError = document.getElementById('phone-error');
        const messageError = document.getElementById('message-error');
        const statusEl = document.getElementById('form-status');
        const submitBtn = document.getElementById('contact-submit-btn');

        let valid = true;

        if (nameInput.value.trim() === '') {
            showError(nameInput, nameError, 'Please enter your full name.');
            valid = false;
        } else {
            clearError(nameInput, nameError);
        }

        if (emailInput.value.trim() === '') {
            showError(emailInput, emailError, 'Please enter your email address.');
            valid = false;
        } else if (!isValidEmail(emailInput.value.trim())) {
            showError(emailInput, emailError, 'Please enter a valid email address.');
            valid = false;
        } else {
            clearError(emailInput, emailError);
        }

        if (phoneInput.value.trim() === '') {
            clearError(phoneInput, phoneError);
        } else if (!isValidPhone(phoneInput.value.trim())) {
            showError(phoneInput, phoneError, 'Please enter a valid contact number.');
            valid = false;
        } else {
            clearError(phoneInput, phoneError);
        }

        if (messageInput.value.trim() === '') {
            showError(messageInput, messageError, 'Please enter a message.');
            valid = false;
        } else {
            clearError(messageInput, messageError);
        }

        if (!valid) {
            if (statusEl) {
                statusEl.style.color = '#C0392B';
                statusEl.textContent = 'Please fix the highlighted fields above.';
            }
            return;
        }

        const actionUrl = form.getAttribute('action');
        if (!actionUrl || actionUrl.includes('YOUR_FORM_ID')) {
            if (statusEl) {
                statusEl.textContent = 'Form endpoint not configured yet. Please email info.tarevin@gmail.com.';
            }
            return;
        }

        const formData = new FormData(form);
        const urlEncodedData = new URLSearchParams();
        for (const [key, value] of formData.entries()) {
            urlEncodedData.append(key, String(value).trim());
        }

        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Sending...';
        }
        if (statusEl) statusEl.textContent = '';

        try {
            await fetch(actionUrl, {
                method: 'POST',
                mode: 'no-cors',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8'
                },
                body: urlEncodedData.toString()
            });

            form.reset();
            if (statusEl) {
                statusEl.style.color = 'var(--accent)';
                statusEl.textContent = 'Thank you. Your message has been submitted to TAREVIN.';
            }
        } catch (error) {
            if (statusEl) {
                statusEl.style.color = '#C0392B';
                statusEl.textContent = 'Network error sending message. Please try again or email info.tarevin@gmail.com.';
            }
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = 'Send Message';
            }
        }
    });
}

function isValidEmail(value) {
    return value.includes('@') && value.includes('.') && value.indexOf('@') < value.lastIndexOf('.');
}

function isValidPhone(value) {
    const allowed = '0123456789+-() ';
    for (let i = 0; i < value.length; i++) {
        if (!allowed.includes(value[i])) {
            return false;
        }
    }
    return value.length >= 7;
}

function showError(input, errorElement, message) {
    input.parentElement.classList.add('invalid');
    errorElement.textContent = message;
}

function clearError(input, errorElement) {
    input.parentElement.classList.remove('invalid');
    errorElement.textContent = '';
}

const articlesGrid = document.getElementById('articles-grid');
const articleReader = document.getElementById('article-reader');
const backToArticlesBtn = document.getElementById('back-to-articles');

if (articlesGrid) {
    function showArticleList() {
        if (articleReader) articleReader.style.display = 'none';
        articlesGrid.style.display = 'grid';
    }

    function openArticle(article) {
        if (!articleReader) return;
        document.getElementById('reader-meta').textContent =
            `${article.category} • ${article.date} • By ${article.author}`;
        document.getElementById('reader-title').textContent = article.title;

        const bodyEl = document.getElementById('reader-body');
        bodyEl.innerHTML = '';
        const paragraphs = article._paragraphs || article.content || [];
        paragraphs.forEach((paragraph) => {
            const p = document.createElement('p');
            p.className = 'section__text';
            p.textContent = paragraph;
            bodyEl.appendChild(p);
        });

        articlesGrid.style.display = 'none';
        articleReader.style.display = 'block';
        articleReader.scrollIntoView({ behavior: 'smooth' });
    }

    if (backToArticlesBtn) {
        backToArticlesBtn.addEventListener('click', showArticleList);
    }

    fetch('articles.json')
        .then((res) => res.json())
        .then((data) => {
            const articles = Array.isArray(data) ? data : (data.articles || []);
            articlesGrid.innerHTML = '';

            if (!articles.length) {
                articlesGrid.innerHTML = '<p class="section__text">New articles coming soon.</p>';
                return;
            }

            articles.forEach((article) => {
                const paragraphs = Array.isArray(article.content)
                    ? article.content
                    : String(article.content || '').split('\n\n').filter(Boolean);
                article._paragraphs = paragraphs;

                const card = document.createElement('article');
                card.className = 'card';
                card.innerHTML = `
                    <p class="section__eyebrow">${article.category || ''} • ${article.date || ''}</p>
                    <h3 class="card__title">${article.title || ''}</h3>
                    <p class="card__text">${article.summary || ''}</p>
                    <a href="#${article.id || ''}" class="card__more">Read article →</a>
                `;
                card.querySelector('.card__more').addEventListener('click', (e) => {
                    e.preventDefault();
                    openArticle(article);
                });
                articlesGrid.appendChild(card);
            });
        })
        .catch(() => {
            articlesGrid.innerHTML = '<p class="section__text">Unable to load articles right now.</p>';
        });
}
if (window.netlifyIdentity) {
    window.netlifyIdentity.on('init', (user) => {
        if (!user) {
            window.netlifyIdentity.on('login', () => {
                document.location.href = '/admin/';
            });
        }
    });
}